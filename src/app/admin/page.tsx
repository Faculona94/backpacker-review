import type { Metadata } from "next";

export const metadata: Metadata = { title: "Admin · BackpackerReview" };

export default function AdminPage() {
  return (
    <section className="flex flex-col gap-2">
      <h1 className="text-2xl leading-[30px] font-bold">Admin</h1>
      <p className="text-base text-muted-foreground">
        Moderation queues arrive in phase 6.
      </p>
    </section>
  );
}
