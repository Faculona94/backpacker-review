import { connection } from "next/server";

/**
 * Error de prueba para verificar Sentry en production. Sin
 * `Authorization: Bearer $CRON_SECRET` responde 404 como cualquier ruta inexistente.
 */
export async function GET(request: Request) {
  await connection(); // siempre en runtime: no prerenderizar el 404
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return new Response("Not found", { status: 404 });
  }
  throw new Error("Sentry test error (api/sentry-test)");
}
