import type { Metadata } from "next";
import { pageMetadata } from "@/lib/metadata";
import { ToEditor } from "./to-editor";

export const metadata: Metadata = {
  ...pageMetadata({ title: "슬라이드 | 엘센트로 한인교회", description: "슬라이드", ogDescription: "Admin" }),
  robots: { index: false },
};

// Slides moved into the site editor; old links land there.
export default function Page() {
  return <ToEditor />;
}
