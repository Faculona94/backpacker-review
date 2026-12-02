/**
 * name-locality-<últimos 8 chars del id>. Con fsq_place_id es estable entre
 * imports; para negocios de usuarios se pasa un UUID aleatorio.
 */
export function makeSlug(
  name: string,
  locality: string | null,
  id: string,
): string {
  const base = `${name} ${locality ?? ""}`
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/['’`]/g, "")
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60)
    .replace(/-+$/g, "");
  const suffix = id
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "")
    .slice(-8);
  return base ? `${base}-${suffix}` : suffix;
}
