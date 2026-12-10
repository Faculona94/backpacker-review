import { readFile } from "node:fs/promises";
import path from "node:path";

import Link from "next/link";
import Markdown, { type Components } from "react-markdown";

/** Texto legal versionado en docs/legal/*.md (se lee al prerender). */
type LegalFile = "terms" | "privacy" | "how-we-make-money";

async function loadLegal(file: LegalFile): Promise<string> {
  "use cache";
  return readFile(path.join(process.cwd(), "docs", "legal", `${file}.md`), "utf8");
}

export async function MarkdownPage({ file }: { file: LegalFile }) {
  const source = await loadLegal(file);
  return (
    <article className="mx-auto flex w-full max-w-2xl flex-col gap-4">
      <Markdown skipHtml components={components}>
        {source}
      </Markdown>
    </article>
  );
}

const components: Components = {
  h1: ({ children }) => (
    <h1 className="text-2xl leading-[30px] font-bold">{children}</h1>
  ),
  h2: ({ children }) => (
    <h2 className="mt-2 text-lg leading-6 font-bold">{children}</h2>
  ),
  p: ({ children }) => <p className="text-base leading-6">{children}</p>,
  ul: ({ children }) => (
    <ul className="flex list-disc flex-col gap-1 pl-5 text-base leading-6">
      {children}
    </ul>
  ),
  em: ({ children }) => (
    <em className="text-sm text-muted-foreground not-italic">{children}</em>
  ),
  a: ({ href, children }) =>
    href?.startsWith("/") ? (
      <Link href={href} className="font-semibold text-brand-strong">
        {children}
      </Link>
    ) : (
      <a
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        className="font-semibold text-brand-strong"
      >
        {children}
      </a>
    ),
};
