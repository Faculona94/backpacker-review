"use client";

import {
  AlertTriangle,
  Check,
  ChevronDown,
  ChevronLeft,
  Clock,
  X,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  startTransition,
  useActionState,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
} from "react";

import { saveReview } from "@/app/b/[slug]/review/actions";
import {
  EMPTY_REVIEW_VALUES,
  REVIEW_STEPS,
  validateStep,
  type ReviewFormState,
  type ReviewFormValues,
  type ReviewStepId,
} from "@/app/b/[slug]/review/schema";
import { ShareLinkButton } from "@/components/tools/share-link-button";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { track } from "@/lib/analytics";
import {
  COUNTS_88_DAYS,
  EMPLOYMENT_BASES,
  EMPLOYMENT_TYPES,
  JOB_ROLES,
  JOB_TYPES,
  PAY_TYPES,
  PAYSLIP_OPTIONS,
  PIECE_UNITS,
  RATING_HINTS,
  RATING_LABELS,
  REVIEW_COMMENT_MAX,
  REVIEW_FORM_MINUTES,
  REVIEW_TAG_KINDS,
  REVIEW_TAGS,
  REVIEW_TAGS_COVERED_BY_FORM,
  rolesForJobType,
  SUPER_OPTIONS,
  TRIAL_LENGTHS,
  type ReviewTagKind,
} from "@/lib/constants";
import { checkCommentText } from "@/lib/moderation";
import { draftKey, parseDraft, serializeDraft } from "@/lib/review-rules";
import { cn } from "@/lib/utils";

import { Turnstile } from "./turnstile";

type Field = keyof ReviewFormValues;
type Errors = Partial<Record<Field, string>>;
type Tone = "good" | "bad" | "neutral";
type ChoiceOption = { value: string; label: string; tone?: Tone };

const LAST = REVIEW_STEPS.length - 1;
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

const roleLabel = new Map<string, string>(JOB_ROLES.map((r) => [r.value, r.label]));
const coveredTags = new Set<string>(REVIEW_TAGS_COVERED_BY_FORM);

/** Sí/no con el tono según qué respuesta es buena para el trabajador. */
const yesNo = (goodYes: boolean): ChoiceOption[] => [
  { value: "yes", label: "Yes", tone: goodYes ? "good" : "bad" },
  { value: "no", label: "No", tone: goodYes ? "bad" : "good" },
];

const focusRing = "has-[:focus-visible]:ring-[3px] has-[:focus-visible]:ring-ring/50";
const initialState: ReviewFormState = { status: "idle" };

export function ReviewForm({
  business,
  isHostel,
  signedIn,
  resume,
  initial,
  heldMessages,
  currentYear,
}: {
  business: { slug: string; name: string };
  /** La categoría del negocio es hostel: se aclara que se reseña el trabajo. */
  isHostel: boolean;
  signedIn: boolean;
  /** Vuelve del login (`?publish=1`): retoma el borrador en el último paso. */
  resume: boolean;
  /** Reseña del trimestre en modo edición. */
  initial: ReviewFormValues | null;
  /** Motivos si se está editando una reseña `held`. */
  heldMessages: string[] | null;
  currentYear: number;
}) {
  const router = useRouter();
  const [state, action, pending] = useActionState(saveReview, initialState);
  const base = initial ?? EMPTY_REVIEW_VALUES;
  const [values, setValues] = useState<ReviewFormValues>(base);
  const [step, setStep] = useState(0);
  const [errors, setErrors] = useState<Errors>({});
  const [verified, setVerified] = useState(false);
  const [resetSignal, setResetSignal] = useState(0);
  const [loaded, setLoaded] = useState(false);
  const [restored, setRestored] = useState<"draft" | "missing" | null>(null);
  const top = useRef<HTMLDivElement>(null);
  const key = draftKey(business.slug);

  // Borrador: se lee una vez al montar (localStorage no existe en el server).
  useEffect(() => {
    const draft = parseDraft(localStorage.getItem(key), EMPTY_REVIEW_VALUES, LAST);
    /* eslint-disable react-hooks/set-state-in-effect -- sincroniza con localStorage al montar */
    if (draft) {
      setValues(draft.values);
      setStep(resume ? LAST : draft.step);
      setRestored("draft");
    } else if (resume) {
      // Abrió el link de login en otro navegador (p. ej. el de la app de mail).
      setRestored("missing");
    }
    setLoaded(true);
    /* eslint-enable react-hooks/set-state-in-effect */
  }, [key, resume]);

  useEffect(() => {
    if (!loaded || state.status === "published" || state.status === "held") return;
    try {
      localStorage.setItem(key, serializeDraft({ values, step }));
    } catch {
      // Sin espacio o storage bloqueado: el form sigue funcionando sin borrador.
    }
  }, [key, loaded, values, step, state.status]);

  useEffect(() => {
    if (state.status === "published" || state.status === "held") {
      localStorage.removeItem(key);
      track("submit_review", { slug: business.slug, status: state.status });
    }
  }, [state, key, business.slug]);

  const set = useCallback(<K extends Field>(field: K, value: ReviewFormValues[K]) => {
    setValues((v) => ({ ...v, [field]: value }));
    setErrors((e) => (e[field] ? { ...e, [field]: undefined } : e));
  }, []);

  function goTo(next: number) {
    setStep(next);
    setErrors({});
    top.current?.scrollIntoView({ block: "start", behavior: "smooth" });
  }

  function next(from = values) {
    const found = validateStep(REVIEW_STEPS[step].id, from);
    if (Object.keys(found).length > 0) {
      setErrors(found);
      return;
    }
    goTo(step + 1);
  }

  /** Valida todo antes de publicar; lleva al primer paso con errores. */
  function firstInvalidStep(): boolean {
    for (let i = 0; i < REVIEW_STEPS.length; i++) {
      const found = validateStep(REVIEW_STEPS[i].id, values);
      if (Object.keys(found).length > 0) {
        setStep(i);
        setErrors(found);
        top.current?.scrollIntoView({ block: "start", behavior: "smooth" });
        return true;
      }
    }
    return false;
  }

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (firstInvalidStep()) return;

    if (!signedIn) {
      localStorage.setItem(key, serializeDraft({ values, step: LAST }));
      const back = `/b/${business.slug}/review?publish=1`;
      router.push(`/login?next=${encodeURIComponent(back)}`);
      return;
    }

    const formData = new FormData();
    formData.set("slug", business.slug);
    const token = new FormData(e.currentTarget).get("cf-turnstile-response");
    if (typeof token === "string") formData.set("cf-turnstile-response", token);
    for (const [field, value] of Object.entries(values)) {
      if (Array.isArray(value)) value.forEach((v) => formData.append(field, v));
      else formData.set(field, value);
    }
    setResetSignal((n) => n + 1); // cada token de Turnstile sirve una sola vez
    startTransition(() => action(formData));
  }

  function startOver() {
    localStorage.removeItem(key);
    setValues(base);
    setRestored(null);
    goTo(0);
  }

  if (state.status === "published") {
    return (
      <Done>
        <div
          role="status"
          className="flex flex-col gap-1 rounded-2xl border border-border bg-good-soft p-4 text-sm text-good"
        >
          <p className="font-semibold">
            {state.first
              ? `You're the first to report on ${business.name}!`
              : "Thanks! Your review is live."}
          </p>
          <p>It&apos;s now helping the next backpacker decide.</p>
        </div>
        <ShareLinkButton
          title={business.name}
          text={`What it's like to work at ${business.name}:`}
          label="Share it with your hostel group"
          path={`/b/${business.slug}`}
        />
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
          <p className="font-semibold">Your review will be checked before it&apos;s published.</p>
          <Messages messages={state.messages} />
          <p className="text-muted-foreground">You can see its status and edit it from My reviews.</p>
        </div>
        <Button asChild className="w-full">
          <Link href="/my-reviews">Go to My reviews</Link>
        </Button>
      </Done>
    );
  }

  const current: ReviewStepId = REVIEW_STEPS[step].id;
  const showHostelNote = isHostel || values.job_type === "hostel";

  return (
    <form onSubmit={onSubmit} className="flex scroll-mt-20 flex-col gap-5" noValidate>
      <div ref={top} className="flex scroll-mt-24 flex-col gap-2">
        <div className="flex items-center justify-between text-xs font-semibold text-muted-foreground">
          <span>
            Step {step + 1} of {REVIEW_STEPS.length}
          </span>
          <span className="flex items-center gap-1">
            <Clock strokeWidth={1.75} className="size-3.5" aria-hidden="true" />~
            {REVIEW_FORM_MINUTES} min
          </span>
        </div>
        <div
          role="progressbar"
          aria-label="Review progress"
          aria-valuemin={1}
          aria-valuemax={REVIEW_STEPS.length}
          aria-valuenow={step + 1}
          className="h-1.5 overflow-hidden rounded-full bg-secondary"
        >
          <div
            className="h-full rounded-full bg-primary transition-[width] motion-reduce:transition-none"
            style={{ width: `${((step + 1) / REVIEW_STEPS.length) * 100}%` }}
          />
        </div>
      </div>

      {step === 0 && heldMessages && (
        <Notice title="This review is being checked.">
          <Messages messages={heldMessages} />
          <p className="text-muted-foreground">Fix it and publish again. We&apos;ll check it right away.</p>
        </Notice>
      )}
      {step === 0 && initial && !heldMessages && (
        <Notice title="You already reviewed this place this quarter.">
          <p className="text-muted-foreground">
            Update your answers below. You can leave a new review next quarter.
          </p>
        </Notice>
      )}
      {restored === "draft" && (
        <p className="flex items-center justify-between gap-2 text-xs font-medium text-muted-foreground">
          We kept your answers on this device.
          <button type="button" onClick={startOver} className="font-semibold text-brand-strong">
            Start over
          </button>
        </p>
      )}
      {restored === "missing" && (
        <Notice title="We couldn't find your answers.">
          <p className="text-muted-foreground">
            They&apos;re saved in the browser where you started. Open the review there, or fill it in again here.
          </p>
        </Notice>
      )}
      {showHostelNote && (
        <p className="rounded-2xl border border-border bg-card px-3.5 py-3 text-sm font-semibold">
          Rate working here, not staying here.
        </p>
      )}

      <h2 className="text-xl leading-7 font-bold">{REVIEW_STEPS[step].title}</h2>

      {current === "job" && (
        <Choice
          legend="Kind of work"
          options={JOB_TYPES}
          value={values.job_type}
          error={errors.job_type}
          columns={1}
          onChange={(v) => {
            const roles = rolesForJobType(v);
            const role = roles.some((r) => r === values.role) ? values.role : "";
            const updated = { ...values, job_type: v, role };
            setValues(updated);
            next(updated); // un toque: avanza solo
          }}
        />
      )}

      {current === "role" && (
        <Choice
          legend="Role"
          options={rolesForJobType(values.job_type).map((r) => ({
            value: r,
            label: roleLabel.get(r) ?? r,
          }))}
          value={values.role}
          error={errors.role ?? errors.job_type}
          columns={1}
          onChange={(v) => {
            const updated = { ...values, role: v };
            setValues(updated);
            next(updated);
          }}
        />
      )}

      {current === "contract" && (
        <>
          <Choice
            legend="Contract type"
            options={[...EMPLOYMENT_BASES].reverse()}
            value={values.employment_basis}
            error={errors.employment_basis}
            onChange={(v) => set("employment_basis", v)}
          />
          <Choice
            legend="Do you still work there?"
            options={EMPLOYMENT_TYPES.map((o) => ({
              value: o.value,
              label: o.value === "current" ? "Yes, I still do" : "No, I left",
            }))}
            value={values.employment_type}
            error={errors.employment_type}
            onChange={(v) => set("employment_type", v)}
          />
          {values.employment_type === "former" && (
            <>
              <Choice
                legend="Month you finished"
                options={MONTHS.map((m, i) => ({ value: String(i + 1), label: m }))}
                value={values.period_month}
                error={errors.period_month}
                columns={4}
                onChange={(v) => set("period_month", v)}
              />
              <Choice
                legend="Year"
                options={Array.from({ length: 6 }, (_, i) => {
                  const y = String(currentYear - i);
                  return { value: y, label: y };
                })}
                value={values.period_year}
                error={errors.period_year}
                onChange={(v) => set("period_year", v)}
              />
            </>
          )}
          <NumberField
            label="Hours per week"
            hint="optional, roughly"
            name="weekly_hours"
            value={values.weekly_hours}
            error={errors.weekly_hours}
            onChange={(v) => set("weekly_hours", v)}
            inputMode="numeric"
          />
        </>
      )}

      {current === "pay" && (
        <>
          <Choice
            legend="How were you paid?"
            options={PAY_TYPES}
            value={values.pay_type}
            error={errors.pay_type}
            onChange={(v) => set("pay_type", v)}
          />
          {values.pay_type === "piece" ? (
            <>
              <NumberField
                label="Pay per piece (AUD, before tax)"
                name="piece_rate"
                value={values.piece_rate}
                error={errors.piece_rate}
                onChange={(v) => set("piece_rate", v)}
                prefix="$"
              />
              <Choice
                legend="Per…"
                options={PIECE_UNITS}
                value={values.piece_unit}
                error={errors.piece_unit}
                columns={4}
                onChange={(v) => set("piece_unit", v)}
              />
            </>
          ) : (
            <NumberField
              label="Hourly pay (AUD, before tax)"
              name="hourly_rate"
              value={values.hourly_rate}
              error={errors.hourly_rate}
              onChange={(v) => set("hourly_rate", v)}
              prefix="$"
            />
          )}
        </>
      )}

      {current === "payslip" && (
        <>
          <Choice
            legend="Did you get payslips?"
            options={PAYSLIP_OPTIONS.map((o) => ({
              ...o,
              tone: o.value === "yes" ? "good" : o.value === "no" ? "bad" : "neutral",
            }))}
            value={values.payslip}
            error={errors.payslip}
            onChange={(v) => set("payslip", v)}
          />
          <Choice
            legend="Paid cash with no receipt?"
            options={yesNo(false)}
            value={values.cash_no_receipt}
            error={errors.cash_no_receipt}
            onChange={(v) => set("cash_no_receipt", v)}
          />
          <Choice
            legend="Were you paid on time?"
            hint="optional"
            options={yesNo(true)}
            value={values.paid_on_time}
            error={errors.paid_on_time}
            onChange={(v) => set("paid_on_time", v)}
            clearable
          />
          <Choice
            legend="Was super paid?"
            hint="optional, check your super fund app"
            options={SUPER_OPTIONS.map((o) => ({
              ...o,
              tone: o.value === "yes" ? "good" : o.value === "no" ? "bad" : "neutral",
            }))}
            value={values.super_paid}
            error={errors.super_paid}
            onChange={(v) => set("super_paid", v)}
            clearable
          />
        </>
      )}

      {current === "trial" && (
        <>
          <Choice
            legend="Was there an unpaid trial?"
            options={TRIAL_LENGTHS.map((o) => ({
              ...o,
              tone: o.value === "none" ? "good" : "bad",
            }))}
            value={values.trial_length}
            error={errors.trial_length}
            onChange={(v) => set("trial_length", v)}
          />
          <Choice
            legend="Does it count for your 88 days?"
            options={COUNTS_88_DAYS.map((o) => ({
              ...o,
              tone: o.value === "yes" ? "good" : o.value === "no" ? "bad" : "neutral",
            }))}
            value={values.counts_88_days}
            error={errors.counts_88_days}
            onChange={(v) => set("counts_88_days", v)}
          />
        </>
      )}

      {current === "accommodation" && (
        <>
          <Choice
            legend="Did the employer provide accommodation?"
            hint="optional"
            options={[
              { value: "yes", label: "Yes" },
              { value: "no", label: "No" },
            ]}
            value={values.accommodation_provided}
            error={errors.accommodation_provided}
            onChange={(v) => set("accommodation_provided", v)}
            clearable
          />
          {values.accommodation_provided === "yes" && (
            <>
              <NumberField
                label="Rent per week (AUD)"
                hint="optional, 0 if free"
                name="accommodation_cost_week"
                value={values.accommodation_cost_week}
                error={errors.accommodation_cost_week}
                onChange={(v) => set("accommodation_cost_week", v)}
                prefix="$"
              />
              <Choice
                legend="Was the rent taken out of your pay?"
                hint="optional"
                options={[
                  { value: "yes", label: "Yes" },
                  { value: "no", label: "No" },
                ]}
                value={values.accommodation_deducted}
                error={errors.accommodation_deducted}
                onChange={(v) => set("accommodation_deducted", v)}
                clearable
              />
            </>
          )}
        </>
      )}

      {current === "ratings" && (
        <>
          <p className="-mt-2 text-sm text-muted-foreground">Optional. 1 is bad, 5 is great.</p>
          {(["pay", "conditions", "treatment"] as const).map((k) => (
            <RatingRow
              key={k}
              label={RATING_LABELS[k]}
              hint={RATING_HINTS[k]}
              value={values[`rating_${k}`]}
              error={errors[`rating_${k}`]}
              onChange={(v) => set(`rating_${k}`, v)}
            />
          ))}
          {values.accommodation_provided === "yes" && (
            <RatingRow
              label={RATING_LABELS.accommodation}
              value={values.rating_accommodation}
              error={errors.rating_accommodation}
              onChange={(v) => set("rating_accommodation", v)}
            />
          )}
        </>
      )}

      {current === "tags" && (
        <>
          <p className="-mt-2 text-sm text-muted-foreground">Optional. Pick any that apply.</p>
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
        </>
      )}

      {current === "comment" && (
        <CommentStep
          value={values.comment}
          error={errors.comment}
          onChange={(v) => set("comment", v)}
        />
      )}

      {state.status === "error" && current === "comment" && (
        <div
          role="alert"
          className="rounded-2xl border border-border bg-bad-soft p-4 text-sm font-semibold text-bad"
        >
          <Messages messages={state.messages} />
        </div>
      )}

      {current === "comment" && signedIn && (
        <Turnstile resetSignal={resetSignal} onVerifiedChange={setVerified} />
      )}

      <div className="flex gap-2">
        {step > 0 && (
          <Button
            type="button"
            variant="outline"
            size="icon"
            className="size-[52px]"
            aria-label="Back"
            onClick={() => goTo(step - 1)}
          >
            <ChevronLeft strokeWidth={1.75} className="size-5" />
          </Button>
        )}
        {/* Keys distintas: si React reusara el mismo <button> y le cambiara el
            type a submit durante el click de "Next", el navegador enviaría el form. */}
        {step < LAST ? (
          <Button
            key="next"
            type="button"
            size="lg"
            className="h-[52px] flex-1"
            onClick={() => next()}
          >
            Next
          </Button>
        ) : (
          <Button
            key="publish"
            type="submit"
            size="lg"
            className="h-[52px] flex-1"
            disabled={pending || (signedIn && !verified)}
          >
            {pending && <Spinner decorative className="size-4" />}
            {pending ? "Publishing…" : signedIn ? "Publish" : "Log in to publish"}
          </Button>
        )}
      </div>
      {step === LAST && (
        <p className="-mt-3 text-center text-xs text-muted-foreground">
          {signedIn ? "" : "Your answers stay saved on this device. "}
          Your name is never shown. By publishing you agree to the{" "}
          <Link href="/terms" className="font-semibold text-brand-strong">
            Terms
          </Link>
          .
        </p>
      )}
    </form>
  );
}

function CommentStep({
  value,
  error,
  onChange,
}: {
  value: string;
  error?: string;
  onChange: (value: string) => void;
}) {
  const issues = useMemo(() => checkCommentText(value), [value]);
  return (
    <>
      <label className="flex flex-col gap-1.5 text-sm font-semibold">
        <span>
          Optional comment
          <span className="block text-sm font-normal text-muted-foreground">
            Describe the conditions — pay, hours, payslips, accommodation. Don&apos;t name individuals.
          </span>
        </span>
        <textarea
          name="comment"
          rows={5}
          maxLength={REVIEW_COMMENT_MAX}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder="e.g. Paid weekly with payslips. Rain days unpaid…"
          aria-describedby="comment-help"
          aria-invalid={error ? true : undefined}
          className="resize-none rounded-2xl border border-input bg-card p-3 text-base font-normal outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50"
        />
        <span className="self-end text-xs font-medium text-muted-foreground">
          {value.length} / {REVIEW_COMMENT_MAX}
        </span>
      </label>
      {error && <FieldError message={error} />}
      <div id="comment-help" aria-live="polite" className="-mt-4 empty:hidden">
        {issues.length > 0 && (
          <div className="flex flex-col gap-2 rounded-2xl bg-bad-soft p-4 text-sm text-bad">
            <ul className="flex flex-col gap-1">
              {issues.map((i) => (
                <li key={i.code} className="flex items-start gap-2 font-semibold">
                  <AlertTriangle strokeWidth={1.75} className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                  {i.fix}
                </li>
              ))}
            </ul>
            <p>You can still publish. Your review will be checked before it&apos;s published.</p>
          </div>
        )}
      </div>
    </>
  );
}

function Done({ children }: { children: ReactNode }) {
  return <div className="flex flex-col gap-4">{children}</div>;
}

function Notice({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-2 rounded-2xl border border-border bg-card p-4 text-sm">
      <p className="font-semibold">{title}</p>
      {children}
    </div>
  );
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

function FieldError({ id, message }: { id?: string; message: string }) {
  return (
    <p id={id} className="flex items-center gap-1.5 text-sm font-semibold text-bad">
      <AlertTriangle strokeWidth={1.75} className="size-4 shrink-0" aria-hidden="true" />
      {message}
    </p>
  );
}

/** Grupo de chips de un toque (radio). */
function Choice({
  legend,
  hint,
  options,
  value,
  error,
  onChange,
  columns,
  clearable = false,
}: {
  legend: string;
  hint?: string;
  options: readonly ChoiceOption[];
  value: string;
  error?: string;
  onChange: (value: string) => void;
  columns?: 1 | 2 | 3 | 4;
  clearable?: boolean;
}) {
  const cols = columns ?? (options.length <= 3 ? options.length : 2);
  const errorId = `${legend.replace(/\W+/g, "-").toLowerCase()}-error`;
  return (
    <fieldset className="flex flex-col gap-2" aria-describedby={error ? errorId : undefined}>
      <legend className="mb-2 flex w-full items-baseline justify-between gap-2 text-[15px] font-semibold">
        <span>
          {legend}
          {hint && <span className="font-normal text-muted-foreground"> — {hint}</span>}
        </span>
        {clearable && value !== "" && (
          <button
            type="button"
            onClick={() => onChange("")}
            className="text-xs font-semibold text-brand-strong"
          >
            Clear
          </button>
        )}
      </legend>
      <div
        className={cn(
          "grid gap-2",
          cols === 1 && "grid-cols-1",
          cols === 2 && "grid-cols-2",
          cols === 3 && "grid-cols-3",
          cols === 4 && "grid-cols-4",
        )}
      >
        {options.map((o) => {
          const on = value === o.value;
          const tone = o.tone ?? "neutral";
          return (
            <label
              key={o.value}
              className={cn(
                "flex min-h-11 cursor-pointer items-center justify-center gap-1.5 rounded-2xl border px-3 py-2 text-center text-sm font-semibold",
                cols === 1 && "justify-start text-left",
                focusRing,
                !on && "border-input bg-card text-foreground",
                on && tone === "good" && "border-good bg-good-soft text-good",
                on && tone === "bad" && "border-bad bg-bad-soft text-bad",
                on && tone === "neutral" && "border-primary bg-primary text-primary-foreground",
              )}
            >
              <input
                type="radio"
                name={`choice-${legend}`}
                value={o.value}
                checked={on}
                onChange={() => onChange(o.value)}
                onClick={() => {
                  // Volver a tocar la opción ya elegida también avanza (paso de un toque).
                  if (on) onChange(o.value);
                }}
                className="sr-only"
              />
              {on && tone === "good" && <Check strokeWidth={2.5} className="size-4" aria-hidden="true" />}
              {on && tone === "bad" && <X strokeWidth={2.5} className="size-4" aria-hidden="true" />}
              {o.label}
            </label>
          );
        })}
      </div>
      {error && <FieldError id={errorId} message={error} />}
    </fieldset>
  );
}

function NumberField({
  label,
  hint,
  name,
  value,
  error,
  onChange,
  prefix,
  inputMode = "decimal",
}: {
  label: string;
  hint?: string;
  name: string;
  value: string;
  error?: string;
  onChange: (value: string) => void;
  prefix?: string;
  inputMode?: "decimal" | "numeric";
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={name} className="text-[15px] font-semibold">
        {label}
        {hint && <span className="font-normal text-muted-foreground"> — {hint}</span>}
      </label>
      <div className="relative">
        {prefix && (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-base text-muted-foreground"
          >
            {prefix}
          </span>
        )}
        <Input
          id={name}
          name={name}
          type="number"
          inputMode={inputMode}
          step={inputMode === "numeric" ? "1" : "0.01"}
          min="0"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${name}-error` : undefined}
          className={cn(prefix && "pl-8")}
        />
      </div>
      {error && <FieldError id={`${name}-error`} message={error} />}
    </div>
  );
}

function RatingRow({
  label,
  hint,
  value,
  error,
  onChange,
}: {
  label: string;
  /** Microcopy junto al label ("Environment — team, management, …"). */
  hint?: string;
  value: string;
  error?: string;
  onChange: (value: string) => void;
}) {
  const current = Number(value) || 0;
  return (
    <fieldset className="flex flex-col gap-1.5">
      <legend className="sr-only">{hint ? `${label} — ${hint}` : label}</legend>
      <div className="flex items-center justify-between gap-3">
        <span aria-hidden="true" className="text-sm font-semibold">
          {label}
          {hint && <span className="font-normal text-muted-foreground"> — {hint}</span>}
        </span>
        {current > 0 && (
          <button type="button" onClick={() => onChange("")} className="text-xs font-semibold text-brand-strong">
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
              name={`rating-${label}`}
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
      {error && <FieldError message={error} />}
    </fieldset>
  );
}

/**
 * Lista desplegable de opción múltiple (pros o cons). No ofrece los tags que
 * ya pregunta otro paso (`REVIEW_TAGS_COVERED_BY_FORM`); si una reseña vieja
 * los tiene, se conservan al guardar.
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
  const tags = REVIEW_TAGS.filter((t) => t.kind === kind && !coveredTags.has(t.value));
  const picked = tags.filter((t) => selected.includes(t.value));
  const Icon = kind === "pro" ? Check : X;
  const title = kind === "pro" ? "Pros" : "Cons";

  return (
    <details className="group rounded-2xl border border-border bg-card" open>
      <summary className="flex min-h-11 cursor-pointer list-none items-center gap-3 rounded-2xl px-3.5 py-2 outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 [&::-webkit-details-marker]:hidden">
        <Icon
          strokeWidth={2.5}
          className={cn("size-4 shrink-0", kind === "pro" ? "text-good" : "text-bad")}
          aria-hidden="true"
        />
        <span className="flex-1 text-sm font-semibold">
          {title}
          {picked.length > 0 && (
            <span className="font-medium text-muted-foreground"> · {picked.length} selected</span>
          )}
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
                  value={t.value}
                  checked={on}
                  onChange={() => onToggle(t.value)}
                  className={cn("size-[18px] shrink-0 outline-none", kind === "pro" ? "accent-good" : "accent-bad")}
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
