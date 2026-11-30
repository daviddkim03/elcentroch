import type { Metadata } from "next";
import { pageMetadata } from "@/lib/metadata";
import { Editor } from "./editor";

export const metadata: Metadata = {
  ...pageMetadata({ title: "사이트 편집 | 엘센트로 한인교회", description: "사이트 편집", ogDescription: "Admin" }),
  robots: { index: false },
};

export default function Page() {
  return <Editor />;
}
