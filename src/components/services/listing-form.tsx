"use client";

import { AlertTriangle, MapPin } from "lucide-react";
import Link from "next/link";
import {
  type FormEvent,
  type ReactNode,
  startTransition,
  useActionState,
  useMemo,
  useState,
} from "react";

import { saveListing } from "@/app/services/actions";
import type { ListingFormState } from "@/app/services/schema";
import { Turnstile } from "@/components/review/turnstile";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import {
  AU_STATES,
  LISTING_CATEGORIES,
  LISTING_CONTACT_MAX,
  LISTING_DESCRIPTION_MAX,
  LISTING_DURATION_DAYS,
  LISTING_PROHIBITED,
  LISTING_TITLE_MAX,
} from "@/lib/constants";
import { checkListingText } from "@/lib/moderation";

const selectClass =
  "h-11 w-full rounded-full border border-input bg-card px-4 text-base font-normal outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50";

const initialState: ListingFormState = { status: "idle" };

export type ListingFormValues = {
  title: string;
  category: string;
  description: string;
  contact: string;
  locality: string;
  region: string;
};

const EMPTY: ListingFormValues = {
  title: "",
  category: "",
  description: "",
  contact: "",
  locality: "",
  region: "",
};

/** Alta (con `coords`) o edición (con `id`) de un aviso. */
export function ListingForm({
  coords,
  id,
  initial,
  heldMessages,
}: {
  coords?: { lat: number; lng: number };
  id?: string;
  initial?: ListingFormValues;
  /** Motivos si se está editando un aviso `held`. */
  heldMessages?: string[] | null;
}) {
  const [state, action, pending] = useActionState(saveListing, initialState);
  const start = initial ?? EMPTY;
  const [title, setTitle] = useState(start.title);
  const [description, setDescription] = useState(start.description);
  const [verified, setVerified] = useState(false);
  const [resetSignal, setResetSignal] = useState(0);

  const issues = useMemo(
    () => checkListingText(`${title}\n${description}`),
    [title, description],
  );

  // Sin `action={...}`: React resetearía el form al enviar y se perdería lo escrito.
  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    setResetSignal((n) => n + 1); // cada token de Turnstile sirve una sola vez
    startTransition(() => action(formData));
  }

  if (state.status === "published") {
    return (
      <Done>
        <div
          role="status"
          className="rounded-2xl border border-border bg-good-soft p-4 text-sm text-good"
        >
          <p className="font-semibold">Your listing is live.</p>
          <p>It stays up for {LISTING_DURATION_DAYS} days. You can renew it from My listings.</p>
        </div>
        <Button asChild className="w-full">
          <Link href="/services">See it on the map</Link>
        </Button>
      </Done>
    );
  }

  if (state.status === "held") {
    return (
      <Done>
        <div
          role="status"
          className="flex flex-col gap-2 rounded-2xl border border-border bg-card p-4 text-sm"
        >
          <p className="font-semibold">
            Your listing will be checked before it&apos;s published.
          </p>
          <Messages messages={state.messages} />
          <p className="text-muted-foreground">
            You can see its status and edit it from My listings.
          </p>
        </div>
        <Button asChild className="w-full">
          <Link href="/my-listings">Go to My listings</Link>
        </Button>
      </Done>
    );
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-5" noValidate>
      {id && <input type="hidden" name="id" value={id} />}
      {coords && (
        <>
          <input type="hidden" name="lat" value={coords.lat} />
          <input type="hidden" name="lng" value={coords.lng} />
          <p className="flex items-center gap-2 text-sm text-muted-foreground">
            <MapPin strokeWidth={1.75} className="size-4" aria-hidden="true" />
            Location set on the map ·{" "}
            <Link
              href="/services"
              className="font-semibold text-brand-strong underline-offset-4 hover:underline"
            >
              Change
            </Link>
          </p>
        </>
      )}

      {heldMessages && heldMessages.length > 0 && (
        <div className="flex flex-col gap-2 rounded-2xl border border-border bg-card p-4 text-sm">
          <p className="font-semibold">This listing is being checked.</p>
          <Messages messages={heldMessages} />
          <p className="text-muted-foreground">
            Fix it below and save again. We&apos;ll check it right away.
          </p>
        </div>
      )}

      <Field label="Title" htmlFor="title">
        <Input
          id="title"
          name="title"
          required
          maxLength={LISTING_TITLE_MAX}
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="e.g. Surf lessons for beginners"
        />
      </Field>

      <Field label="Category" htmlFor="category">
        <select
          id="category"
          name="category"
          required
          defaultValue={start.category}
          className={selectClass}
        >
          <option value="" disabled>
            Choose one
          </option>
          {LISTING_CATEGORIES.map((c) => (
            <option key={c.value} value={c.value}>
              {c.label}
            </option>
          ))}
        </select>
      </Field>

      <details className="rounded-2xl border border-border bg-card px-3.5 py-3 text-sm">
        <summary className="cursor-pointer font-semibold">
          What can&apos;t be listed
        </summary>
        <ul className="mt-2 list-disc pl-5 text-muted-foreground">
          {LISTING_PROHIBITED.map((p) => (
            <li key={p}>{p}</li>
          ))}
        </ul>
      </details>

      <Field label="Description" htmlFor="description">
        <textarea
          id="description"
          name="description"
          rows={5}
          required
          maxLength={LISTING_DESCRIPTION_MAX}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="What you offer, price, when you're available…"
          aria-describedby="description-help"
          className="resize-none rounded-2xl border border-input bg-card p-3 text-base font-normal outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50"
        />
        <span className="self-end text-xs font-medium text-muted-foreground">
          {description.length} / {LISTING_DESCRIPTION_MAX}
        </span>
      </Field>
      <div id="description-help" aria-live="polite" className="-mt-3 empty:hidden">
        {issues.length > 0 && (
          <div className="flex flex-col gap-2 rounded-2xl bg-bad-soft p-4 text-sm text-bad">
            <ul className="flex flex-col gap-1">
              {issues.map((i) => (
                <li key={i.code} className="flex items-start gap-2 font-semibold">
                  <AlertTriangle
                    strokeWidth={1.75}
                    className="mt-0.5 size-4 shrink-0"
                    aria-hidden="true"
                  />
                  {i.fix}
                </li>
              ))}
            </ul>
            <p>
              You can still submit. Your listing will be checked before it&apos;s
              published.
            </p>
          </div>
        )}
      </div>

      <Field
        label="Contact"
        htmlFor="contact"
        hint="Email or phone number. Only logged-in users can see it."
      >
        <Input
          id="contact"
          name="contact"
          required
          maxLength={LISTING_CONTACT_MAX}
          defaultValue={start.contact}
          autoComplete="email"
        />
      </Field>

      <Field label="Town or suburb (optional)" htmlFor="locality">
        <Input
          id="locality"
          name="locality"
          maxLength={100}
          defaultValue={start.locality}
        />
      </Field>

      <Field label="State" htmlFor="region">
        <select
          id="region"
          name="region"
          required
          defaultValue={start.region}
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

      {state.status === "error" && (
        <div
          role="alert"
          className="rounded-2xl border border-border bg-bad-soft p-4 text-sm font-semibold text-bad"
        >
          <Messages messages={state.messages} />
        </div>
      )}

      <Turnstile resetSignal={resetSignal} onVerifiedChange={setVerified} />

      <Button
        type="submit"
        size="lg"
        className="h-12 w-full"
        disabled={pending || !verified}
      >
        {pending && <Spinner decorative className="size-4" />}
        {pending ? "Saving…" : id ? "Save changes" : "Post listing"}
      </Button>
      <p className="-mt-2 text-center text-xs text-muted-foreground">
        Free for {LISTING_DURATION_DAYS} days. We don&apos;t verify or guarantee
        services. See the{" "}
        <Link href="/terms" className="font-semibold text-brand-strong">
          Terms
        </Link>
        .
      </p>
    </form>
  );
}

function Field({
  label,
  htmlFor,
  hint,
  children,
}: {
  label: string;
  htmlFor: string;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={htmlFor} className="text-sm font-semibold">
        {label}
        {hint && (
          <span className="block text-sm font-normal text-muted-foreground">
            {hint}
          </span>
        )}
      </label>
      {children}
    </div>
  );
}

function Done({ children }: { children: ReactNode }) {
  return <div className="flex flex-col gap-4">{children}</div>;
}

function Messages({ messages }: { messages: string[] }) {
  if (messages.length === 1) return <p>{messages[0]}</p>;
  return (
    <ul className="list-disc pl-5">
      {messages.map((m) => (
        <li key={m}>{m}</li>
      ))}
    </ul>
  );
}
