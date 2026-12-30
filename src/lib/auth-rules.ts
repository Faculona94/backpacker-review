// Reglas puras del login (sin imports de server, testeables).

import { DISPOSABLE_EMAIL_DOMAINS } from "@/lib/constants";

const DISPOSABLE = new Set<string>(DISPOSABLE_EMAIL_DOMAINS);

/** Email de una bandeja descartable (dominio de la lista o subdominio de uno). */
export function isDisposableEmail(email: string | null | undefined): boolean {
  if (!email) return false;
  const at = email.lastIndexOf("@");
  if (at < 0) return false;
  const labels = email
    .slice(at + 1)
    .trim()
    .toLowerCase()
    .replace(/\.$/, "")
    .split(".");
  for (let i = 0; i < labels.length - 1; i++) {
    if (DISPOSABLE.has(labels.slice(i).join("."))) return true;
  }
  return false;
}
