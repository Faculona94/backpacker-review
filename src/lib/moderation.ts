// Auto-moderación de reseñas y avisos (SPEC § Auto-moderación).
// Funciones puras, sin imports de server: las reglas de texto corren también en
// el form para avisar en vivo. La autoridad es el server (saveReview).

import {
  BURST_NEW_ACCOUNTS,
  LISTING_PROHIBITED_TERMS,
  MODERATION_BLOCKED_TERMS,
  NEW_ACCOUNT_HOURS,
  PLAUSIBLE_HOURLY_RATE,
  REPORT_TRUST_ACCOUNT_DAYS,
  REPORT_TRUST_MIN_PUBLISHED,
  REPORTS_TO_HIDE,
  type PayType,
} from "@/lib/constants";

// --- Reglas de texto -------------------------------------------------------

export const TEXT_ISSUE_CODES = [
  "phone",
  "email",
  "url",
  "abusive",
  "person_name",
  "shouting",
  "spam",
] as const;
export type TextIssueCode = (typeof TEXT_ISSUE_CODES)[number];

export type TextIssue = { code: TextIssueCode; fix: string };

const TEXT_FIXES: Record<TextIssueCode, string> = {
  phone: "Remove the phone number.",
  email: "Remove the email address.",
  url: "Remove the link.",
  abusive:
    "Remove insults or accusations of crimes. Describe what happened with pay and conditions.",
  person_name: "Describe conditions, don't name people.",
  shouting: "Write in normal case, not ALL CAPS.",
  spam: "Remove repeated characters or words.",
};

const EMAIL_RE = /[^\s@]+@[^\s@]+\.[a-z]{2,}/gi;
const URL_RES = [
  /\bhttps?:\/\//i,
  /\bwww\./i,
  /\b[a-z0-9-]{2,}\.(?:com|net|org|io|co|me|info|biz|app|ly|link|au)\b/i,
];

/** Secuencias que parecen números de teléfono australianos. */
const SEP = "[\\s.-]?";
const PHONE_RES = [
  // Móvil: 0412 345 678, 0412345678, +61 412 345 678
  new RegExp(
    `(?<!\\d)(?:\\+?61${SEP}|0)4\\d{2}${SEP}\\d{3}${SEP}\\d{3}(?!\\d)`,
  ),
  // Fijo con código de área: 02 9876 5432, (07) 4123 4567, +61 2 9876 5432
  new RegExp(
    `(?<!\\d)(?:\\+?61${SEP}|\\(?0)[2378]\\)?${SEP}\\d{4}${SEP}\\d{4}(?!\\d)`,
  ),
  // 1300 / 1800
  new RegExp(`(?<!\\d)1[38]00${SEP}\\d{3}${SEP}\\d{3}(?!\\d)`),
];
const LOCAL_PHONE_RE = new RegExp(`(?<!\\d)(\\d{4})${SEP}(\\d{4})(?!\\d)`, "g");

function hasPhone(text: string): boolean {
  if (PHONE_RES.some((re) => re.test(text))) return true;
  // Fijo local de 8 dígitos ("9876 5432"), salvo rangos de años ("2025-2026").
  return [...text.matchAll(LOCAL_PHONE_RE)].some(
    (m) => !(isYear(m[1]) && isYear(m[2])),
  );
}

const isYear = (s: string | undefined) => !!s && /^(?:19|20)\d\d$/.test(s);

const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Palabra entera, o prefijo si termina en "*"; los espacios aceptan varios. */
const termsRe = (terms: readonly string[]) =>
  new RegExp(
    `\\b(?:${terms
      .map((t) =>
        t.endsWith("*")
          ? `${escapeRe(t.slice(0, -1)).replace(/ /g, "\\s+")}\\w*`
          : escapeRe(t).replace(/ /g, "\\s+"),
      )
      .join("|")})\\b`,
    "i",
  );

const BLOCKED_RE = termsRe(MODERATION_BLOCKED_TERMS);
const PROHIBITED_RE = termsRe(LISTING_PROHIBITED_TERMS);

/** Mayúscula inicial case-insensitive: "boss" → "[Bb]oss". */
const ci = (word: string) =>
  `[${word[0]!.toUpperCase()}${word[0]!.toLowerCase()}]${escapeRe(word.slice(1))}`;

const PERSON_ROLES = [
  "manager",
  "boss",
  "owner",
  "supervisor",
  "contractor",
  "foreman",
  "team leader",
  "leader",
  "farmer",
  "landlord",
  "chef",
  "host",
];

/** Palabras con mayúscula que no son nombres de persona. */
const NOT_NAMES = new Set(
  [
    "I",
    "The",
    "A",
    "An",
    "And",
    "But",
    "He",
    "She",
    "They",
    "We",
    "It",
    "Was",
    "Is",
    "Fair",
    "Work",
    "Australia",
    "Australian",
    "Monday",
    "Tuesday",
    "Wednesday",
    "Thursday",
    "Friday",
    "Saturday",
    "Sunday",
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
    "Christmas",
    "Easter",
  ].map((w) => w.toLowerCase()),
);

const NAME = "([A-Z][a-z]+)";
const PERSON_RES = [
  // "Mr Smith", "Mrs. Lee"
  new RegExp(`\\b(?:Mr|Mrs|Ms|Miss)\\.?\\s+${NAME}`, "g"),
  // "the manager John", "owner is Dave", "boss called Mark"
  new RegExp(
    `\\b(?:${PERSON_ROLES.map((r) => ci(r).replace(/ /g, "\\s+")).join("|")})\\s+(?:(?:is|was|called|named)\\s+)?${NAME}`,
    "g",
  ),
  // "a guy named Steve", "called Tom"
  new RegExp(`\\b(?:named|called)\\s+${NAME}`, "g"),
];

function hasPersonName(text: string): boolean {
  return PERSON_RES.some((re) =>
    [...text.matchAll(re)].some(
      (m) => !!m[1] && !NOT_NAMES.has(m[1].toLowerCase()),
    ),
  );
}

function isShouting(text: string): boolean {
  const letters = text.match(/[a-z]/gi) ?? [];
  if (letters.length < 20) return false;
  const upper = letters.filter((c) => c >= "A" && c <= "Z").length;
  return upper / letters.length > 0.5;
}

function isSpam(text: string): boolean {
  return /(\S)\1{5,}/.test(text) || /\b(\w+)(?:\s+\1\b){3,}/i.test(text);
}

function textFlags(t: string): Record<TextIssueCode, boolean> {
  const withoutEmails = t.replace(EMAIL_RE, " ");
  return {
    phone: hasPhone(t),
    email: withoutEmails !== t,
    url: URL_RES.some((re) => re.test(withoutEmails)),
    abusive: BLOCKED_RE.test(t),
    person_name: hasPersonName(t),
    shouting: isShouting(t),
    spam: isSpam(t),
  };
}

/** Problemas del comentario libre, con la sugerencia para corregirlos. */
export function checkCommentText(text: string | null | undefined): TextIssue[] {
  const t = (text ?? "").trim();
  if (!t) return [];
  const found = textFlags(t);
  return TEXT_ISSUE_CODES.filter((c) => found[c]).map((code) => ({
    code,
    fix: TEXT_FIXES[code],
  }));
}

// --- Decisión de status ----------------------------------------------------

/**
 * `new_account` y `volume` ya no se deciden (Fase 8.10): quedan para leer el
 * `moderation_reason` de reseñas viejas.
 */
export const ABUSE_CODES = ["new_account", "volume", "burst", "pay_range"] as const;
export type AbuseCode = (typeof ABUSE_CODES)[number];

/** Motivos por abuso: genérico para no enseñar a esquivarlos. */
const ABUSE_MESSAGE = "Extra check: we look at a few reviews by hand.";

export type ModerationInput = {
  comment: string | null;
  /** La cuenta del autor tiene menos de BURST_NEW_ACCOUNT_DAYS. */
  isNewAccount: boolean;
  /**
   * Otros autores con cuenta nueva que reseñaron el mismo negocio en las
   * últimas BURST_WINDOW_HOURS (sin contar al autor).
   */
  otherNewAccountsOnBusiness: number;
  payType: PayType;
  hourlyRate: number | null;
};

export type ModerationDecision = {
  status: "published" | "held";
  /** "clean" o códigos separados por coma: "text:phone,abuse:burst". */
  reason: string;
};

/**
 * Los datos estructurados ya vienen validados por Zod (rol, sí/no, ratings,
 * tags curados): siempre se publican. Lo que decide es el comentario y las
 * señales de abuso. Una cuenta nueva sola publica normalmente.
 */
export function decideStatus(input: ModerationInput): ModerationDecision {
  const codes = checkCommentText(input.comment).map((i) => `text:${i.code}`);

  const abuse: AbuseCode[] = [];
  if (
    input.isNewAccount &&
    input.otherNewAccountsOnBusiness + 1 >= BURST_NEW_ACCOUNTS
  )
    abuse.push("burst");
  if (
    input.payType === "hourly" &&
    input.hourlyRate !== null &&
    (input.hourlyRate < PLAUSIBLE_HOURLY_RATE.min ||
      input.hourlyRate > PLAUSIBLE_HOURLY_RATE.max)
  )
    abuse.push("pay_range");
  codes.push(...abuse.map((c) => `abuse:${c}`));

  return codes.length === 0
    ? { status: "published", reason: "clean" }
    : { status: "held", reason: codes.join(",") };
}

/** Mensajes para el autor ("My reviews"). Los de abuso salen genéricos. */
export function reasonMessages(reason: string | null): string[] {
  return messagesFor(reason, TEXT_FIXES);
}

function messagesFor(
  reason: string | null,
  fixes: Readonly<Record<string, string>>,
): string[] {
  if (!reason || reason === "clean") return [];
  const out = new Set<string>();
  for (const code of reason.split(",")) {
    const [kind, name] = code.split(":");
    if (kind === "text" && name && Object.hasOwn(fixes, name)) {
      out.add(fixes[name]!);
    } else if (kind === "abuse") {
      out.add(ABUSE_MESSAGE);
    }
  }
  return [...out];
}

// --- Avisos de servicios (Fase 10) ----------------------------------------

export const LISTING_ISSUE_CODES = [...TEXT_ISSUE_CODES, "prohibited"] as const;
export type ListingIssueCode = (typeof LISTING_ISSUE_CODES)[number];
export type ListingIssue = { code: ListingIssueCode; fix: string };

/**
 * Mismas reglas que las reseñas, con fixes propios: el contacto va en su campo
 * (solo lo ven usuarios logueados), nunca en el texto.
 */
const LISTING_FIXES: Record<ListingIssueCode, string> = {
  ...TEXT_FIXES,
  phone: "Put contact details in the Contact field, not in the text.",
  email: "Put contact details in the Contact field, not in the text.",
  url: "Remove the link. Put contact details in the Contact field.",
  abusive: "Remove insults or accusations. Describe what you offer.",
  person_name: "Describe what you offer, don't name people.",
  prohibited:
    "This looks like something we don't allow (see the list). If it isn't, it will be checked before it's published.",
};

/** Problemas del título + descripción de un aviso. */
export function checkListingText(text: string | null | undefined): ListingIssue[] {
  const t = (text ?? "").trim();
  if (!t) return [];
  const found: Record<ListingIssueCode, boolean> = {
    ...textFlags(t),
    prohibited: PROHIBITED_RE.test(t),
  };
  return LISTING_ISSUE_CODES.filter((c) => found[c]).map((code) => ({
    code,
    fix: LISTING_FIXES[code],
  }));
}

export type ListingModerationInput = {
  title: string;
  description: string;
  /** Horas desde que se creó la cuenta del dueño. */
  accountAgeHours: number;
};

/** Mismo formato de `reason` que las reseñas ("text:phone,abuse:new_account"). */
export function decideListingStatus(
  input: ListingModerationInput,
): ModerationDecision {
  const codes = checkListingText(`${input.title}\n${input.description}`).map(
    (i) => `text:${i.code}`,
  );
  if (input.accountAgeHours < NEW_ACCOUNT_HOURS) codes.push("abuse:new_account");
  return codes.length === 0
    ? { status: "published", reason: "clean" }
    : { status: "held", reason: codes.join(",") };
}

/** Mensajes para el dueño ("My listings"). Los de abuso salen genéricos. */
export function listingReasonMessages(reason: string | null): string[] {
  return messagesFor(reason, LISTING_FIXES);
}

// --- Reportes --------------------------------------------------------------

/** 2 reportantes distintos con reporte abierto ocultan una reseña o aviso publicado. */
export function shouldHideForReports(
  distinctReporters: number,
  status: string,
): boolean {
  return status === "published" && distinctReporters >= REPORTS_TO_HIDE;
}

/**
 * Cuenta con historial: su reporte desde la app suma para ocultar. Las demás
 * cuentas (incluidos negocios) igual pueden reportar: crea un caso, no oculta.
 */
export function isTrustedReporter(input: {
  accountAgeDays: number;
  publishedReviews: number;
}): boolean {
  return (
    input.accountAgeDays >= REPORT_TRUST_ACCOUNT_DAYS &&
    input.publishedReviews >= REPORT_TRUST_MIN_PUBLISHED
  );
}

/** Suma una decisión a `moderation_reason` sin perder las anteriores (auditoría). */
export function appendReason(prev: string | null, code: string): string {
  return prev ? `${prev},${code}` : code;
}

// --- Borrado por el autor --------------------------------------------------

/** Código que deja el autor al borrar su reseña (soft delete → `removed`). */
export const AUTHOR_DELETED = "author:deleted";

export function isAuthorDeleted(reason: string | null): boolean {
  return (reason ?? "").split(",").includes(AUTHOR_DELETED);
}

// --- Negocios agregados por usuarios (Fase 8.12) ---------------------------

/**
 * Reglas de texto que aplican a nombre/dirección de un negocio. Sin
 * `person_name`, `shouting` ni `spam`: muchos negocios llevan nombre de
 * persona ("Joe's Farm") o siglas en mayúsculas.
 */
const BUSINESS_TEXT_CODES = ["phone", "email", "url", "abusive"] as const satisfies readonly TextIssueCode[];

export type UserBusinessInput = {
  name: string;
  address: string | null;
  locality: string | null;
  /** Resultado de la RPC `business_duplicate_nearby`. */
  duplicateNearby: boolean;
};

/**
 * Dirección en Australia (coords dentro de AU_BOUNDS y estado válido) ya la
 * garantiza el schema Zod. Acá: sin duplicado cercano y texto limpio →
 * `published`; si no → `pending` para el admin.
 */
export function decideUserBusinessStatus(input: UserBusinessInput): {
  status: "published" | "pending";
  reasons: string[];
} {
  const text = [input.name, input.address, input.locality].filter(Boolean).join("\n");
  const flags = textFlags(text);
  const reasons = [
    ...(input.duplicateNearby ? ["duplicate_nearby"] : []),
    ...BUSINESS_TEXT_CODES.filter((c) => flags[c]).map((c) => `text:${c}`),
  ];
  return { status: reasons.length === 0 ? "published" : "pending", reasons };
}
