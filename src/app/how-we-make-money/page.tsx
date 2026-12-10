import type { Metadata } from "next";

import { MarkdownPage } from "@/components/legal/markdown-page";

export const metadata: Metadata = {
  title: "How we make money · BackpackerReview",
  description:
    "BackpackerReview is free for workers. Affiliate links are marked, and paying never changes, hides or reorders reviews.",
};

export default function HowWeMakeMoneyPage() {
  return <MarkdownPage file="how-we-make-money" />;
}
