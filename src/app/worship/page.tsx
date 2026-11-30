import Link from "next/link";
import { InfoCard, PageShell } from "@/components/page-shell";
import { E } from "@/lib/content";
import { pageMetadata } from "@/lib/metadata";

export const metadata = pageMetadata({
  title: "예배와 말씀 | 엘센트로 한인교회",
  description: "주일예배 매주 일요일 오전 9시. 예배 시간 안내.",
  ogDescription: "Sunday service every Sunday at 9:00 AM.",
});

export default function WorshipPage() {
  return (
    <PageShell page="worship">
      <h2 className="text-3xl font-bold">
        <E k="worship.times.title" />
      </h2>
      <div className="mt-8 divide-y border-y">
        <div className="flex items-center justify-between py-6">
          <span className="font-serif text-xl font-bold">
            <E k="worship.times.service" />
          </span>
          <span className="text-lg text-muted-foreground">
            <E k="worship.times.when" />
          </span>
        </div>
      </div>
      <div className="mt-16 grid gap-6 md:grid-cols-2">
        <InfoCard title="worship.sermons.title" body="worship.sermons.body" />
        <InfoCard title="worship.first.title" body="worship.first.body" />
      </div>
      <div className="mt-12 flex flex-wrap gap-8">
        <Link href="/sermons" className="border-b-2 border-gold pb-1 font-medium">
          <E k="worship.link.sermons" />
        </Link>
        <Link href="/visit" className="border-b-2 border-gold pb-1 font-medium">
          <E k="worship.link.visit" />
        </Link>
      </div>
    </PageShell>
  );
}
