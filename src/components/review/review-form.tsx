"use client";

import { AlertTriangle, Check, ChevronDown, X } from "lucide-react";
import Link from "next/link";
import {
  startTransition,
  useActionState,
  useCallback,
  useEffect,
  useMemo,
  useState,
  type FormEvent,
  type ReactNode,
} from "react";

import { saveReview } from "@/app/b/[slug]/review/actions";
import type { ReviewFormState } from "@/app/b/[slug]/review/schema";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { Input } from "@/components/ui/input";
import { track } from "@/lib/analytics";
import {
  COUNTS_88_DAYS,
  EMPLOYMENT_BASES,
  EMPLOYMENT_TYPES,
  JOB_ROLES,
  PAY_TYPES,
  RATING_HINTS,
  RATING_LABELS,
  REVIEW_COMMENT_MAX,
  REVIEW_TAG_KINDS,
  REVIEW_TAGS,
  type ReviewTagKind,
} from "@/lib/constants";
import { checkCommentText } from "@/lib/moderation";
import { cn } from "@/lib/utils";

import { Turnstile } from "./turnstile";

/** Valores del form como strings (lo que viaja en el FormData). */
export type ReviewFormValues = {
  role: string;
  employment_type: string;
  employment_basis: string;
  period_month: string;
  period_year: string;
  pay_type: string;
  hourly_rate: string;
  weekly_hours: string;
  got_payslip: string;
  cash_no_receipt: string;
  unpaid_trial: string;
  counts_88_days: string;
  rating_pay: string;
  rating_conditions: string;
  rating_treatment: string;
  rating_accommodation: string;
  tags: string[];
  comment: string;
};

const EMPTY: ReviewFormValues = {
  role: "",
  employment_type: "",
  employment_basis: "",
  period_month: "",
  period_year: "",
  pay_type: "hourly",
  hourly_rate: "",
  weekly_hours: "",
  got_payslip: "",
  cash_no_receipt: "",
  unpaid_trial: "",
  counts_88_days: "",
  rating_pay: "",
  rating_conditions: "",
  rating_treatment: "",
  rating_accommodation: "",
  tags: [],
  comment: "",
};

const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

type Tone = "good" | "bad" | "neutral";

/** Preguntas sí/no: qué respuesta es buena para el trabajador. */
const FACTS: {
  name: "got_payslip" | "cash_no_receipt" | "unpaid_trial";
  question: string;
  goodYes: boolean;
}[] = [
  { name: "got_payslip", question: "Got payslips?", goodYes: true },
  {
    name: "cash_no_receipt",
    question: "Paid cash, no receipt?",
    goodYes: false,
  },
  { name: "unpaid_trial", question: "Unpaid trial?", goodYes: false },
];

const RATINGS = [
  { name: "rating_pay", key: "pay" },
  { name: "rating_conditions", key: "conditions" },
  { name: "rating_treatment", key: "treatment" },
] as const;

const selectClass =
  "h-11 w-full rounded-full border border-input bg-card px-4 text-base outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50";

const focusRing =
  "has-[:focus-visible]:ring-[3px] has-[:focus-visible]:ring-ring/50";

const initialState: ReviewFormState = { status: "idle" };

export function ReviewForm({
  business,
  initial,
  heldMessages,
  currentYear,
}: {
  business: { slug: string; name: string };
  initial: ReviewFormValues | null;
  /** Motivos si se está editando una reseña `held`. */
  heldMessages: string[] | null;
  currentYear: number;
}) {
  const [state, action, pending] = useActionState(saveReview, initialState);
  const [values, setValues] = useState<ReviewFormValues>(initial ?? EMPTY);
  const [verified, setVerified] = useState(false);
  const [resetSignal, setResetSignal] = useState(0);

  const set = useCallback(
    <K extends keyof ReviewFormValues>(key: K, value: ReviewFormValues[K]) =>
      setValues((v) => ({ ...v, [key]: value })),
    [],
  );

  useEffect(() => {
    if (state.status === "published" || state.status === "held") {
      track("submit_review", { slug: business.slug, status: state.status });
    }
  }, [state, business.slug]);

  const issues = useMemo(
    () => checkCommentText(values.comment),
    [values.comment],
  );
  const years = Array.from({ length: 6 }, (_, i) => String(currentYear - i));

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
          <p className="font-semibold">Thanks! Your review is live.</p>
          <p>It&apos;s now helping the next backpacker decide.</p>
        </div>
        <Button asChild className="w-full">
          <Link href={`/b/${business.slug}`}>See it on {business.name}</Link>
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
            Your review will be checked before it&apos;s published.
          </p>
          <Messages messages={state.messages} />
          <p className="text-muted-foreground">
            You can see its status and edit it from My reviews.
          </p>
        </div>
        <Button asChild className="w-full">
          <Link href="/my-reviews">Go to My reviews</Link>
        </Button>
      </Done>
    );
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-6" noValidate>
      <input type="hidden" name="slug" value={business.slug} />

      {heldMessages && (
        <div className="flex flex-col gap-2 rounded-2xl border border-border bg-card p-4 text-sm">
          <p className="font-semibold">This review is being checked.</p>
          <Messages messages={heldMessages} />
          <p className="text-muted-foreground">
            Fix it below and submit again. We&apos;ll check it right away.
          </p>
        </div>
      )}

      <p className="rounded-2xl border border-border bg-card px-3.5 py-3 text-sm text-muted-foreground">
        Stick to facts about pay, hours and conditions. Your name is never
        shown, and every review is checked automatically.
      </p>

      <Section title="Your job">
        <label className="flex flex-col gap-1.5 text-sm font-semibold">
          Role
          <select
            name="role"
            value={values.role}
            onChange={(e) => set("role", e.target.value)}
            className={selectClass}
          >
            <option value="" disabled>
              Choose one
            </option>
            {JOB_ROLES.map((r) => (
              <option key={r.value} value={r.value}>
                {r.label}
              </option>
            ))}
          </select>
        </label>
        <Segmented
          legend="Do you still work there?"
          name="employment_type"
          options={EMPLOYMENT_TYPES}
          value={values.employment_type}
          onChange={(v) => set("employment_type", v)}
        />
        <Segmented
          legend="What was your contract?"
          name="employment_basis"
          options={EMPLOYMENT_BASES}
          value={values.employment_basis}
          onChange={(v) => set("employment_basis", v)}
        />
        {values.employment_type === "former" && (
          <fieldset className="flex flex-col gap-1.5">
            <legend className="mb-1.5 text-sm font-semibold">
              When did you finish?
            </legend>
            <div className="grid grid-cols-2 gap-2">
              <select
                name="period_month"
                aria-label="Month"
                value={values.period_month}
                onChange={(e) => set("period_month", e.target.value)}
                className={selectClass}
              >
                <option value="" disabled>
                  Month
                </option>
                {MONTHS.map((m, i) => (
                  <option key={m} value={String(i + 1)}>
                    {m}
                  </option>
                ))}
              </select>
              <select
                name="period_year"
                aria-label="Year"
                value={values.period_year}
                onChange={(e) => set("period_year", e.target.value)}
                className={selectClass}
              >
                <option value="" disabled>
                  Year
                </option>
                {years.map((y) => (
                  <option key={y} value={y}>
                    {y}
                  </option>
                ))}
              </select>
            </div>
          </fieldset>
        )}
      </Section>

      <Section title="Pay & hours">
        <Segmented
          legend="How were you paid?"
          name="pay_type"
          options={PAY_TYPES}
          value={values.pay_type}
          onChange={(v) => set("pay_type", v)}
        />
        <div className="grid grid-cols-2 gap-2">
          {values.pay_type === "hourly" && (
            <label className="flex flex-col gap-1.5 text-sm font-semibold">
              Hourly pay (AUD)
              <Input
                name="hourly_rate"
                type="number"
                inputMode="decimal"
                step="0.01"
                min="1"
                max="200"
                value={values.hourly_rate}
                onChange={(e) => set("hourly_rate", e.target.value)}
              />
            </label>
          )}
          <label className="flex flex-col gap-1.5 text-sm font-semibold">
            Hours / week
            <Input
              name="weekly_hours"
              type="number"
              inputMode="numeric"
              min="1"
              max="100"
              value={values.weekly_hours}
              onChange={(e) => set("weekly_hours", e.target.value)}
            />
          </label>
        </div>
        <div className="flex flex-col">
          {FACTS.map((f) => (
            <FactRow
              key={f.name}
              question={f.question}
              name={f.name}
              value={values[f.name]}
              onChange={(v) => set(f.name, v)}
              options={[
                {
                  value: "yes",
                  label: "Yes",
                  tone: f.goodYes ? "good" : "bad",
                },
                { value: "no", label: "No", tone: f.goodYes ? "bad" : "good" },
              ]}
            />
          ))}
          <FactRow
            question="Counts for 88 days?"
            name="counts_88_days"
            value={values.counts_88_days}
            onChange={(v) => set("counts_88_days", v)}
            options={COUNTS_88_DAYS.map((o) => ({
              value: o.value,
              label: o.value === "na" ? "N/A" : o.label,
              tone:
                o.value === "yes"
                  ? "good"
                  : o.value === "no"
                    ? "bad"
                    : "neutral",
            }))}
          />
        </div>
      </Section>

      <Section title="Rate it">
        {RATINGS.map((r) => (
          <RatingRow
            key={r.name}
            label={RATING_LABELS[r.key]}
            hint={RATING_HINTS[r.key]}
            name={r.name}
            value={values[r.name]}
            onChange={(v) => set(r.name, v)}
          />
        ))}
        <RatingRow
          label={`${RATING_LABELS.accommodation} (if provided)`}
          name="rating_accommodation"
          value={values.rating_accommodation}
          onChange={(v) => set("rating_accommodation", v)}
          clearable
        />
      </Section>

      <Section title="Pros & cons" hint="optional, pick any">
        {REVIEW_TAG_KINDS.map((kind) => (
          <TagPicker
            key={kind}
            kind={kind}
            selected={values.tags}
            onToggle={(tag) =>
              set(
                "tags",
                values.tags.includes(tag)
                  ? values.tags.filter((x) => x !== tag)
                  : [...values.tags, tag],
              )
            }
          />
        ))}
      </Section>

      <label className="flex flex-col gap-1.5 text-sm font-semibold">
        <span>
          Anything else?{" "}
          <span className="block text-sm font-normal text-muted-foreground">
            Describe the conditions — pay, hours, payslips, accommodation.
            Don&apos;t name individuals.
          </span>
        </span>
        <textarea
          name="comment"
          rows={4}
          maxLength={REVIEW_COMMENT_MAX}
          value={values.comment}
          onChange={(e) => set("comment", e.target.value)}
          placeholder="e.g. Paid weekly with payslips. Rain days unpaid…"
          aria-describedby="comment-help"
          className="resize-none rounded-2xl border border-input bg-card p-3 text-base font-normal outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50"
        />
        <span className="self-end text-xs font-medium text-muted-foreground">
          {values.comment.length} / {REVIEW_COMMENT_MAX}
        </span>
      </label>
      <div id="comment-help" aria-live="polite" className="-mt-4 empty:hidden">
        {issues.length > 0 && (
          <div className="flex flex-col gap-2 rounded-2xl bg-bad-soft p-4 text-sm text-bad">
            <ul className="flex flex-col gap-1">
              {issues.map((i) => (
                <li
                  key={i.code}
                  className="flex items-start gap-2 font-semibold"
                >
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
              You can still submit. Your review will be checked before it&apos;s
              published.
            </p>
          </div>
        )}
      </div>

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
        className="h-[52px] w-full"
        disabled={pending || !verified}
      >
        {pending && <Spinner decorative className="size-4" />}
        {pending ? "Submitting…" : "Submit review"}
      </Button>
      <p className="-mt-3 text-center text-xs text-muted-foreground">
        By submitting you agree to the{" "}
        <Link href="/terms" className="font-semibold text-brand-strong">
          Terms
        </Link>
        .
      </p>
    </form>
  );
}

function Done({ children }: { children: ReactNode }) {
  return <div className="flex flex-col gap-4">{children}</div>;
}

function Messages({ messages }: { messages: string[] }) {
  if (messages.length === 0) return null;
  if (messages.length === 1) return <p>{messages[0]}</p>;
  return (
    <ul className="list-disc pl-5">
      {messages.map((m) => (
        <li key={m}>{m}</li>
      ))}
    </ul>
  );
}

/**
 * Lista desplegable de opción múltiple (pros o cons). `<details>` nativo: los
 * checkboxes siguen en el form aunque esté cerrada, así que se envían igual.
 */
function TagPicker({
  kind,
  selected,
  onToggle,
}: {
  kind: ReviewTagKind;
  selected: string[];
  onToggle: (tag: string) => void;
}) {
  const tags = REVIEW_TAGS.filter((t) => t.kind === kind);
  const picked = tags.filter((t) => selected.includes(t.value));
  const Icon = kind === "pro" ? Check : X;
  const title = kind === "pro" ? "Pros" : "Cons";

  return (
    <details className="group rounded-2xl border border-border bg-card">
      <summary className="flex min-h-11 cursor-pointer list-none items-center gap-3 rounded-2xl px-3.5 py-2 outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 [&::-webkit-details-marker]:hidden">
        <Icon
          strokeWidth={2.5}
          className={cn(
            "size-4 shrink-0",
            kind === "pro" ? "text-good" : "text-bad",
          )}
          aria-hidden="true"
        />
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="text-sm font-semibold">
            {title}
            {picked.length > 0 && (
              <span className="font-medium text-muted-foreground">
                {" "}
                · {picked.length} selected
              </span>
            )}
          </span>
          <span className="truncate text-xs text-muted-foreground">
            {picked.length > 0
              ? picked.map((t) => t.label).join(", ")
              : "None selected"}
          </span>
        </span>
        <ChevronDown
          strokeWidth={1.75}
          className="size-5 shrink-0 text-muted-foreground transition-transform group-open:rotate-180 motion-reduce:transition-none"
          aria-hidden="true"
        />
      </summary>
      <ul className="flex flex-col gap-1 border-t border-border p-2">
        {tags.map((t) => {
          const on = selected.includes(t.value);
          return (
            <li key={t.value}>
              <label
                className={cn(
                  "flex min-h-11 cursor-pointer items-center gap-3 rounded-xl px-2.5 py-2 text-sm font-semibold",
                  focusRing,
                  on && (kind === "pro" ? "bg-good-soft" : "bg-bad-soft"),
                )}
              >
                <input
                  type="checkbox"
                  name="tags"
                  value={t.value}
                  checked={on}
                  onChange={() => onToggle(t.value)}
                  className={cn(
                    "size-[18px] shrink-0 outline-none",
                    kind === "pro" ? "accent-good" : "accent-bad",
                  )}
                />
                {t.label}
              </label>
            </li>
          );
        })}
      </ul>
    </details>
  );
}

function Section({
  title,
  hint,
  children,
}: {
  title: string;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <section className="flex flex-col gap-3">
      <h2 className="text-base font-bold">
        {title}
        {hint && (
          <span className="text-sm font-medium text-muted-foreground">
            {" "}
            — {hint}
          </span>
        )}
      </h2>
      {children}
    </section>
  );
}

function Segmented({
  legend,
  name,
  options,
  value,
  onChange,
}: {
  legend: string;
  name: string;
  options: readonly { value: string; label: string }[];
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <fieldset>
      <legend className="sr-only">{legend}</legend>
      <div
        className={cn(
          "grid gap-1 rounded-full bg-secondary p-1",
          options.length === 3 ? "grid-cols-3" : "grid-cols-2",
        )}
      >
        {options.map((o) => (
          <label
            key={o.value}
            className={cn(
              "flex h-10 cursor-pointer items-center justify-center rounded-full text-sm font-semibold",
              focusRing,
              value === o.value
                ? "bg-card text-foreground shadow-sm"
                : "text-muted-foreground",
            )}
          >
            <input
              type="radio"
              name={name}
              value={o.value}
              checked={value === o.value}
              onChange={() => onChange(o.value)}
              className="sr-only"
            />
            {o.label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

function FactRow({
  question,
  name,
  value,
  onChange,
  options,
}: {
  question: string;
  name: string;
  value: string;
  onChange: (value: string) => void;
  options: { value: string; label: string; tone: Tone }[];
}) {
  return (
    <fieldset className="flex min-h-12 items-center justify-between gap-2 border-b border-border py-1.5">
      <legend className="sr-only">{question}</legend>
      <span aria-hidden="true" className="text-[15px] font-medium">
        {question}
      </span>
      <div className="flex gap-1.5">
        {options.map((o) => {
          const on = value === o.value;
          return (
            <label
              key={o.value}
              className={cn(
                "inline-flex h-9 min-w-[52px] cursor-pointer items-center justify-center gap-1 rounded-full border px-3 text-sm font-semibold",
                focusRing,
                !on && "border-input bg-card text-foreground",
                on && o.tone === "good" && "border-good bg-good-soft text-good",
                on && o.tone === "bad" && "border-bad bg-bad-soft text-bad",
                on &&
                  o.tone === "neutral" &&
                  "border-foreground bg-secondary text-foreground",
              )}
            >
              <input
                type="radio"
                name={name}
                value={o.value}
                checked={on}
                onChange={() => onChange(o.value)}
                className="sr-only"
              />
              {on && o.tone === "good" && (
                <Check
                  strokeWidth={2.5}
                  className="size-3.5"
                  aria-hidden="true"
                />
              )}
              {on && o.tone === "bad" && (
                <X strokeWidth={2.5} className="size-3.5" aria-hidden="true" />
              )}
              {o.label}
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}

function RatingRow({
  label,
  hint,
  name,
  value,
  onChange,
  clearable = false,
}: {
  label: string;
  /** Microcopy junto al label ("Environment — team, management, …"). */
  hint?: string;
  name: string;
  value: string;
  onChange: (value: string) => void;
  clearable?: boolean;
}) {
  const current = Number(value) || 0;
  return (
    <fieldset className="flex flex-col gap-1.5">
      <legend className="sr-only">
        {hint ? `${label} — ${hint}` : label}
      </legend>
      <div className="flex items-center justify-between gap-3">
        <span aria-hidden="true" className="text-sm font-semibold">
          {label}
          {hint && (
            <span className="font-normal text-muted-foreground">
              {" "}
              — {hint}
            </span>
          )}
        </span>
        {clearable && current > 0 && (
          <button
            type="button"
            onClick={() => onChange("")}
            className="text-xs font-semibold text-brand-strong"
          >
            Clear
          </button>
        )}
      </div>
      <div className="grid grid-cols-5 gap-1.5">
        {[1, 2, 3, 4, 5].map((n) => (
          <label
            key={n}
            className={cn(
              "flex h-11 cursor-pointer items-center justify-center rounded-xl border text-[15px] font-bold",
              focusRing,
              n <= current
                ? "border-primary bg-primary text-primary-foreground"
                : "border-border bg-card text-muted-foreground",
            )}
          >
            <input
              type="radio"
              name={name}
              value={String(n)}
              checked={current === n}
              onChange={() => onChange(String(n))}
              aria-label={`${n} of 5`}
              className="sr-only"
            />
            {n}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
