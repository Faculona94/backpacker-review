/**
 * Import de Foursquare OS Places (Apache 2.0) → public.businesses.
 *
 *   npm run import:fsq
 *
 * Env:
 *   DATABASE_URL  (requerida) Postgres de Supabase. En GitHub Actions usar el
 *                 "Session pooler" (IPv4); el host directo es solo IPv6.
 *   HF_TOKEN      (requerida para leer de Hugging Face) el dataset es gated:
 *                 la cuenta del token tiene que haber aceptado sus términos.
 *   FSQ_RELEASE   (opcional) p. ej. "dt=2026-11-17". Default: la última.
 *   FSQ_PARQUET   (opcional) glob local de parquet en lugar de Hugging Face
 *                 (para pruebas con una muestra). Desactiva el prune.
 *
 * Qué hace: lee los POIs de Australia abiertos (sin date_closed) de las
 * categorías útiles, hace upsert por fsq_place_id (solo reescribe las filas
 * que cambiaron; slug y status nunca se tocan) y, en un import completo,
 * borra los negocios fsq que ya no vienen en la release y no tienen reseñas.
 * Usa una tabla temporal: con Supabase, conectar por el pooler en modo
 * session (puerto 5432), no transaction (6543).
 * Al final imprime filas y tamaño de la tabla.
 */
import { DuckDBInstance } from "@duckdb/node-api";
import { Client } from "pg";

const HF_DATASET = "foursquare/fsq-os-places";
const BATCH_SIZE = 2000;
const SIZE_LIMIT_MB = 250;

/**
 * Categorías que importamos (prefijos de `fsq_category_labels`, se compara
 * por segmento completo). Si la tabla supera ~250 MB, recortar acá las de
 * menor valor antes que regiones (SPEC).
 */
const CATEGORY_PREFIXES = [
  // Hospitality
  "Dining and Drinking",
  // Alojamiento
  "Travel and Transportation > Lodging",
  "Travel and Transportation > RV Park",
  "Landmarks and Outdoors > Campground",
  // Agro
  "Landmarks and Outdoors > Farm",
  "Landmarks and Outdoors > Orchard",
  "Business and Professional Services > Agriculture and Forestry Service",
  // Retail (el de mayor empleo de backpackers)
  "Retail > Food and Beverage Retail",
  "Retail > Department Store",
  // Turismo
  "Arts and Entertainment > Amusement Park",
  "Arts and Entertainment > Aquarium",
  "Arts and Entertainment > Zoo",
  "Arts and Entertainment > Water Park",
  "Travel and Transportation > Tourist Information and Service",
] as const;

type PlaceRow = {
  fsq_place_id: string;
  name: string;
  address: string | null;
  locality: string | null;
  region: string | null;
  postcode: string | null;
  category: string | null;
  lng: number;
  lat: number;
};

function env(name: string): string | undefined {
  const v = process.env[name]?.trim();
  return v ? v : undefined;
}

function sqlString(value: string): string {
  return `'${value.replaceAll("'", "''")}'`;
}

/** name-locality-<8 chars del id>: estable entre imports y sin choques. */
export function makeSlug(
  name: string,
  locality: string | null,
  fsqId: string,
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
  const suffix = fsqId
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "")
    .slice(-8);
  return base ? `${base}-${suffix}` : suffix;
}

const STATE_NAMES: Record<string, string> = {
  nsw: "NSW",
  "new south wales": "NSW",
  vic: "VIC",
  victoria: "VIC",
  qld: "QLD",
  queensland: "QLD",
  sa: "SA",
  "south australia": "SA",
  wa: "WA",
  "western australia": "WA",
  tas: "TAS",
  tasmania: "TAS",
  nt: "NT",
  "northern territory": "NT",
  act: "ACT",
  "australian capital territory": "ACT",
};

/** Estado australiano (NSW, VIC, …) desde `region` o, si no, el postcode. */
export function normalizeState(
  region: string | null,
  postcode: string | null,
): string | null {
  const key = (region ?? "")
    .toLowerCase()
    .replace(/[^a-z ]+/g, " ")
    .replace(/\baustralia\b$/, "")
    .trim()
    .replace(/\s+/g, " ");
  if (STATE_NAMES[key]) return STATE_NAMES[key];

  const pc = Number((postcode ?? "").trim().match(/^\d{4}$/)?.[0] ?? NaN);
  if (Number.isNaN(pc)) return null;
  if (
    (pc >= 200 && pc <= 299) ||
    (pc >= 2600 && pc <= 2618) ||
    (pc >= 2900 && pc <= 2920)
  )
    return "ACT";
  if (pc >= 800 && pc <= 999) return "NT";
  if (pc >= 1000 && pc <= 2999) return "NSW";
  if (pc >= 3000 && pc <= 3999) return "VIC";
  if (pc >= 4000 && pc <= 4999) return "QLD";
  if (pc >= 5000 && pc <= 5999) return "SA";
  if (pc >= 6000 && pc <= 6999) return "WA";
  if (pc >= 7000 && pc <= 7999) return "TAS";
  return null;
}

async function latestRelease(token: string | undefined): Promise<string> {
  const res = await fetch(
    `https://huggingface.co/api/datasets/${HF_DATASET}/tree/main/release`,
    { headers: token ? { Authorization: `Bearer ${token}` } : {} },
  );
  if (!res.ok) throw new Error(`Hugging Face API ${res.status}`);
  const entries = (await res.json()) as { path: string; type: string }[];
  const releases = entries
    .filter((e) => e.type === "directory")
    .map((e) => e.path.replace(/^release\//, ""))
    .filter((p) => /^dt=\d{4}-\d{2}-\d{2}$/.test(p))
    .sort();
  const last = releases.at(-1);
  if (!last) throw new Error("No FSQ release found on Hugging Face");
  return last;
}

async function readPlaces(): Promise<{ rows: PlaceRow[]; source: string }> {
  const db = await DuckDBInstance.create(":memory:");
  const duck = await db.connect();

  const local = env("FSQ_PARQUET");
  let source: string;
  if (local) {
    source = local;
  } else {
    const token = env("HF_TOKEN");
    if (!token)
      throw new Error("HF_TOKEN is required to read from Hugging Face");
    const release = env("FSQ_RELEASE") ?? (await latestRelease(token));
    await duck.run(
      `CREATE SECRET hf (TYPE huggingface, TOKEN ${sqlString(token)})`,
    );
    source = `hf://datasets/${HF_DATASET}/release/${release}/places/parquet/*.parquet`;
  }
  console.log(`Reading ${source}`);

  const labelMatch = CATEGORY_PREFIXES.map((p) => {
    const s = sqlString(p);
    return `l = ${s} OR starts_with(l, ${sqlString(`${p} > `)})`;
  }).join(" OR ");

  const started = Date.now();
  const reader = await duck.runAndReadAll(`
    WITH au AS (
      SELECT
        fsq_place_id, name, address, locality, region, postcode, latitude, longitude,
        list_filter(fsq_category_labels, lambda l: ${labelMatch}) AS labels
      FROM read_parquet(${sqlString(source)})
      WHERE country = 'AU'
        AND date_closed IS NULL
        AND latitude BETWEEN -44.5 AND -9.0
        AND longitude BETWEEN 112.0 AND 154.5
        AND fsq_place_id IS NOT NULL
        AND nullif(trim(name), '') IS NOT NULL
        AND NOT list_has_any(
          coalesce(unresolved_flags, []::VARCHAR[]),
          ['closed', 'delete', 'doesnt_exist', 'duplicate', 'privatevenue']
        )
    )
    SELECT
      fsq_place_id,
      left(trim(name), 200) AS name,
      nullif(trim(address), '') AS address,
      nullif(trim(locality), '') AS locality,
      nullif(trim(region), '') AS region,
      nullif(trim(postcode), '') AS postcode,
      string_split(labels[1], ' > ')[-1] AS category,
      longitude AS lng,
      latitude AS lat
    FROM au
    WHERE len(labels) > 0
  `);
  const rows = reader.getRowObjectsJS() as unknown as PlaceRow[];
  console.log(
    `Read ${rows.length} places in ${((Date.now() - started) / 1000).toFixed(0)}s`,
  );
  duck.closeSync();
  return { rows, source };
}

async function upsert(pg: Client, rows: PlaceRow[], runAt: Date) {
  for (let i = 0; i < rows.length; i += BATCH_SIZE) {
    const batch = rows.slice(i, i + BATCH_SIZE);
    await pg.query(
      `
      insert into public.businesses
        (fsq_place_id, slug, name, address, locality, region, category,
         location, source, status, refreshed_at)
      select
        t.fsq_place_id, t.slug, t.name, t.address, t.locality, t.region, t.category,
        extensions.st_setsrid(extensions.st_makepoint(t.lng, t.lat), 4326)::extensions.geography,
        'fsq', 'published', $10
      from unnest(
        $1::text[], $2::text[], $3::text[], $4::text[], $5::text[], $6::text[],
        $7::text[], $8::float8[], $9::float8[]
      ) as t(fsq_place_id, slug, name, address, locality, region, category, lng, lat)
      on conflict (fsq_place_id) do update set
        name = excluded.name,
        address = excluded.address,
        locality = excluded.locality,
        region = excluded.region,
        category = excluded.category,
        location = excluded.location,
        refreshed_at = excluded.refreshed_at
      -- Solo reescribe filas que cambiaron: evita duplicar la tabla cada mes.
      where (businesses.name, businesses.address, businesses.locality,
             businesses.region, businesses.category, businesses.location::text)
        is distinct from
            (excluded.name, excluded.address, excluded.locality,
             excluded.region, excluded.category, excluded.location::text)
      `,
      [
        batch.map((r) => r.fsq_place_id),
        batch.map((r) => makeSlug(r.name, r.locality, r.fsq_place_id)),
        batch.map((r) => r.name),
        batch.map((r) => r.address),
        batch.map((r) => r.locality),
        batch.map((r) => normalizeState(r.region, r.postcode)),
        batch.map((r) => r.category),
        batch.map((r) => r.lng),
        batch.map((r) => r.lat),
        runAt,
      ],
    );
    await pg.query(
      "insert into fsq_seen select unnest($1::text[]) on conflict do nothing",
      [batch.map((r) => r.fsq_place_id)],
    );
    process.stdout.write(
      `\rUpserted ${Math.min(i + BATCH_SIZE, rows.length)}/${rows.length}`,
    );
  }
  process.stdout.write("\n");
}

/** Negocios fsq que ya no vienen (cerrados/borrados) y no tienen reseñas. */
async function prune(pg: Client): Promise<number> {
  const res = await pg.query(`
    delete from public.businesses b
    where b.source = 'fsq'
      and b.fsq_place_id is not null
      and not exists (select 1 from fsq_seen s where s.fsq_place_id = b.fsq_place_id)
      and not exists (select 1 from public.reviews r where r.business_id = b.id)
  `);
  return res.rowCount ?? 0;
}

async function main() {
  const databaseUrl = env("DATABASE_URL");
  if (!databaseUrl) throw new Error("DATABASE_URL is required");

  const { rows } = await readPlaces();
  if (rows.length === 0) throw new Error("No places matched; aborting");

  const pg = new Client({ connectionString: databaseUrl });
  await pg.connect();
  try {
    const runAt = new Date();
    await pg.query(
      "create temp table fsq_seen (fsq_place_id text primary key)",
    );
    await upsert(pg, rows, runAt);

    if (env("FSQ_PARQUET")) {
      console.log("Local sample: prune skipped");
    } else {
      console.log(`Pruned ${await prune(pg)} closed/removed places`);
    }

    // Recupera las versiones viejas de las filas actualizadas antes de medir.
    await pg.query("vacuum (analyze) public.businesses");

    const { rows: stats } = await pg.query<{
      total: string;
      fsq: string;
      bytes: string;
    }>(`
      select
        count(*)::text as total,
        count(*) filter (where source = 'fsq')::text as fsq,
        pg_total_relation_size('public.businesses')::text as bytes
      from public.businesses
    `);
    const { rows: byRegion } = await pg.query<{ region: string; n: string }>(`
      select coalesce(region, '?') as region, count(*)::text as n
      from public.businesses where source = 'fsq'
      group by 1 order by count(*) desc
    `);
    const mb = Number(stats[0].bytes) / 1024 / 1024;
    console.log(
      `businesses: ${stats[0].total} rows (${stats[0].fsq} fsq) · ${mb.toFixed(1)} MB (table + indexes)`,
    );
    console.log(byRegion.map((r) => `${r.region}: ${r.n}`).join(" · "));
    if (mb > SIZE_LIMIT_MB) {
      console.warn(
        `WARNING: businesses is over ${SIZE_LIMIT_MB} MB. Trim low-value CATEGORY_PREFIXES in scripts/import-fsq.ts.`,
      );
    }
  } finally {
    await pg.end();
  }
}

main().catch((err: unknown) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
