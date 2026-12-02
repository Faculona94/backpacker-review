"use client";

import type { ComponentProps } from "react";
import { useFormStatus } from "react-dom";

import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";

/** Botón submit de un `<form action={serverAction}>`: spinner mientras envía. */
export function SubmitButton({
  children,
  disabled,
  ...props
}: Omit<ComponentProps<typeof Button>, "type" | "asChild">) {
  const { pending } = useFormStatus();
  return (
    <Button
      type="submit"
      disabled={pending || disabled}
      aria-busy={pending || undefined}
      {...props}
    >
      {pending && <Spinner decorative className="size-4" />}
      {children}
    </Button>
  );
}
