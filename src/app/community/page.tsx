import { InfoCard, PageShell } from "@/components/page-shell";
import { pageMetadata } from "@/lib/metadata";
import { PublicEvents, PublicNews } from "@/components/public-feed";

export const metadata = pageMetadata({
  title: "커뮤니티 | 엘센트로 한인교회",
  description: "소그룹, 교제, 교회 소식.",
  ogDescription: "Small groups, fellowship and church news.",
});

export default function CommunityPage() {
  return (
    <PageShell page="community">
      <div className="grid gap-6 md:grid-cols-2">
        <InfoCard title="community.groups.title" body="community.groups.body" />
        <InfoCard title="community.fellowship.title" body="community.fellowship.body" />
        <InfoCard title="community.news.title" body="community.news.body" />
        <InfoCard title="community.outreach.title" body="community.outreach.body" />
      </div>
      <PublicEvents />
      <PublicNews />
    </PageShell>
  );
}
