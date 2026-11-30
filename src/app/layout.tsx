import type { Metadata } from "next";
import { Toaster } from "@/components/ui/sonner";
import { withBasePath } from "@/lib/base-path";
import { AuthProvider } from "@/lib/auth";
import { ContentProvider } from "@/lib/content";
import { LangProvider } from "@/lib/i18n";
import { ogImage } from "@/lib/metadata";
import { publishedAtBuild } from "@/lib/published";
// Self-hosted copies of the fonts the original loads from Google Fonts. Google
// serves Noto Sans KR / Noto Serif KR as variable fonts (one file per unicode
// slice covers every weight), so the variable packages render identically.
// Imported here rather than from globals.css: inlining ~250 unicode-range
// @font-face rules into one stylesheet overflows webpack's CSS parser.
import "@fontsource-variable/noto-sans-kr";
import "@fontsource-variable/noto-serif-kr";
import "./globals.css";

// Defaults for every page (the 404 page uses them as-is); pages override them.
export const metadata: Metadata = {
  title: "엘센트로 한인교회 | El Centro Korean Church",
  description: "캘리포니아 엘센트로에 위치한 한인교회입니다. 주일예배 오전 9시.",
  icons: {
    icon: [
      { url: withBasePath("/favicon.ico"), sizes: "48x48" },
      { url: withBasePath("/icon.svg"), type: "image/svg+xml" },
    ],
    apple: withBasePath("/apple-touch-icon.png"),
  },
  openGraph: { type: "website", images: [ogImage] },
  twitter: { card: "summary_large_image", images: [ogImage] },
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const published = await publishedAtBuild();
  return (
    <html lang="ko">
      <body>
        <LangProvider>
          <ContentProvider initial={published}>
            <AuthProvider>{children}</AuthProvider>
          </ContentProvider>
          <Toaster />
        </LangProvider>
      </body>
    </html>
  );
}
