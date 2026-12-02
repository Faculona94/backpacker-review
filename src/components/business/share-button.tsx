"use client";

import { Share } from "lucide-react";

import { Button } from "@/components/ui/button";

/** Compartir nativo (móvil); si no está disponible, WhatsApp. */
export function ShareButton({ title, text }: { title: string; text: string }) {
  async function share() {
    const url = window.location.href;
    if (typeof navigator.share === "function") {
      try {
        await navigator.share({ title, text, url });
      } catch {
        // El usuario canceló: no hacer nada.
      }
      return;
    }
    const message = encodeURIComponent(`${text} ${url}`);
    window.open(
      `https://wa.me/?text=${message}`,
      "_blank",
      "noopener,noreferrer",
    );
  }

  return (
    <Button
      type="button"
      variant="outline"
      size="icon"
      aria-label="Share"
      onClick={share}
    >
      <Share strokeWidth={1.75} className="size-5" />
    </Button>
  );
}
