// Partners de /resources y de la ficha. Pagar nunca cambia, oculta ni ordena
// reseñas (ver /how-we-make-money). `url: null` = placeholder: la card no se muestra.
// Las URLs de afiliado (affiliate: true) son de prueba (home pública del
// partner) hasta que el dueño cargue los links reales.

export const PARTNER_SECTIONS = [
  {
    id: "just_arrived",
    title: "Just arrived",
    intro: "Bank account, phone and cover for your first weeks.",
  },
  {
    id: "working",
    title: "Working",
    intro: "Your rights at work and the tickets many jobs ask for.",
  },
  {
    id: "money",
    title: "Money",
    intro: "Sending money home and getting your tax back.",
  },
  {
    id: "leaving",
    title: "Leaving Australia",
    intro: "Claim the super your employers paid before you go.",
  },
] as const;

export type PartnerSection = (typeof PARTNER_SECTIONS)[number]["id"];

export type Partner = {
  readonly id: string;
  readonly section: PartnerSection;
  readonly title: string;
  readonly description: string;
  readonly url: string | null;
  readonly affiliate: boolean;
  /** Quién publica el link (se muestra en la card). */
  readonly source: string;
};

export type VisiblePartner = Partner & { readonly url: string };

const FAIR_WORK = "Fair Work Ombudsman";
const ATO = "Australian Taxation Office";

export const PARTNERS = [
  // --- Just arrived --------------------------------------------------------
  {
    id: "bank_account",
    section: "just_arrived",
    title: "Open an Australian bank account",
    description:
      "Most employers pay into a local account. You can usually open one online before you arrive and pick up your card at a branch.",
    url: "https://www.commbank.com.au/",
    affiliate: true,
    source: "CommBank",
  },
  {
    id: "sim_card",
    section: "just_arrived",
    title: "Get a local SIM",
    description:
      "Prepaid plans with no contract. Check coverage in regional areas before you head out to farm work.",
    url: "https://www.amaysim.com.au/",
    affiliate: true,
    source: "amaysim",
  },
  {
    id: "travel_insurance",
    section: "just_arrived",
    title: "Travel and health insurance",
    description:
      "Medicare doesn't cover most working holiday makers. Insurance helps with hospital bills and accidents outside work.",
    url: "https://safetywing.com/",
    affiliate: true,
    source: "SafetyWing",
  },
  // --- Working -------------------------------------------------------------
  {
    id: "fair_work_visa_holders",
    section: "working",
    title: "Visa holders have the same workplace rights",
    description:
      "Working holiday makers get the same minimum pay and conditions as any other employee doing the same job.",
    url: "https://www.fairwork.gov.au/find-help-for/visa-holders-migrants",
    affiliate: false,
    source: FAIR_WORK,
  },
  {
    id: "fair_work_pay_calculator",
    section: "working",
    title: "Check your minimum pay rate",
    description:
      "The Pay and Conditions Tool calculates the minimum rate for your job, including casual loading, weekends and overtime.",
    url: "https://calculate.fairwork.gov.au/",
    affiliate: false,
    source: FAIR_WORK,
  },
  {
    id: "fair_work_piece_rates",
    section: "working",
    title: "Piece rates in horticulture",
    description:
      "Piece rates must let an average competent worker earn at least 15% above the minimum hourly rate, and you must be paid at least the hourly rate for the hours you work.",
    url: "https://horticulture.fairwork.gov.au/pay-and-piece-rates",
    affiliate: false,
    source: FAIR_WORK,
  },
  {
    id: "fair_work_payslips",
    section: "working",
    title: "Payslips are required, even when paid in cash",
    description:
      "Employers must give you a payslip within one working day of pay day.",
    url: "https://www.fairwork.gov.au/workplace-problems/common-workplace-problems/im-not-getting-pay-slips",
    affiliate: false,
    source: FAIR_WORK,
  },
  {
    id: "fair_work_trials",
    section: "working",
    title: "When a trial has to be paid",
    description:
      "An unpaid trial is only allowed for as long as it takes to show the skills for the job, under direct supervision. Anything more must be paid.",
    url: "https://www.fairwork.gov.au/starting-employment/before-starting-employment",
    affiliate: false,
    source: FAIR_WORK,
  },
  {
    id: "specified_work_88_days",
    section: "working",
    title: "What counts as specified work (88 days)",
    description:
      "Which jobs, postcodes and days count towards a second or third Working Holiday visa. Specified work must be paid. Rules are changing from 1 March 2027, so check this page for the current number of days.",
    url: "https://immi.homeaffairs.gov.au/visas/getting-a-visa/visa-listing/work-holiday-417/specified-work",
    affiliate: false,
    source: "Department of Home Affairs",
  },
  {
    id: "rsa_course",
    section: "working",
    title: "RSA course",
    description:
      "Responsible Service of Alcohol is required to serve drinks in bars, pubs and restaurants. Each state has its own certificate.",
    url: "https://www.tafensw.edu.au/",
    affiliate: true,
    source: "TAFE NSW",
  },
  {
    id: "white_card",
    section: "working",
    title: "White Card for construction",
    description:
      "General construction induction training, required before you work on any construction site in Australia.",
    url: "https://www.tafensw.edu.au/",
    affiliate: true,
    source: "TAFE NSW",
  },
  {
    id: "first_aid",
    section: "working",
    title: "First Aid certificate",
    description:
      "Asked for in many hostel, tourism and childcare jobs. Usually a one-day course.",
    url: "https://www.redcross.org.au/",
    affiliate: true,
    source: "Australian Red Cross",
  },
  {
    id: "fair_work_help",
    section: "working",
    title: "Get help with unpaid wages",
    description:
      "Free help with underpayments, unpaid wages and missing entitlements. You can also call 13 13 94.",
    url: "https://www.fairwork.gov.au/workplace-problems/fixing-a-workplace-problem/get-our-help-with-a-workplace-problem",
    affiliate: false,
    source: FAIR_WORK,
  },
  {
    id: "fair_work_anonymous_tip",
    section: "working",
    title: "Tip off Fair Work anonymously",
    description:
      "Report a business without giving your name. This doesn't recover your own pay, but helps Fair Work target workplaces.",
    url: "https://www.fairwork.gov.au/workplace-problems/fixing-a-workplace-problem/get-our-help-with-a-workplace-problem/anonymous-reporting/report-a-problem-without-telling-us-who-you-are-easy-read",
    affiliate: false,
    source: FAIR_WORK,
  },
  // --- Money ---------------------------------------------------------------
  {
    id: "money_transfer",
    section: "money",
    title: "Send money home for less",
    description:
      "Transfer your wages abroad at the real exchange rate with a low, upfront fee.",
    url: "https://wise.com/",
    affiliate: true,
    source: "Wise",
  },
  {
    id: "ato_working_holiday_makers",
    section: "money",
    title: "Tax, TFN and super for working holiday makers",
    description:
      "Get a free tax file number so you aren't taxed at the top rate, check your super is being paid, and lodge your tax return.",
    url: "https://www.ato.gov.au/individuals-and-families/coming-to-australia-or-going-overseas/coming-to-australia/working-holiday-makers",
    affiliate: false,
    source: ATO,
  },
  {
    id: "tax_return_service",
    section: "money",
    title: "Tax return done for you",
    description:
      "A paid service that lodges your Australian tax return. You can also lodge it yourself for free with the ATO.",
    url: "https://www.taxback.com/",
    affiliate: true,
    source: "Taxback.com",
  },
  // --- Leaving Australia ---------------------------------------------------
  {
    id: "ato_dasp",
    section: "leaving",
    title: "Claim your super when you leave",
    description:
      "Apply for a Departing Australia Superannuation Payment (DASP) once your visa has ended and you have left Australia.",
    url: "https://www.ato.gov.au/individuals-and-families/super-for-individuals-and-families/super/withdrawing-and-using-your-super/departing-australia-superannuation-payment-dasp",
    affiliate: false,
    source: ATO,
  },
  {
    id: "super_refund_service",
    section: "leaving",
    title: "Super refund done for you",
    description:
      "A paid service that tracks down and claims your super. Applying yourself with the ATO is free.",
    url: "https://www.taxback.com/",
    affiliate: true,
    source: "Taxback.com",
  },
] as const satisfies readonly Partner[];

export type PartnerId = (typeof PARTNERS)[number]["id"];

const isVisible = (p: Partner): p is VisiblePartner => p.url !== null;

export function visiblePartners(section: PartnerSection): VisiblePartner[] {
  return (PARTNERS as readonly Partner[]).filter(
    (p): p is VisiblePartner => p.section === section && isVisible(p),
  );
}

export function partnerById(id: PartnerId): Partner {
  const partner = (PARTNERS as readonly Partner[]).find((p) => p.id === id);
  if (!partner) throw new Error(`Unknown partner ${id}`);
  return partner;
}

// --- Links contextuales en la ficha ------------------------------------------

/** Máximo de links en el único bloque de la ficha. */
export const CONTEXTUAL_PARTNERS_MAX = 2;

const HOSPITALITY_DRINKS = /\b(bar|pub|brewery|winery|nightclub|lounge|tavern)\b/i;
const CONSTRUCTION = /\bconstruction\b/i;
const AGRICULTURE = /\b(farm|orchard|vineyard|packing|agricultur\w*)\b/i;

/**
 * Elige los links útiles para la ficha según la categoría del negocio y lo
 * que reportan sus reseñas publicadas (rol, 88 días). Solo partners visibles.
 */
export function contextualPartners({
  category,
  roles,
  counts88,
}: {
  category: string | null;
  roles: readonly string[];
  counts88: readonly string[];
}): VisiblePartner[] {
  const cat = category ?? "";
  const ids: PartnerId[] = [];
  if (HOSPITALITY_DRINKS.test(cat) || roles.includes("bartender")) {
    ids.push("rsa_course");
  }
  if (CONSTRUCTION.test(cat) || roles.includes("construction")) {
    ids.push("white_card");
  }
  if (AGRICULTURE.test(cat) || counts88.includes("yes")) {
    ids.push("specified_work_88_days");
  }
  return ids
    .map(partnerById)
    .filter(isVisible)
    .slice(0, CONTEXTUAL_PARTNERS_MAX);
}
