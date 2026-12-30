import type { Metadata } from "next";

import { MapView } from "@/components/map/map-view";

export const metadata: Metadata = {
  title: "Map · BackpackerReview",
  description:
    "Explore workplaces across Australia and see what backpackers reported about pay and conditions.",
};

export default function MapPage() {
  return (
    <div
      data-full-bleed
      className="h-[calc(100dvh-3.5rem)] min-h-[480px] max-sm:h-[calc(100dvh-7.5rem-env(safe-area-inset-bottom))]">
      <h1 className="sr-only">Map of workplaces</h1>
      <MapView />
    </div>
  );
}
