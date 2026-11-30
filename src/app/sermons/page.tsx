import { PageShell } from "@/components/page-shell";
import { SermonArchive } from "@/components/public-feed";
import { E } from "@/lib/content";
import { pageMetadata } from "@/lib/metadata";
import { youtube } from "@/lib/site";

export const metadata = pageMetadata({
  title: "설교 | 엘센트로 한인교회",
  description: "엘센트로 한인교회 설교 영상.",
  ogDescription: "Sermons from El Centro Korean Church.",
});

export default function SermonsPage() {
  return (
    <PageShell page="sermons">
      <iframe
        title="YouTube"
        src={youtube.latest}
        className="aspect-video w-full border-0 bg-ink"
        loading="lazy"
        allow="encrypted-media; picture-in-picture; fullscreen"
        referrerPolicy="strict-origin-when-cross-origin"
      />
      <a href={youtube.url} target="_blank" rel="noreferrer" className="mt-6 inline-block border-b-2 border-gold pb-1 font-medium">
        <E k="sermons.youtube" /> <E k="church.youtube" />
      </a>
      <SermonArchive />
    </PageShell>
  );
}
