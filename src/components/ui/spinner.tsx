import { LoaderCircle } from "lucide-react";

import { cn } from "@/lib/utils";

/**
 * Indicador de carga único de la app. `label` lo anuncia a lectores de
 * pantalla; dentro de un botón que ya dice qué pasa, usar `decorative`.
 */
export function Spinner({
  className,
  label = "Loading",
  decorative = false,
}: {
  className?: string;
  label?: string;
  decorative?: boolean;
}) {
  const icon = (
    <LoaderCircle
      strokeWidth={1.75}
      aria-hidden="true"
      className={cn(
        "size-5 animate-spin motion-reduce:animate-none",
        className,
      )}
    />
  );
  if (decorative) return icon;
  return (
    <span role="status" className="inline-flex items-center">
      {icon}
      <span className="sr-only">{label}</span>
    </span>
  );
}

/** Fallback de `<Suspense>` y `loading.tsx`: spinner centrado. */
export function PageSpinner() {
  return (
    <div className="flex justify-center py-12 text-muted-foreground">
      <Spinner className="size-6" />
    </div>
  );
}
