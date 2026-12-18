import Link from "next/link";

const legalLinks = [
  { href: "/report", label: "Report a review" },
  { href: "/terms", label: "Terms" },
  { href: "/privacy", label: "Privacy" },
  { href: "/pay", label: "Check my pay" },
  { href: "/legit", label: "Is it legit?" },
  { href: "/resources", label: "Resources" },
  { href: "/how-we-make-money", label: "How we make money" },
] as const;

export function SiteFooter() {
  return (
    <footer className="border-t border-border bg-card">
      <div className="mx-auto flex w-full max-w-3xl flex-col gap-3 px-4 py-6 lg:max-w-6xl">
        <nav aria-label="Footer">
          <ul className="flex flex-wrap gap-x-4 gap-y-2 text-sm font-semibold">
            {legalLinks.map((link) => (
              <li key={link.href}>
                <Link
                  href={link.href}
                  className="text-brand-strong underline-offset-4 hover:underline"
                >
                  {link.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <p className="text-xs font-medium text-muted-foreground">
          Places data © Foursquare (Apache 2.0) · © OpenStreetMap contributors /
          OpenFreeMap
        </p>
      </div>
    </footer>
  );
}
