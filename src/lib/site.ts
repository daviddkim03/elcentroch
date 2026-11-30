import { withBasePath } from "@/lib/base-path";

// Links that are not wording. Words and pictures are in content-defaults.ts.
export const youtube = {
  // Linked by channel ID because, unlike the handle, it can never change.
  url: "https://www.youtube.com/channel/UCy0nbGBgwEP9xO5MVqaxNpg",
  // Every channel has an uploads playlist: its ID with UC swapped for UU. Newest video first.
  latest: "https://www.youtube-nocookie.com/embed/videoseries?list=UUy0nbGBgwEP9xO5MVqaxNpg",
};

export const nav = [
  { to: "/visit", key: "nav.visit" },
  { to: "/about", key: "nav.about" },
  { to: "/worship", key: "nav.worship" },
  { to: "/ministry", key: "nav.ministry" },
  { to: "/next-generation", key: "nav.next-generation" },
  { to: "/community", key: "nav.community" },
] as const;

export type HeroSlide = {
  id: string;
  image_url: string;
  title_ko: string | null;
  title_en: string | null;
  subtitle_ko: string | null;
  subtitle_en: string | null;
  sort_order?: number;
};

export const defaultSlides: HeroSlide[] = [
  {
    id: "d1",
    image_url: withBasePath("/images/hero-1.jpg"),
    title_ko: "하나님의 사랑이 머무는 교회",
    title_en: "A Church Where God's Love Dwells",
    subtitle_ko: "엘센트로 한인교회에 오신 것을 환영합니다",
    subtitle_en: "Welcome to El Centro Korean Church",
  },
  {
    id: "d2",
    image_url: withBasePath("/images/hero-2.jpg"),
    title_ko: "예배로 하나 되는 공동체",
    title_en: "One Community in Worship",
    subtitle_ko: "주일예배 · 매주 일요일 오전 9시",
    subtitle_en: "Sunday Service · Every Sunday 9:00 AM",
  },
  {
    id: "d3",
    image_url: withBasePath("/images/hero-3.jpg"),
    title_ko: "말씀 위에 세워지는 삶",
    title_en: "Lives Built on the Word",
    subtitle_ko: "함께 말씀을 나누고 기도합니다",
    subtitle_en: "We share the Word and pray together",
  },
];
