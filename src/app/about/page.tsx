import { InfoCard, PageShell } from "@/components/page-shell";
import { E } from "@/lib/content";
import { pageMetadata } from "@/lib/metadata";

export const metadata = pageMetadata({
  title: "교회소개 | 엘센트로 한인교회",
  description: "엘센트로 한인교회의 비전과 담임목사 소개.",
  ogDescription: "About El Centro Korean Church - vision and pastor.",
});

export default function AboutPage() {
  return (
    <PageShell page="about">
      <div className="grid gap-12 md:grid-cols-[1fr_2fr]">
        <div>
          <p className="eyebrow">
            <E k="about.pastor.eyebrow" />
          </p>
          <h2 className="mt-3 text-3xl font-bold">
            <E k="church.pastor" />
          </h2>
        </div>
        <p className="leading-loose text-muted-foreground">
          <E k="about.welcome" />
        </p>
      </div>
      <div className="mt-16 grid gap-6 md:grid-cols-3">
        <InfoCard title="about.worshipping.title" body="about.worshipping.body" />
        <InfoCard title="about.discipling.title" body="about.discipling.body" />
        <InfoCard title="about.serving.title" body="about.serving.body" />
      </div>
    </PageShell>
  );
}
