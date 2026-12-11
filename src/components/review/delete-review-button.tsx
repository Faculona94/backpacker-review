"use client";

import { deleteReview } from "@/app/my-reviews/actions";
import { ConfirmDeleteButton } from "@/components/ui/confirm-delete-button";

export function DeleteReviewButton({ reviewId }: { reviewId: string }) {
  return (
    <ConfirmDeleteButton
      action={deleteReview.bind(null, reviewId)}
      question="Delete this review? This can't be undone."
    />
  );
}
