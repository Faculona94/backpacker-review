import {
  PILOT_REGIONS,
  REGION_FACTS_MIN_REPORTS,
  REGION_MONTHLY_GOAL,
  type PilotRegion,
} from "@/lib/constants";

/** Conteos del mes que devuelve la RPC `region_facts`. */
export type RegionFacts = {
  reports: number;
  payslip: number;
  cash_no_receipt: number;
  counts_88: number;
};

export type RegionFactTile = {
  value: string;
  label: string;
  tone: "neutral" | "good" | "bad";
};

const EARTH_RADIUS_KM = 6371;

function distanceKm(aLat: number, aLng: number, bLat: number, bLng: number) {
  const rad = (d: number) => (d * Math.PI) / 180;
  const dLat = rad(bLat - aLat);
  const dLng = rad(bLng - aLng);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(rad(aLat)) * Math.cos(rad(bLat)) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.sqrt(h));
}

/**
 * Región de la home: la elegida (cookie) si es válida; si no, la piloto más
 * cercana a la ubicación aproximada (IP); si no hay ubicación, la primera.
 */
export function pickRegion({
  chosen,
  lat,
  lng,
}: {
  chosen?: string | null;
  lat?: number | null;
  lng?: number | null;
}): PilotRegion {
  const byChoice = PILOT_REGIONS.find((r) => r.value === chosen);
  if (byChoice) return byChoice;
  if (lat == null || lng == null || !Number.isFinite(lat) || !Number.isFinite(lng)) {
    return PILOT_REGIONS[0];
  }
  let nearest: PilotRegion = PILOT_REGIONS[0];
  let best = Infinity;
  for (const r of PILOT_REGIONS) {
    const d = distanceKm(lat, lng, r.lat, r.lng);
    if (d < best) {
      best = d;
      nearest = r;
    }
  }
  return nearest;
}

/**
 * Las 3 tarjetas de hechos del mes, en conteos (nunca porcentajes). Con pocas
 * reseñas (n chico) no se muestran: solo la meta.
 */
export function regionFactTiles(f: RegionFacts): RegionFactTile[] | null {
  if (f.reports < REGION_FACTS_MIN_REPORTS) return null;
  return [
    {
      value: `${f.payslip} of ${f.reports}`,
      label: "got a payslip",
      tone: "neutral",
    },
    {
      value: String(f.cash_no_receipt),
      label: "paid cash, no receipt",
      tone: "bad",
    },
    {
      value: String(f.counts_88),
      label: f.counts_88 === 1 ? "counts for 88 days" : "count for 88 days",
      tone: "good",
    },
  ];
}

/** Barra de meta: "7 of 20 reports". El porcentaje se corta en 100. */
export function regionGoal(reports: number, goal: number = REGION_MONTHLY_GOAL) {
  const safe = Math.max(0, reports);
  return {
    label: `${safe} of ${goal} ${goal === 1 ? "report" : "reports"}`,
    percent: Math.min(100, Math.round((safe / goal) * 100)),
  };
}
