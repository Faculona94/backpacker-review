// Enums y tags curados. En DB se guarda siempre el slug (`value`), nunca el label.

type Option<T extends string> = { readonly value: T; readonly label: string };

const values = <T extends string>(options: readonly Option<T>[]) =>
  options.map((o) => o.value) as [T, ...T[]];

// --- Reviews ---------------------------------------------------------------

export const JOB_ROLES = [
  { value: "fruit_picker", label: "Fruit / veg picker" },
  { value: "packer", label: "Packer / packing shed" },
  { value: "farmhand", label: "Farmhand" },
  { value: "machine_operator", label: "Tractor / machine operator" },
  { value: "pruner", label: "Pruner / vineyard hand" },
  { value: "meat_processing", label: "Meat processing" },
  { value: "barista", label: "Barista" },
  { value: "waiter", label: "Waiter / floor staff" },
  { value: "bartender", label: "Bartender" },
  { value: "kitchen_hand", label: "Kitchen hand" },
  { value: "chef", label: "Chef / cook" },
  { value: "housekeeping", label: "Housekeeping" },
  { value: "hostel_reception", label: "Hostel reception" },
  { value: "work_for_accommodation", label: "Work for accommodation" },
  { value: "retail", label: "Retail" },
  { value: "construction", label: "Construction / labourer" },
  { value: "mine_worker", label: "Mine / site worker" },
  { value: "cleaner", label: "Cleaner" },
  { value: "other", label: "Other" },
] as const satisfies readonly Option<string>[];
export type JobRole = (typeof JOB_ROLES)[number]["value"];
export const JOB_ROLE_VALUES = values(JOB_ROLES);

/**
 * Tipo de trabajo (paso 1 del form) y los roles que se ofrecen para cada uno
 * (paso 2). Un rol puede estar en varios tipos. Hostel = trabajar en el
 * hostel, nunca la estadía como huésped.
 */
export const JOB_TYPES = [
  {
    value: "farm",
    label: "Farm",
    roles: [
      "fruit_picker",
      "packer",
      "farmhand",
      "pruner",
      "machine_operator",
      "meat_processing",
      "work_for_accommodation",
      "other",
    ],
  },
  {
    value: "hospitality",
    label: "Hospitality, café or bar",
    roles: [
      "barista",
      "waiter",
      "bartender",
      "kitchen_hand",
      "chef",
      "housekeeping",
      "other",
    ],
  },
  {
    value: "hostel",
    label: "Working at a hostel",
    roles: [
      "hostel_reception",
      "housekeeping",
      "work_for_accommodation",
      "bartender",
      "kitchen_hand",
      "other",
    ],
  },
  {
    value: "construction",
    label: "Construction",
    roles: ["construction", "machine_operator", "other"],
  },
  {
    value: "mining",
    label: "Mining",
    roles: ["mine_worker", "machine_operator", "kitchen_hand", "cleaner", "other"],
  },
  {
    value: "cleaning",
    label: "Cleaning",
    roles: ["cleaner", "housekeeping", "other"],
  },
  { value: "other", label: "Other", roles: ["retail", "other"] },
] as const satisfies readonly (Option<string> & {
  readonly roles: readonly JobRole[];
})[];
export type JobType = (typeof JOB_TYPES)[number]["value"];
export const JOB_TYPE_VALUES = values(JOB_TYPES);

/** Roles que se ofrecen para un tipo de trabajo (vacío si el tipo no existe). */
export function rolesForJobType(jobType: string): readonly JobRole[] {
  return JOB_TYPES.find((t) => t.value === jobType)?.roles ?? [];
}

/** ¿Recibió payslip? */
export const PAYSLIP_OPTIONS = [
  { value: "yes", label: "Yes" },
  { value: "sometimes", label: "Sometimes" },
  { value: "no", label: "No" },
] as const satisfies readonly Option<string>[];
export type PayslipOption = (typeof PAYSLIP_OPTIONS)[number]["value"];
export const PAYSLIP_VALUES = values(PAYSLIP_OPTIONS);

/** ¿Le pagaron superannuation? */
export const SUPER_OPTIONS = [
  { value: "yes", label: "Yes" },
  { value: "no", label: "No" },
  { value: "unsure", label: "Not sure" },
] as const satisfies readonly Option<string>[];
export type SuperOption = (typeof SUPER_OPTIONS)[number]["value"];
export const SUPER_VALUES = values(SUPER_OPTIONS);

/** ¿Trial no pago? (`unpaid_trial` = cualquiera menos `none`). */
export const TRIAL_LENGTHS = [
  { value: "none", label: "No" },
  { value: "few_hours", label: "A few hours" },
  { value: "day_or_more", label: "A day or more" },
] as const satisfies readonly Option<string>[];
export type TrialLength = (typeof TRIAL_LENGTHS)[number]["value"];
export const TRIAL_LENGTH_VALUES = values(TRIAL_LENGTHS);

/** Unidad de la paga por pieza ("$2.50 per bucket"). */
export const PIECE_UNITS = [
  { value: "bin", label: "bin" },
  { value: "bucket", label: "bucket" },
  { value: "crate", label: "crate" },
  { value: "tray", label: "tray / punnet" },
  { value: "kg", label: "kg" },
  { value: "tree", label: "tree" },
  { value: "vine", label: "vine" },
  { value: "other", label: "other unit" },
] as const satisfies readonly Option<string>[];
export type PieceUnit = (typeof PIECE_UNITS)[number]["value"];
export const PIECE_UNIT_VALUES = values(PIECE_UNITS);

/** Rangos aceptados en el form (AUD). */
export const PIECE_RATE_MAX = 1000;
export const ACCOMMODATION_COST_WEEK_MAX = 2000;

/** Tiempo estimado que se muestra en el form ("~2 min"). */
export const REVIEW_FORM_MINUTES = 2;

/**
 * Agregados de la ficha: si un negocio tiene al menos esta cantidad de reseñas
 * publicadas en los últimos 12 meses, se calculan solo con esas. Espejo de la
 * vista `business_review_stats` (migración review_form_v2): cambiar ambos.
 */
export const REVIEW_WINDOW_MIN_RECENT = 3;

export const EMPLOYMENT_TYPES = [
  { value: "current", label: "Current employee" },
  { value: "former", label: "Former employee" },
] as const satisfies readonly Option<string>[];
export type EmploymentType = (typeof EMPLOYMENT_TYPES)[number]["value"];
export const EMPLOYMENT_TYPE_VALUES = values(EMPLOYMENT_TYPES);

/** Tipo de contrato: define con qué mínimo de Fair Work se compara la paga. */
export const EMPLOYMENT_BASES = [
  { value: "full_time", label: "Full-time" },
  { value: "part_time", label: "Part-time" },
  { value: "casual", label: "Casual" },
] as const satisfies readonly Option<string>[];
export type EmploymentBasis = (typeof EMPLOYMENT_BASES)[number]["value"];
export const EMPLOYMENT_BASIS_VALUES = values(EMPLOYMENT_BASES);

/**
 * National Minimum Wage de Fair Work (adultos), AUD por hora. Actualizar cada
 * 1 de julio. `casual` = base + 25% de casual loading. Reseñas sin tipo de
 * contrato (anteriores al campo) se comparan con `base`.
 */
export const MINIMUM_WAGE = {
  base: 26.44,
  casual: 33.05,
  effectiveFrom: "2026-07-01",
  source: "https://www.fairwork.gov.au/pay-and-wages/minimum-wages",
} as const;

/**
 * Mínimos por award para "Check my pay" (`/pay`), AUD por hora, adultos.
 * `base` = full-time / part-time del nivel de entrada (Horticulture L1,
 * Hospitality Introductory, Pastoral FLH1): el piso legal, para no marcar como
 * ilegal una paga que no lo es. `next` = nivel siguiente (L2 / Hospitality L1 /
 * FLH2), al que pasa la mayoría tras los primeros meses; se muestra como nota.
 * `casual` = con 25% de casual loading, redondeado al centavo como en la pay
 * guide. Fuente: Annual Wage Review 2026 ([2026] FWCFB 3500, +4,75%).
 * Actualizar cada 1 de julio. `national` ("Not sure") = National Minimum Wage.
 */
const ENTRY_LEVEL_2026 = {
  base: 25.74,
  casual: 32.18,
  next: { base: 26.44, casual: 33.05 },
} as const;

export const AWARD_RATES = {
  effectiveFrom: "2026-07-01",
  source: "https://www.fairwork.gov.au/pay-and-wages/minimum-wages",
  awards: {
    horticulture: {
      label: "Farm (Horticulture)",
      name: "Horticulture Award",
      ...ENTRY_LEVEL_2026,
      source:
        "https://www.fairwork.gov.au/ArticleDocuments/872/horticulture-award-ma000028-pay-guide.pdf",
    },
    hospitality: {
      label: "Hospitality",
      name: "Hospitality Award",
      ...ENTRY_LEVEL_2026,
      source:
        "https://www.fairwork.gov.au/ArticleDocuments/872/hospitality-industry-general-award-ma000009-pay-guide.pdf",
    },
    pastoral: {
      label: "Livestock (Pastoral)",
      name: "Pastoral Award",
      ...ENTRY_LEVEL_2026,
      source:
        "https://www.fairwork.gov.au/ArticleDocuments/872/pastoral-award-ma000035-pay-guide.pdf",
    },
    national: {
      label: "Not sure",
      name: "National Minimum Wage",
      base: MINIMUM_WAGE.base,
      casual: MINIMUM_WAGE.casual,
      source: MINIMUM_WAGE.source,
    },
  },
} as const;
export type AwardId = keyof typeof AWARD_RATES.awards;
export const AWARD_IDS = Object.keys(AWARD_RATES.awards) as [AwardId, ...AwardId[]];

/**
 * Red flags de "Is it legit?" (`/legit`). `high`: alcanza una sola para "High
 * risk". `reportedAs`: cómo se describe cuando ya lo reportaron reseñas
 * publicadas (ver `reportedFlags` en `src/lib/legit.ts`); sin él, el flag no
 * se puede cruzar con reseñas.
 */
export const LEGIT_FLAGS = [
  {
    value: "placement_fee",
    label: "They want you to pay for the job or a 'placement fee'",
    why: "An employer can't make you pay to get or keep a job.",
    severity: "high",
    url: "https://www.fairwork.gov.au/pay-and-wages/deductions-from-pay",
    question: "Is there any fee or cost to start this job?",
  },
  {
    value: "cash_no_payslip",
    label: "Cash only, no payslip",
    why: "You must get a payslip within 1 working day of pay day, with tax and super paid.",
    severity: "high",
    url: "https://www.fairwork.gov.au/pay-and-wages/paying-wages/pay-slips",
    question: "Will I get a payslip every pay day, and is super paid?",
    reportedAs: "cash only or no payslip",
  },
  {
    value: "below_minimum",
    label: "The pay is below the minimum wage",
    why: "Everyone gets at least the award minimum, piece workers on farms too.",
    severity: "high",
    url: "https://www.fairwork.gov.au/pay-and-wages/minimum-wages",
    question: "What's the hourly rate before tax, and which award applies?",
    reportedAs: "below minimum wage",
  },
  {
    value: "keeps_passport",
    label: "They want to keep your passport",
    why: "No employer can hold your passport or visa documents.",
    severity: "high",
    url: "https://www.fairwork.gov.au/find-help-for/visa-holders-and-migrants",
    question: "Do you need to keep any of my documents?",
  },
  {
    value: "unpaid_trial",
    label: "Trial longer than a few hours, unpaid",
    why: "An unpaid trial must be short and only to show your skills. Real work is paid.",
    severity: "medium",
    url: "https://www.fairwork.gov.au/pay-and-wages/unpaid-work/unpaid-trials",
    question: "Is the trial paid, and how long is it?",
    reportedAs: "unpaid trial",
  },
  {
    value: "rent_deducted",
    label: "Rent taken from your pay without a written agreement",
    why: "Deductions from your pay need your written OK and must be reasonable.",
    severity: "medium",
    url: "https://www.fairwork.gov.au/pay-and-wages/deductions-from-pay",
    question: "Can I see the rent and how it's paid in writing?",
    reportedAs: "rent deducted from pay",
  },
  {
    value: "no_88_days_proof",
    label: "They won't confirm the 88 days in writing",
    why: "Only specified work in eligible postcodes counts. Keep payslips as proof.",
    severity: "medium",
    url: "https://immi.homeaffairs.gov.au/visas/getting-a-visa/visa-listing/work-holiday-417/specified-work",
    question: "Can you confirm in writing that this job counts for the 88 days, with the postcode?",
    reportedAs: "didn't count for 88 days",
  },
  {
    value: "piece_rate_no_agreement",
    label: "Piece rate with no written agreement",
    why: "Piece rates need a written agreement, and you still get at least the hourly minimum.",
    severity: "medium",
    url: "https://horticulture.fairwork.gov.au/pay-and-piece-rates",
    question: "Can I have the piece rate agreement in writing before I start?",
  },
] as const satisfies readonly (Option<string> & {
  readonly why: string;
  readonly severity: "high" | "medium";
  readonly url: string;
  readonly question: string;
  readonly reportedAs?: string;
})[];
export type LegitFlag = (typeof LEGIT_FLAGS)[number]["value"];

export const PAY_TYPES = [
  { value: "hourly", label: "Hourly rate" },
  { value: "piece", label: "Piece rate" },
] as const satisfies readonly Option<string>[];
export type PayType = (typeof PAY_TYPES)[number]["value"];
export const PAY_TYPE_VALUES = values(PAY_TYPES);

export const COUNTS_88_DAYS = [
  { value: "yes", label: "Yes" },
  { value: "no", label: "No" },
  { value: "na", label: "Not applicable" },
] as const satisfies readonly Option<string>[];
export type Counts88Days = (typeof COUNTS_88_DAYS)[number]["value"];
export const COUNTS_88_DAYS_VALUES = values(COUNTS_88_DAYS);

/**
 * Labels de los ratings (1–5). La clave es el slug de la columna
 * (`rating_<clave>`, `avg_<clave>`), estable en DB: "treatment" se muestra
 * como "Environment" sin migrar.
 */
export const RATING_LABELS = {
  pay: "Pay",
  conditions: "Conditions",
  treatment: "Environment",
  accommodation: "Accommodation",
} as const;
export type RatingKey = keyof typeof RATING_LABELS;

/** Microcopy del form junto al label. */
export const RATING_HINTS: Partial<Record<RatingKey, string>> = {
  treatment: "team, management, how you were treated",
};

/** Tags curados: lista cerrada, sin texto libre. Describen hechos, no personas. */
export const REVIEW_TAG_KINDS = ["pro", "con"] as const;
export type ReviewTagKind = (typeof REVIEW_TAG_KINDS)[number];

type TagOption<T extends string> = Option<T> & { readonly kind: ReviewTagKind };

/** Orden = orden de display (pros primero). Los slugs nunca cambian: van en DB. */
export const REVIEW_TAGS = [
  // Pros
  { value: "paid_on_time", label: "Paid on time", kind: "pro" },
  { value: "overtime_paid", label: "Overtime paid", kind: "pro" },
  { value: "super_paid", label: "Super paid", kind: "pro" },
  { value: "regular_hours", label: "Regular hours", kind: "pro" },
  { value: "breaks_given", label: "Breaks given", kind: "pro" },
  { value: "training_provided", label: "Training provided", kind: "pro" },
  { value: "safety_gear_provided", label: "Safety gear provided", kind: "pro" },
  { value: "transport_provided", label: "Transport provided", kind: "pro" },
  { value: "accommodation_provided", label: "Accommodation provided", kind: "pro" },
  { value: "flexible_roster", label: "Flexible roster", kind: "pro" },
  { value: "supportive_team", label: "Supportive team", kind: "pro" },
  // Cons
  { value: "late_pay", label: "Late pay", kind: "con" },
  { value: "unpaid_overtime", label: "Unpaid overtime", kind: "con" },
  { value: "hours_cut_often", label: "Hours often cut", kind: "con" },
  { value: "short_notice_shifts", label: "Shifts changed at short notice", kind: "con" },
  { value: "no_breaks", label: "No breaks given", kind: "con" },
  { value: "heat_exposure", label: "Heat exposure", kind: "con" },
  { value: "rent_deducted_from_pay", label: "Rent deducted from pay", kind: "con" },
  { value: "weather_dependent", label: "Work depends on weather", kind: "con" },
  { value: "remote_location", label: "Remote location", kind: "con" },
] as const satisfies readonly TagOption<string>[];
export type ReviewTag = (typeof REVIEW_TAGS)[number]["value"];
export const REVIEW_TAG_VALUES = values(REVIEW_TAGS);

/**
 * Tags que repiten una pregunta del form v2 (Fase 8.9): no se ofrecen en el
 * paso de pros/cons, pero siguen válidos para las reseñas anteriores.
 */
export const REVIEW_TAGS_COVERED_BY_FORM = [
  "paid_on_time",
  "late_pay",
  "super_paid",
  "accommodation_provided",
  "rent_deducted_from_pay",
] as const satisfies readonly ReviewTag[];

export const REVIEW_COMMENT_MAX = 1000;

/** Decidido por la auto-moderación en el server, nunca por el cliente. */
export const REVIEW_STATUSES = ["published", "held", "hidden", "removed"] as const;
export type ReviewStatus = (typeof REVIEW_STATUSES)[number];

// --- Businesses ------------------------------------------------------------

export const BUSINESS_SOURCES = ["fsq", "user"] as const;
export type BusinessSource = (typeof BUSINESS_SOURCES)[number];

export const BUSINESS_STATUSES = ["published", "pending", "rejected"] as const;
export type BusinessStatus = (typeof BUSINESS_STATUSES)[number];

/**
 * Resumen de las señales de cierre (Fase 8.2), lo decide `src/lib/open-status.ts`.
 * `likely_closed` y `closed` son soft delete (Fase 8.12): RLS los oculta de
 * mapa, búsqueda y ficha junto con sus reseñas. Nada se borra; al reabrir
 * (admin o re-import FSQ) vuelve todo.
 */
export const OPEN_STATUSES = ["open", "unknown", "likely_closed", "closed"] as const;
export type OpenStatus = (typeof OPEN_STATUSES)[number];
export const HIDDEN_OPEN_STATUSES = ["likely_closed", "closed"] as const satisfies readonly OpenStatus[];
/** Filtro PostgREST para `.not("open_status", "in", …)` (también lo aplica RLS; acá cubre al admin). */
export const HIDDEN_OPEN_STATUS_FILTER = `(${HIDDEN_OPEN_STATUSES.join(",")})`;

/** Origen de cada fila de `business_checks`. */
export const CHECK_SOURCES = ["community", "fsq", "admin"] as const;
export type CheckSource = (typeof CHECK_SOURCES)[number];
export const CHECK_RESULTS = ["open", "closed"] as const;
export type CheckResult = (typeof CHECK_RESULTS)[number];

/** Votos "No" de usuarios distintos (sin "Yes" posterior) que marcan un negocio `likely_closed`. */
export const CLOSED_VOTES_TO_HIDE = 2;

// Alta de negocios por usuarios (Fase 4). `category` guarda texto para mostrar,
// igual que los labels que trae Foursquare; no es un enum nuestro.
export const USER_BUSINESS_CATEGORIES = [
  "Farm",
  "Orchard",
  "Vineyard",
  "Packing Shed",
  "Café",
  "Restaurant",
  "Bar",
  "Hotel",
  "Hostel",
  "Caravan Park",
  "Store",
  "Construction",
] as const;

export const AU_STATES = [
  { value: "NSW", label: "New South Wales" },
  { value: "VIC", label: "Victoria" },
  { value: "QLD", label: "Queensland" },
  { value: "WA", label: "Western Australia" },
  { value: "SA", label: "South Australia" },
  { value: "TAS", label: "Tasmania" },
  { value: "NT", label: "Northern Territory" },
  { value: "ACT", label: "Australian Capital Territory" },
] as const satisfies readonly Option<string>[];
export type AuState = (typeof AU_STATES)[number]["value"];
export const AU_STATE_VALUES = values(AU_STATES);

/**
 * Alta de negocios por usuarios (Fase 8.12): se publica solo si no hay otro
 * negocio a <= este radio con nombre parecido (pg_trgm word_similarity).
 * Si lo hay, queda `pending` para el admin.
 */
export const USER_BUSINESS_DUPLICATE_RADIUS_M = 150;
export const USER_BUSINESS_DUPLICATE_SIMILARITY = 0.5;

/** Mismo recorte que el import de Foursquare (lng/lat). */
export const AU_BOUNDS = {
  minLng: 112.0,
  minLat: -44.5,
  maxLng: 154.5,
  maxLat: -9.0,
} as const;

/**
 * Grupos del mapa (`/map?group=…`, chips de la home). Cada grupo es una lista
 * de patrones ILIKE sobre `businesses.category` (texto de Foursquare), armada
 * mirando las categorías reales de la tabla. Bodegas, viñedos, sidrerías y
 * meaderies tienen grupo propio (no son farm); hoteles y moteles van en
 * hospitality.
 */
export const MAP_GROUPS = [
  {
    value: "farm",
    label: "Farm work",
    categoryPatterns: [
      "Farm",
      "Urban Farm",
      "Agriculture and Forestry Service",
    ],
  },
  {
    value: "winery",
    label: "Wineries",
    categoryPatterns: ["Winery", "Vineyard", "Cidery", "Meadery"],
  },
  {
    value: "hospitality",
    label: "Hospitality",
    categoryPatterns: [
      "%Restaurant",
      "%Café",
      "%Cafe%",
      "%Coffee%",
      "%Bar",
      "%Pub",
      "%Shop",
      "%Joint",
      "%Spot",
      "%Place",
      "%House",
      "Tea Room",
      "Ice Cream Parlor",
      "Bakery",
      "Pizzeria",
      "Bistro",
      "Brasserie",
      "Diner",
      "Lounge",
      "Speakeasy",
      "Beer Garden",
      "Brewery",
      "Distillery",
      "Deli",
      "Food Court",
      "Food Truck",
      "Food Stand",
      "Cafeteria",
      "Buffet",
      "Creperie",
      "Steakhouse",
      "Churrascaria",
      "Cha Chaan Teng",
      "Dining and Drinking",
      "Hotel",
      "Motel",
      "Resort",
      "Inn",
      "Lodge",
    ],
  },
  { value: "hostel", label: "Hostels", categoryPatterns: ["Hostel"] },
] as const satisfies readonly (Option<string> & {
  readonly categoryPatterns: readonly string[];
})[];
export type MapGroup = (typeof MAP_GROUPS)[number]["value"];

// --- Home: regiones piloto -------------------------------------------------

/**
 * Regiones de "This month in <región>" (Fase 8.6). Cuentan las reseñas de
 * negocios a <= `radiusM` del centro; el mes corre en la zona horaria de la
 * región. La primera es el default.
 */
export const PILOT_REGIONS = [
  {
    value: "margaret_river",
    label: "Margaret River",
    lat: -33.955,
    lng: 115.075,
    radiusM: 45_000,
    timeZone: "Australia/Perth",
  },
  {
    value: "byron_bay",
    label: "Byron Bay",
    lat: -28.643,
    lng: 153.612,
    radiusM: 30_000,
    timeZone: "Australia/Sydney",
  },
] as const satisfies readonly (Option<string> & {
  lat: number;
  lng: number;
  radiusM: number;
  timeZone: string;
})[];
export type PilotRegion = (typeof PILOT_REGIONS)[number];
export type PilotRegionValue = PilotRegion["value"];
export const PILOT_REGION_VALUES = values(PILOT_REGIONS);

/** Meta mensual de reseñas por región ("7 of 20 reports"). */
export const REGION_MONTHLY_GOAL = 20;
/** Con menos reseñas en el mes no se muestran hechos, solo la meta. */
export const REGION_FACTS_MIN_REPORTS = 3;
/** Cookie con la región elegida en "Change". */
export const HOME_REGION_COOKIE = "home_region";

// --- Reports ---------------------------------------------------------------

export const REPORT_REASONS = [
  { value: "false_information", label: "Contains false information" },
  { value: "personal_information", label: "Identifies or names a person" },
  { value: "offensive", label: "Offensive or abusive language" },
  { value: "not_an_employee", label: "Not written by a worker" },
  { value: "spam", label: "Spam" },
  { value: "other", label: "Other" },
] as const satisfies readonly Option<string>[];
export type ReportReason = (typeof REPORT_REASONS)[number]["value"];
export const REPORT_REASON_VALUES = values(REPORT_REASONS);

export const REPORT_STATUSES = ["open", "resolved", "dismissed"] as const;
export type ReportStatus = (typeof REPORT_STATUSES)[number];

export const REPORT_DETAILS_MAX = 1000;
/** Reportantes distintos (con reporte abierto) que ocultan una reseña publicada. */
export const REPORTS_TO_HIDE = 2;
/**
 * Reportes sin resolver a los N días → reseña `removed` (cron diario, ver
 * supabase function `expire_reports`). Garantiza bajarla en < 7 días.
 */
export const REPORT_AUTO_REMOVE_DAYS = 5;

export const PROFILE_ROLES = ["user", "admin"] as const;
export type ProfileRole = (typeof PROFILE_ROLES)[number];

// --- Auto-moderación (src/lib/moderation.ts) -------------------------------

/**
 * Insultos y acusaciones penales: un comentario que los contenga queda `held`.
 * Se comparan como palabra entera (o prefijo cuando terminan en "*").
 */
export const MODERATION_BLOCKED_TERMS = [
  // Insultos
  "idiot*",
  "moron*",
  "stupid",
  "dumb",
  "retard*",
  "asshole*",
  "arsehole*",
  "bastard*",
  "bitch*",
  "cunt*",
  "dick",
  "dickhead*",
  "fuck*",
  "shit*",
  "wanker*",
  "slut*",
  "whore*",
  "scum*",
  "creep*",
  "pervert*",
  "psycho*",
  "loser*",
  // Acusaciones penales
  "scam*",
  "thief",
  "thieves",
  "steal*",
  "stole",
  "stolen",
  "fraud*",
  "criminal*",
  "crook*",
  "rapist*",
  "rape",
  "raped",
  "molest*",
  "assault*",
  "drug dealer*",
  "trafficking",
  "slave driver*",
] as const;

/** Rango plausible de paga por hora (AUD). Permite reportar paga bajo el mínimo. */
export const PLAUSIBLE_HOURLY_RATE = { min: 5, max: 80 } as const;
/**
 * Avisos de /services: cuentas más nuevas que esto quedan `held`. Las reseñas
 * ya no usan esta regla (SPEC, Decisiones 2026-12-15).
 */
export const NEW_ACCOUNT_HOURS = 24;
/**
 * Patrón de reseñas falsas: si una cuenta nueva (< BURST_NEW_ACCOUNT_DAYS)
 * reseña un negocio que en las últimas BURST_WINDOW_HOURS ya recibió reseñas de
 * otras cuentas nuevas, y en total son BURST_NEW_ACCOUNTS o más → `held`.
 */
export const BURST_NEW_ACCOUNT_DAYS = 7;
export const BURST_WINDOW_HOURS = 72;
export const BURST_NEW_ACCOUNTS = 3;
/** Cuentas con historial (botón "Report" que suma para ocultar). */
export const REPORT_TRUST_ACCOUNT_DAYS = 7;
export const REPORT_TRUST_MIN_PUBLISHED = 1;

// --- Backpacker services (Fase 10) -----------------------------------------

/** Rubros permitidos (lista cerrada). En DB se guarda el slug. */
export const LISTING_CATEGORIES = [
  { value: "vehicle_sale", label: "Cars & vans for sale" },
  { value: "gear_sale", label: "Gear for sale" },
  { value: "room_share", label: "Rooms & house share" },
  { value: "moving_storage", label: "Moving & storage" },
  { value: "cleaning_odd_jobs", label: "Cleaning & odd jobs" },
  { value: "repairs", label: "Repairs (bikes, phones, vans)" },
  { value: "lessons", label: "Lessons & tutoring" },
  { value: "photo_creative", label: "Photography & creative" },
  { value: "other", label: "Other" },
] as const satisfies readonly Option<string>[];
export type ListingCategory = (typeof LISTING_CATEGORIES)[number]["value"];
export const LISTING_CATEGORY_VALUES = values(LISTING_CATEGORIES);

/** Rubros prohibidos: se muestran en el form y en /terms. */
export const LISTING_PROHIBITED = [
  "Alcohol, tobacco or vapes",
  "Passenger transport or lifts",
  "Health, medical or massage",
  "Weapons",
  "Drugs",
  "Visa or migration advice",
  "Financial or tax advice",
  "Jobs and recruitment",
  "Adult services",
  "Gambling",
] as const;

/**
 * Palabras de rubros prohibidos: un aviso que las contenga queda `held` para
 * revisión. Mismo formato que MODERATION_BLOCKED_TERMS ("*" = prefijo).
 */
export const LISTING_PROHIBITED_TERMS = [
  // Alcohol / tabaco
  "alcohol*",
  "beer*",
  "wine*",
  "liquor",
  "vodka",
  "goon",
  "booze",
  "cigarette*",
  "tobacco",
  "vape*",
  "vaping",
  // Transporte de pasajeros
  "lift",
  "lifts",
  "rideshare*",
  "ride share*",
  "carpool*",
  "car pool*",
  "taxi*",
  "uber",
  "airport transfer*",
  // Salud
  "massage*",
  "medical",
  "medicine*",
  "physio*",
  "prescription*",
  // Armas / drogas
  "gun",
  "guns",
  "firearm*",
  "weapon*",
  "ammo",
  "drug*",
  "weed",
  "cannabis",
  "marijuana",
  // Visa / finanzas
  "visa advice",
  "visa agent*",
  "migration agent*",
  "sponsorship",
  "tax agent*",
  "tax advice",
  "financial advice",
  // Empleo (job board fuera de alcance)
  "job offer*",
  "now hiring",
  "we're hiring",
  "we are hiring",
  "recruit*",
  // Adultos / apuestas
  "escort*",
  "adult",
  "sex*",
  "gambling",
  "gamble*",
  "betting",
  "casino*",
] as const;

export const LISTING_TITLE_MAX = 80;
export const LISTING_DESCRIPTION_MAX = 1000;
export const LISTING_CONTACT_MAX = 120;
/** Un aviso vence solo a los N días (`expires_at`); se puede renovar. */
export const LISTING_DURATION_DAYS = 30;
/** "Renew" se habilita en los últimos N días o ya vencido. */
export const LISTING_RENEW_WINDOW_DAYS = 7;
/** Avisos vigentes (no removidos ni vencidos) por usuario. */
export const LISTINGS_ACTIVE_MAX = 3;
/** Zoom mínimo para fijar el pin de un aviso (pueblo o barrio, no la casa). */
export const LISTING_PIN_MIN_ZOOM = 11;

export const LISTING_REPORT_REASONS = [
  { value: "prohibited", label: "Not allowed on the site (see the list)" },
  { value: "misleading", label: "Misleading or fake" },
  { value: "offensive", label: "Offensive or abusive language" },
  { value: "personal_information", label: "Identifies or names a person" },
  { value: "spam", label: "Spam" },
  { value: "other", label: "Other" },
] as const satisfies readonly Option<string>[];
export type ListingReportReason = (typeof LISTING_REPORT_REASONS)[number]["value"];
export const LISTING_REPORT_REASON_VALUES = values(LISTING_REPORT_REASONS);

// --- Login (Fase 8.10) -----------------------------------------------------

/**
 * Bandejas de email descartables: no pueden loguearse (anti-spam de cuentas).
 * Se compara el dominio y sus subdominios (ver `isDisposableEmail`). Lista
 * curada de los servicios más comunes; sumar dominios acá si aparecen otros.
 */
export const DISPOSABLE_EMAIL_DOMAINS = [
  "10minutemail.com",
  "10minutemail.net",
  "20minutemail.com",
  "33mail.com",
  "anonaddy.me",
  "burnermail.io",
  "byom.de",
  "chacuo.net",
  "cock.li",
  "crazymailing.com",
  "cuvox.de",
  "dayrep.com",
  "deadaddress.com",
  "discard.email",
  "discardmail.com",
  "disposablemail.com",
  "dispostable.com",
  "dropmail.me",
  "einrot.com",
  "emailfake.com",
  "emailondeck.com",
  "emailtemporanea.net",
  "fakeinbox.com",
  "fakemail.net",
  "fakemailgenerator.com",
  "fleckens.hu",
  "getairmail.com",
  "getnada.com",
  "guerrillamail.biz",
  "guerrillamail.com",
  "guerrillamail.de",
  "guerrillamail.info",
  "guerrillamail.net",
  "guerrillamail.org",
  "guerrillamailblock.com",
  "gustr.com",
  "harakirimail.com",
  "inboxbear.com",
  "inboxkitten.com",
  "incognitomail.org",
  "jetable.org",
  "jourrapide.com",
  "kurzepost.de",
  "linshiyouxiang.net",
  "mail-temp.com",
  "mail.tm",
  "mail7.io",
  "maildrop.cc",
  "mailcatch.com",
  "maildim.com",
  "mailinator.com",
  "mailinator.net",
  "mailinator2.com",
  "mailnesia.com",
  "mailpoof.com",
  "mailsac.com",
  "mailtemp.net",
  "mintemail.com",
  "mohmal.com",
  "moakt.com",
  "my10minutemail.com",
  "mytemp.email",
  "mytrashmail.com",
  "nada.email",
  "nwytg.net",
  "objectmail.com",
  "one-time.email",
  "onetimemail.net",
  "owlymail.com",
  "pokemail.net",
  "rhyta.com",
  "rootfest.net",
  "sharklasers.com",
  "spam4.me",
  "spambog.com",
  "spambox.us",
  "spamgourmet.com",
  "spamthisplease.com",
  "superrito.com",
  "teleworm.us",
  "temp-mail.io",
  "temp-mail.org",
  "tempail.com",
  "tempemail.net",
  "tempinbox.com",
  "tempmail.com",
  "tempmail.dev",
  "tempmail.net",
  "tempmail.plus",
  "tempmailo.com",
  "tempmailaddress.com",
  "tempr.email",
  "throwawaymail.com",
  "tmail.ws",
  "tmailor.com",
  "tmpmail.net",
  "tmpmail.org",
  "trash-mail.com",
  "trashmail.com",
  "trashmail.de",
  "trashmail.me",
  "trashmail.net",
  "trbvm.com",
  "wegwerfmail.de",
  "wegwerfmail.net",
  "yopmail.com",
  "yopmail.fr",
  "yopmail.net",
  "zetmail.com",
] as const;
