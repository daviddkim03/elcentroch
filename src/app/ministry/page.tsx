import { InfoCard, PageShell } from "@/components/page-shell";
import { pageMetadata } from "@/lib/metadata";

export const metadata = pageMetadata({
  title: "사역 | 엘센트로 한인교회",
  description: "엘센트로 한인교회의 섬김과 선교 사역.",
  ogDescription: "Ministries of El Centro Korean Church.",
});

export default function MinistryPage() {
  return (
    <PageShell page="ministry">
      <div className="grid gap-6 md:grid-cols-2">
        <InfoCard title="ministry.prayer.title" body="ministry.prayer.body" />
        <InfoCard title="ministry.praise.title" body="ministry.praise.body" />
        <InfoCard title="ministry.missions.title" body="ministry.missions.body" />
        <InfoCard title="ministry.newcomers.title" body="ministry.newcomers.body" />
      </div>
    </PageShell>
  );
}
