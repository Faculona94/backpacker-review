"use client";

import { useState } from "react";

import { deleteReview } from "@/app/my-reviews/actions";
import { Button } from "@/components/ui/button";
import { SubmitButton } from "@/components/ui/submit-button";

/** "Delete" con confirmación en línea (sin diálogo). */
export function DeleteReviewButton({ reviewId }: { reviewId: string }) {
  const [confirming, setConfirming] = useState(false);

  if (!confirming) {
    return (
      <Button
        type="button"
        variant="ghost"
        size="sm"
        className="h-11 self-start px-0 text-muted-foreground hover:bg-transparent hover:text-foreground"
        onClick={() => setConfirming(true)}
      >
        Delete
      </Button>
    );
  }

  return (
    <form
      action={deleteReview.bind(null, reviewId)}
      className="flex flex-col gap-2 rounded-2xl bg-secondary p-3"
    >
      <p className="text-sm font-semibold" role="alert">
        Delete this review? This can&apos;t be undone.
      </p>
      <div className="grid grid-cols-2 gap-2">
        <Button
          type="button"
          variant="outline"
          onClick={() => setConfirming(false)}
        >
          Cancel
        </Button>
        <SubmitButton variant="destructive">Delete</SubmitButton>
      </div>
    </form>
  );
}
