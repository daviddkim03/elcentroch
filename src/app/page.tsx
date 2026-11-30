import { ArrowRight, BookOpen, Clock, Heart, MapPin, Phone, Sprout, Users } from "lucide-react";
import Link from "next/link";
import { SiYoutube } from "react-icons/si";
import { PublicEvents } from "@/components/public-feed";
import { MapLink, PhoneLink } from "@/components/church-links";
import { HeroSlider } from "@/components/hero-slider";
import { MapFrame } from "@/components/map-frame";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { E, EditPicture, EImg } from "@/lib/content";
import { pageMetadata } from "@/lib/metadata";
import { youtube } from "@/lib/site";

export const metadata = pageMetadata({
  title: "엘센트로 한인교회 | El Centro Korean Church",
  description: "캘리포니아 엘센트로 한인교회. 주일예배 일요일 오전 9시, 담임 김요셉 목사.",
  ogDescription: "Korean-American church in El Centro, CA. Sunday service 9:00 AM.",
});

const quickLinks = [
  { to: "/about", icon: Heart, key: "home.link.about" },
  { to: "/worship", icon: BookOpen, key: "home.link.worship" },
  { to: "/ministry", icon: Users, key: "home.link.ministry" },
  { to: "/next-generation", icon: Sprout, key: "home.link.next-generation" },
] as const;

export default function Home() {
  return (
    <div>
      <SiteHeader transparent />
      <HeroSlider />

      <section className="relative z-10 mx-auto -mt-16 grid max-w-7xl grid-cols-2 bg-card shadow-xl md:grid-cols-4">
        {quickLinks.map((q) => (
          <Link
            key={q.to}
            href={q.to}
            className="group border-r border-b p-8 transition-colors last:border-r-0 hover:bg-primary hover:text-primary-foreground md:border-b-0"
          >
            <q.icon className="h-7 w-7 text-gold" />
            <p className="mt-4 font-serif text-lg font-bold">
              <E k={`${q.key}.title`} />
            </p>
            <p className="mt-1 text-sm opacity-70">
              <E k={`${q.key}.body`} />
            </p>
          </Link>
        ))}
      </section>

      <section className="mx-auto grid max-w-7xl items-center gap-14 px-6 py-28 md:grid-cols-2">
        <div>
          <p className="eyebrow">
            <E k="home.welcome.eyebrow" />
          </p>
          <h2 className="mt-4 text-3xl leading-snug font-bold whitespace-pre-line md:text-4xl">
            <E k="home.welcome.title" />
          </h2>
          <p className="mt-6 leading-loose text-muted-foreground">
            <E k="home.welcome.body" />
          </p>
          <p className="mt-8 font-serif text-lg">
            <E k="home.welcome.pastor-label" />{" "}
            <span className="font-bold">
              <E k="church.pastor" />
            </span>
          </p>
          <Link
            href="/about"
            className="mt-8 inline-flex items-center gap-2 border-b-2 border-gold pb-1 font-medium"
          >
            <E k="home.welcome.more" /> <ArrowRight className="h-4 w-4" />
          </Link>
          <Link
            href="/visit"
            className="mt-8 ml-8 inline-flex items-center gap-2 border-b-2 border-gold pb-1 font-medium"
          >
            <E k="home.welcome.visit" /> <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
        <div className="relative">
          <EImg
            k="home.welcome.image"
            loading="lazy"
            width={1920}
            height={1088}
            className="aspect-[4/5] w-full object-cover shadow-2xl"
          />
          <EditPicture k="home.welcome.image" className="top-4 right-4" />
          <div className="absolute -bottom-8 -left-8 hidden bg-gold p-8 text-accent-foreground md:block">
            <p className="font-serif text-4xl font-bold">
              <E k="home.badge.time" />
            </p>
            <p className="text-sm">
              <E k="home.badge.label" />
            </p>
          </div>
        </div>
      </section>

      <section className="bg-ink py-24 text-center text-ink-foreground">
        <div className="mx-auto max-w-3xl px-6">
          <p className="font-serif text-2xl leading-relaxed md:text-3xl">
            <E k="home.verse.text" />
          </p>
          <p className="mt-6 text-sm tracking-widest text-gold">
            <E k="home.verse.reference" />
          </p>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-6 py-28">
        <div className="text-center">
          <p className="eyebrow">
            <E k="home.join.eyebrow" />
          </p>
          <h2 className="mt-4 text-3xl font-bold md:text-4xl">
            <E k="home.join.title" />
          </h2>
        </div>
        <div className="mt-14 grid gap-6 md:grid-cols-3">
          <div className="border-t-2 border-gold bg-card p-10 shadow-sm">
            <Clock className="h-8 w-8 text-gold" />
            <h3 className="mt-5 text-xl font-bold">
              <E k="home.join.service.title" />
            </h3>
            <p className="mt-2 text-muted-foreground">
              <E k="home.join.service.body" />
            </p>
          </div>
          <MapLink
            className="border-t-2 border-gold bg-card p-10 shadow-sm transition-shadow hover:shadow-lg"
          >
            <MapPin className="h-8 w-8 text-gold" />
            <h3 className="mt-5 text-xl font-bold">
              <E k="home.join.location.title" />
            </h3>
            <p className="mt-2 text-muted-foreground">
              <E k="church.address" />
            </p>
          </MapLink>
          <PhoneLink
            className="border-t-2 border-gold bg-card p-10 shadow-sm transition-shadow hover:shadow-lg"
          >
            <Phone className="h-8 w-8 text-gold" />
            <h3 className="mt-5 text-xl font-bold">
              <E k="home.join.contact.title" />
            </h3>
            <p className="mt-2 text-muted-foreground">
              <E k="church.phone" />
            </p>
          </PhoneLink>
        </div>
        <div className="mt-10 overflow-hidden shadow-sm">
          <MapFrame className="h-96 w-full border-0" />
        </div>
      </section>

      <section className="border-t bg-card">
        <div className="mx-auto max-w-5xl px-6 py-28">
          <div className="text-center">
            <p className="eyebrow">
              <E k="home.sermons.eyebrow" />
            </p>
            <h2 className="mt-4 text-3xl font-bold md:text-4xl">
              <E k="home.sermons.title" />
            </h2>
          </div>
          <iframe
            title="YouTube"
            src={youtube.latest}
            className="mt-14 aspect-video w-full border-0 bg-ink"
            loading="lazy"
            allow="encrypted-media; picture-in-picture; fullscreen"
            referrerPolicy="strict-origin-when-cross-origin"
          />
          <div className="mt-8 flex flex-wrap items-center justify-center gap-x-10 gap-y-4">
            <Link href="/sermons" className="inline-flex items-center gap-2 border-b-2 border-gold pb-1 font-medium">
              <E k="home.sermons.all" /> <ArrowRight className="h-4 w-4" />
            </Link>
            <a href={youtube.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 font-medium hover:text-gold">
              <SiYoutube aria-hidden className="h-6 w-6 text-[#ff0033]" />
              <E k="church.youtube" />
            </a>
          </div>
        </div>
      </section>

      <PublicEvents home />

      <SiteFooter />
    </div>
  );
}
