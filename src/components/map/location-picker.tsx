"use client";

import { Crosshair } from "lucide-react";

import { Button } from "@/components/ui/button";

/**
 * Overlay para fijar una ubicación con el centro del mapa (mira + panel).
 * Lo usan "Add a business" (/map) y "Post a listing" (/services).
 */
export function LocationPicker({
  title,
  hint,
  zoomHint,
  closeEnough,
  onConfirm,
  onCancel,
}: {
  title: string;
  /** Texto cuando el zoom alcanza. */
  hint: string;
  /** Texto cuando hay que acercarse más. */
  zoomHint: string;
  closeEnough: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  return (
    <>
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 text-primary"
      >
        <Crosshair strokeWidth={2} className="size-10 drop-shadow" />
      </div>
      <div className="absolute inset-x-0 bottom-0 flex flex-col gap-3 rounded-t-2xl bg-card p-4 pb-5 shadow-[0_-4px_16px_rgba(31,27,22,0.08)]">
        <div className="flex flex-col gap-1">
          <h2 className="text-lg leading-6 font-bold">{title}</h2>
          <p className="text-sm text-muted-foreground">
            {closeEnough ? hint : zoomHint}
          </p>
        </div>
        <Button
          size="lg"
          className="h-12 w-full"
          disabled={!closeEnough}
          onClick={onConfirm}
        >
          Use this location
        </Button>
        <Button variant="ghost" className="self-center" onClick={onCancel}>
          Cancel
        </Button>
      </div>
    </>
  );
}
