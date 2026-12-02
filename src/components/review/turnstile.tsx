"use client";

import Script from "next/script";
import { useEffect, useRef, useState } from "react";

type TurnstileApi = {
  render: (
    el: HTMLElement,
    options: {
      sitekey: string;
      callback?: (token: string) => void;
      "expired-callback"?: () => void;
      "error-callback"?: () => void;
    },
  ) => string;
  reset: (widgetId: string) => void;
  remove: (widgetId: string) => void;
};

declare global {
  interface Window {
    turnstile?: TurnstileApi;
  }
}

const SITE_KEY = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;

/**
 * Widget de Cloudflare Turnstile. Agrega al form el input hidden
 * `cf-turnstile-response`, que el server verifica.
 * Cambiar `resetSignal` pide un token nuevo (cada token sirve una sola vez).
 */
export function Turnstile({
  resetSignal,
  onVerifiedChange,
}: {
  resetSignal: number;
  onVerifiedChange: (verified: boolean) => void;
}) {
  const container = useRef<HTMLDivElement>(null);
  const widgetId = useRef<string | null>(null);
  const onChange = useRef(onVerifiedChange);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    onChange.current = onVerifiedChange;
  }, [onVerifiedChange]);

  useEffect(() => {
    const api = window.turnstile;
    if (!ready || !api || !SITE_KEY || !container.current) return;
    const id = api.render(container.current, {
      sitekey: SITE_KEY,
      callback: () => onChange.current(true),
      "expired-callback": () => onChange.current(false),
      "error-callback": () => onChange.current(false),
    });
    widgetId.current = id;
    return () => {
      api.remove(id);
      widgetId.current = null;
    };
  }, [ready]);

  useEffect(() => {
    if (resetSignal === 0 || !widgetId.current) return;
    onChange.current(false);
    window.turnstile?.reset(widgetId.current);
  }, [resetSignal]);

  if (!SITE_KEY) {
    return (
      <p className="text-sm text-muted-foreground">
        Anti-spam check isn&apos;t configured.
      </p>
    );
  }

  return (
    <>
      <Script
        src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit"
        onReady={() => setReady(true)}
      />
      <div ref={container} className="min-h-[65px]" />
    </>
  );
}
