import { PhoneLink } from "@/components/church-links";
import { MapFrame } from "@/components/map-frame";
import { InfoCard, PageShell } from "@/components/page-shell";
import { E } from "@/lib/content";
import { pageMetadata } from "@/lib/metadata";
import { portalOn } from "@/lib/supabase";
import { VisitForm } from "./visit-form";

export const metadata = pageMetadata({
  title: "처음 오신 분 | 엘센트로 한인교회",
  description: "엘센트로 한인교회에 처음 오시는 분을 위한 안내.",
  ogDescription: "Plan your first visit to El Centro Korean Church.",
});

export default function VisitPage() {
  return (
    <PageShell page="visit">
      <div className="grid gap-6 md:grid-cols-3">
        <InfoCard title="visit.when.title" body="visit.when.body" />
        <InfoCard title="visit.where.title" body="church.address" />
        <InfoCard title="visit.after.title" body="visit.after.body" />
      </div>
      <div className="mt-10 overflow-hidden border">
        <MapFrame className="h-80 w-full border-0" />
      </div>
      <div className="mt-16 grid gap-10 md:grid-cols-[1fr_1.5fr]">
        <div>
          <h2 className="text-3xl font-bold">
            <E k="visit.question.title" />
          </h2>
          <p className="mt-4 leading-relaxed text-muted-foreground">
            <E k={portalOn ? "visit.question.body" : "visit.question.call"} />
          </p>
          <PhoneLink className="mt-4 inline-block font-medium underline underline-offset-4">
            <E k="church.phone" />
          </PhoneLink>
        </div>
        {portalOn && <VisitForm />}
      </div>
    </PageShell>
  );
}
