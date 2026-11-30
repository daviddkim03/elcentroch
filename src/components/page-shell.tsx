import { E, EditPicture, EImg } from "@/lib/content";
import type { TextKey } from "@/lib/content-defaults";
import { SiteFooter } from "./site-footer";
import { SiteHeader } from "./site-header";

export function PageShell({
  page,
  children,
}: {
  page: "visit" | "about" | "worship" | "ministry" | "next-generation" | "community" | "sermons";
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-screen">
      <SiteHeader transparent />
      <section className="relative flex h-[50vh] min-h-[360px] items-end overflow-hidden">
        <EImg k={`${page}.banner`} className="absolute inset-0 h-full w-full object-cover" />
        <div className="hero-overlay absolute inset-0" />
        <div className="relative mx-auto w-full max-w-7xl px-6 pb-14 text-ink-foreground">
          <p className="eyebrow">
            <E k={`${page}.eyebrow`} />
          </p>
          <h1 className="mt-3 animate-fadeup text-4xl font-bold md:text-5xl">
            <E k={`${page}.title`} />
          </h1>
        </div>
        <EditPicture k={`${page}.banner`} className="top-24 right-4" />
      </section>
      <main className="mx-auto max-w-5xl px-6 py-20">{children}</main>
      <SiteFooter />
    </div>
  );
}

/** A card with a heading and a paragraph. */
export function InfoCard({ title, body }: { title: TextKey; body: TextKey }) {
  return (
    <div className="border-t-2 border-gold bg-card p-8 shadow-sm">
      <h3 className="text-xl font-bold">
        <E k={title} />
      </h3>
      <p className="mt-3 leading-relaxed text-muted-foreground">
        <E k={body} />
      </p>
    </div>
  );
}
