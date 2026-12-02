import type { Metadata } from "next";

import { MarkdownPage } from "@/components/legal/markdown-page";

export const metadata: Metadata = {
  title: "Privacy policy · BackpackerReview",
};

export default function PrivacyPage() {
  return <MarkdownPage file="privacy" />;
}
