"use client";

import { Search } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";

import { trackSearch } from "@/lib/analytics";
import { searchMeta } from "@/lib/format";
import { createClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";

type Result = {
  slug: string;
  name: string;
  locality: string | null;
  region: string | null;
  category: string | null;
};

type Status = "idle" | "loading" | "done" | "error";

const MIN_CHARS = 2;
const DEBOUNCE_MS = 200;

/**
 * `target`: a dónde lleva elegir un resultado. "business" abre la ficha;
 * "review" va directo al formulario (flujo "Write a review" desde la home/nav);
 * "legit" cruza el checklist de `/legit` con las reseñas del negocio.
 */
const HREF: Record<"business" | "review" | "legit", (slug: string) => string> = {
  business: (slug) => `/b/${slug}`,
  review: (slug) => `/b/${slug}/review`,
  legit: (slug) => `/legit?b=${encodeURIComponent(slug)}`,
};

export function BusinessSearch({
  target = "business",
  autoFocus = false,
}: {
  target?: keyof typeof HREF;
  autoFocus?: boolean;
} = {}) {
  const hrefFor = HREF[target];
  const router = useRouter();
  const listId = useId();
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<Result[]>([]);
  const [status, setStatus] = useState<Status>("idle");
  const [active, setActive] = useState(-1);
  const supabase = useRef<ReturnType<typeof createClient> | null>(null);

  const term = query.trim();
  const ready = term.length >= MIN_CHARS;

  useEffect(() => {
    if (!ready) return;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setStatus("loading");
      supabase.current ??= createClient();
      const { data, error } = await supabase.current
        .rpc("search_businesses", { q: term, max_results: 8 })
        .abortSignal(controller.signal);
      if (controller.signal.aborted) return;
      if (error) {
        setStatus("error");
        return;
      }
      setResults(data);
      trackSearch(term, data.length);
      setActive(-1);
      setStatus("done");
    }, DEBOUNCE_MS);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [term, ready]);

  const open = ready && status !== "idle";
  const shown = ready ? results : [];
  const message =
    status === "error"
      ? "Search isn't working right now. Try again."
      : shown.length
        ? null
        : status === "loading"
          ? "Searching…"
          : `No businesses match “${term}”.`;

  function onKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (!shown.length) return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActive((i) => (i + 1) % shown.length);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((i) => (i <= 0 ? shown.length - 1 : i - 1));
    } else if (e.key === "Enter" && active >= 0) {
      e.preventDefault();
      router.push(hrefFor(shown[active].slug));
    }
  }

  return (
    <div className="flex flex-col gap-2">
      <label className="flex h-[52px] items-center gap-2 rounded-full border border-input bg-card px-4 shadow-card focus-within:ring-[3px] focus-within:ring-ring/50">
        <Search
          className="size-5 shrink-0 text-muted-foreground"
          strokeWidth={1.75}
          aria-hidden="true"
        />
        <input
          type="search"
          role="combobox"
          aria-label="Search businesses"
          aria-expanded={open}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={
            active >= 0 ? `${listId}-${active}` : undefined
          }
          autoComplete="off"
          placeholder="Search a farm, café, hostel or town…"
          autoFocus={autoFocus}
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            if (e.target.value.trim().length < MIN_CHARS) setStatus("idle");
          }}
          onKeyDown={onKeyDown}
          className="min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-muted-foreground [&::-webkit-search-cancel-button]:hidden"
        />
      </label>

      <p className="sr-only" role="status">
        {open && status === "done" ? `${shown.length} results` : ""}
      </p>
      {open && (
        <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-card">
          <ul id={listId} role="listbox" aria-label="Businesses">
            {shown.map((r, i) => (
              <li
                key={r.slug}
                id={`${listId}-${i}`}
                role="option"
                aria-selected={i === active}
              >
                <Link
                  href={hrefFor(r.slug)}
                  tabIndex={-1}
                  className={cn(
                    "flex min-h-11 flex-col justify-center border-b border-border px-4 py-2 last:border-b-0 hover:bg-muted",
                    i === active && "bg-muted",
                  )}
                >
                  <span className="text-base font-semibold">{r.name}</span>
                  <span className="text-xs font-medium text-muted-foreground">
                    {searchMeta(r)}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
          {message && (
            <p className="px-4 py-3 text-sm text-muted-foreground">{message}</p>
          )}
        </div>
      )}
    </div>
  );
}
