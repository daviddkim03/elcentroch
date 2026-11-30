import { InfoCard, PageShell } from "@/components/page-shell";
import { pageMetadata } from "@/lib/metadata";

export const metadata = pageMetadata({
  title: "다음세대 | 엘센트로 한인교회",
  description: "어린이와 청소년을 위한 다음세대 사역.",
  ogDescription: "Children and youth ministry.",
});

export default function NextGenerationPage() {
  return (
    <PageShell page="next-generation">
      <div className="grid gap-6 md:grid-cols-2">
        <InfoCard title="next-generation.school.title" body="next-generation.school.body" />
        <InfoCard title="next-generation.youth.title" body="next-generation.youth.body" />
      </div>
    </PageShell>
  );
}
