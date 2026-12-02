import type { Metadata } from "next";

import { MarkdownPage } from "@/components/legal/markdown-page";

export const metadata: Metadata = {
  title: "Terms of use · BackpackerReview",
};

export default function TermsPage() {
  return <MarkdownPage file="terms" />;
}
