"use client";

import { Check, Share2 } from "lucide-react";
import { useState } from "react";

import { Button } from "@/components/ui/button";

/** Compartir nativo si existe; si no, copia el link al portapapeles. */
export function ShareLinkButton({
  title,
  text,
  label,
  path,
}: {
  title: string;
  text: string;
  label: string;
  /** Ruta a compartir; por defecto, la página actual. */
  path?: string;
}) {
  const [copied, setCopied] = useState(false);

  async function share() {
    const url = path
      ? new URL(path, window.location.origin).toString()
      : window.location.href;
    if (typeof navigator.share === "function") {
      try {
        await navigator.share({ title, text, url });
      } catch {
        // El usuario canceló: no hacer nada.
      }
      return;
    }
    try {
      await navigator.clipboard.writeText(`${text} ${url}`);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      window.prompt("Copy this link", url);
    }
  }

  return (
    <Button type="button" variant="outline" size="lg" onClick={share}>
      {copied ? (
        <Check strokeWidth={1.75} className="size-5" aria-hidden="true" />
      ) : (
        <Share2 strokeWidth={1.75} className="size-5" aria-hidden="true" />
      )}
      <span aria-live="polite">{copied ? "Link copied" : label}</span>
    </Button>
  );
}
