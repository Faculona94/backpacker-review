import { ImageResponse } from "next/og";

import {
  factTiles,
  formatScore,
  overallScore,
  STATS_COLUMNS,
  toStats,
  type FactTile,
} from "@/lib/aggregates";
import { placeMeta } from "@/lib/format";
import { SITE_NAME } from "@/lib/site";
import { createPublicClient } from "@/lib/supabase/public";

export const alt = "Working conditions reported by backpackers";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

// Tokens de docs/design/tokens.json (next/og no lee CSS variables).
const C = {
  surface: "#FAF7F2",
  raised: "#FFFFFF",
  ink: "#1F1B16",
  muted: "#6B6259",
  border: "#E3DBCF",
  brand: "#B4501A",
  good: "#175C43",
  goodSoft: "#E2F0E8",
  bad: "#A8321F",
  badSoft: "#FBE6E1",
};

export default async function Image({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const supabase = createPublicClient();
  const { data: business } = await supabase
    .from("businesses")
    .select("id, name, locality, region, category")
    .eq("slug", slug)
    .maybeSingle();

  const { data: row } = business
    ? await supabase
        .from("business_review_stats")
        .select(STATS_COLUMNS)
        .eq("business_id", business.id)
        .maybeSingle()
    : { data: null };
  const stats = toStats(row);
  const score = overallScore(stats);
  // Hechos (sin el tile de paga, que va al lado del puntaje).
  const facts = factTiles(stats).filter((t) => t.key !== "pay");
  const pay = factTiles(stats).find((t) => t.key === "pay");

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: 64,
          background: C.surface,
          color: C.ink,
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          <div
            style={{
              display: "flex",
              fontSize: 26,
              fontWeight: 600,
              color: C.muted,
              textTransform: "uppercase",
              letterSpacing: 2,
            }}
          >
            {business ? placeMeta(business) : "Australia"}
          </div>
          <div
            style={{
              display: "flex",
              fontSize: 68,
              fontWeight: 800,
              lineHeight: 1.1,
            }}
          >
            {business?.name ?? SITE_NAME}
          </div>
        </div>

        {score !== null ? (
          <div style={{ display: "flex", flexDirection: "column", gap: 28 }}>
            <div style={{ display: "flex", alignItems: "baseline", gap: 20 }}>
              <span style={{ fontSize: 96, fontWeight: 800 }}>
                {formatScore(score)}
              </span>
              <span style={{ fontSize: 32, color: C.muted }}>
                {`/5 from ${stats.reviewCount} ${stats.reviewCount === 1 ? "review" : "reviews"}`}
              </span>
              {pay && pay.value !== "Piece rate" && (
                <span style={{ fontSize: 32, color: C.muted }}>
                  {`· avg. ${pay.value}`}
                </span>
              )}
            </div>
            <div style={{ display: "flex", gap: 16 }}>
              {facts.map((f) => (
                <Fact key={f.key} fact={f} />
              ))}
            </div>
          </div>
        ) : (
          <div style={{ display: "flex", fontSize: 36, color: C.muted }}>
            No reviews yet. Worked here? Share the pay and conditions.
          </div>
        )}

        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            fontSize: 28,
            fontWeight: 800,
          }}
        >
          <span style={{ display: "flex" }}>
            Backpacker<span style={{ color: C.brand }}>Review</span>
          </span>
          <span style={{ fontSize: 22, fontWeight: 500, color: C.muted }}>
            Pay and conditions reported by backpackers
          </span>
        </div>
      </div>
    ),
    size,
  );
}

function Fact({ fact }: { fact: FactTile }) {
  const good = fact.tone === "good";
  const bad = fact.tone === "bad";
  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        gap: 4,
        padding: "18px 24px",
        borderRadius: 24,
        background: good ? C.goodSoft : bad ? C.badSoft : C.raised,
        border: good || bad ? "none" : `2px solid ${C.border}`,
        color: good ? C.good : bad ? C.bad : C.ink,
      }}
    >
      <span
        style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 24 }}
      >
        {/* La fuente por defecto de next/og no trae ✓/✕: íconos en SVG. */}
        {(good || bad) && (
          <svg
            width="22"
            height="22"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="3"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d={good ? "M20 6 9 17l-5-5" : "M18 6 6 18M6 6l12 12"} />
          </svg>
        )}
        {fact.label}
      </span>
      <span style={{ fontSize: 40, fontWeight: 800 }}>{fact.value}</span>
    </div>
  );
}
