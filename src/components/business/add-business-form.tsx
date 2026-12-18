"use client";

import { MapPin } from "lucide-react";
import Link from "next/link";
import { useActionState } from "react";

import { createBusiness } from "@/app/business/new/actions";
import type { NewBusinessState } from "@/app/business/new/schema";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { Input } from "@/components/ui/input";
import { AU_STATES, USER_BUSINESS_CATEGORIES } from "@/lib/constants";

const selectClass =
  "h-11 w-full rounded-full border border-input bg-card px-4 text-base outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50";

const initial: NewBusinessState = { status: "idle" };

export function AddBusinessForm({ lat, lng }: { lat: number; lng: number }) {
  const [state, action, pending] = useActionState(createBusiness, initial);

  if (state.status === "done") {
    return (
      <div className="flex flex-col gap-4">
        <div
          role="status"
          className="rounded-2xl border border-border bg-good-soft p-4 text-sm text-good"
        >
          {state.published ? (
            <>
              <p className="font-semibold">Thanks! It&apos;s on the map.</p>
              <p>Anyone can find and review it now.</p>
            </>
          ) : (
            <>
              <p className="font-semibold">Thanks! Business sent.</p>
              <p>We&apos;ll check it and add it to the map soon.</p>
            </>
          )}
        </div>
        {state.published && (
          <Button asChild className="w-full">
            <Link href={`/b/${state.slug}`}>See the business</Link>
          </Button>
        )}
        <Button asChild variant="outline" className="w-full">
          <Link href="/map">Back to the map</Link>
        </Button>
      </div>
    );
  }

  return (
    <form action={action} className="flex flex-col gap-4">
      <input type="hidden" name="lat" value={lat} />
      <input type="hidden" name="lng" value={lng} />

      {state.status === "error" && (
        <p
          role="alert"
          className="rounded-2xl border border-border bg-bad-soft p-4 text-sm font-semibold text-bad"
        >
          {state.message}
        </p>
      )}

      <p className="flex items-center gap-2 text-sm text-muted-foreground">
        <MapPin strokeWidth={1.75} className="size-4" aria-hidden="true" />
        Location set on the map ·{" "}
        <Link
          href="/map"
          className="font-semibold text-brand-strong underline-offset-4 hover:underline"
        >
          Change
        </Link>
      </p>

      <Field label="Business name" htmlFor="name">
        <Input id="name" name="name" required minLength={2} maxLength={200} />
      </Field>

      <Field label="Category" htmlFor="category">
        <select
          id="category"
          name="category"
          required
          defaultValue=""
          className={selectClass}
        >
          <option value="" disabled>
            Choose one
          </option>
          {USER_BUSINESS_CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
      </Field>

      <Field label="Address (optional)" htmlFor="address">
        <Input
          id="address"
          name="address"
          maxLength={200}
          autoComplete="street-address"
        />
      </Field>

      <Field label="Town or suburb (optional)" htmlFor="locality">
        <Input id="locality" name="locality" maxLength={100} />
      </Field>

      <Field label="State" htmlFor="region">
        <select
          id="region"
          name="region"
          required
          defaultValue=""
          className={selectClass}
        >
          <option value="" disabled>
            Choose one
          </option>
          {AU_STATES.map((s) => (
            <option key={s.value} value={s.value}>
              {s.label}
            </option>
          ))}
        </select>
      </Field>

      <Button type="submit" size="lg" className="h-12 w-full" disabled={pending}>
        {pending && <Spinner decorative className="size-4" />}
        {pending ? "Sending…" : "Add business"}
      </Button>
    </form>
  );
}

function Field({
  label,
  htmlFor,
  children,
}: {
  label: string;
  htmlFor: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={htmlFor} className="text-sm font-semibold">
        {label}
      </label>
      {children}
    </div>
  );
}
