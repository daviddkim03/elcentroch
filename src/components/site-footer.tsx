"use client";

import { MapPin, Phone } from "lucide-react";
import { useEffect, useState } from "react";
import { E } from "@/lib/content";
import { useLang } from "@/lib/i18n";
import { nav } from "@/lib/site";
import { PhoneLink } from "./church-links";
import { NavLink } from "./nav-link";

// The HTML is pre-rendered at build time, so the year baked into it is the build
// year. Show the visitor's current year once the page is running in the browser.
function CurrentYear() {
  const [year, setYear] = useState<number>();
  useEffect(() => setYear(new Date().getFullYear()), []);
  return <span suppressHydrationWarning>{year ?? new Date().getFullYear()}</span>;
}

export function SiteFooter() {
  const other = useLang().lang === "ko" ? "en" : "ko";
  return (
    <footer className="bg-ink text-ink-foreground">
      <div className="mx-auto grid max-w-7xl gap-10 px-6 py-16 md:grid-cols-3">
        <div>
          <p className="font-serif text-2xl font-bold"><E k="church.name" /></p>
          <p className="mt-2 text-sm opacity-70"><E k="church.name" lang={other} /></p>
        </div>
        <div className="space-y-3 text-sm opacity-90">
          <p className="flex gap-2">
            <MapPin className="h-4 w-4 shrink-0 text-gold" />
            <E k="church.address" />
          </p>
          <p className="flex gap-2">
            <Phone className="h-4 w-4 shrink-0 text-gold" />
            <PhoneLink>
              <E k="church.phone" />
            </PhoneLink>
          </p>
          <p>
            <E k="footer.pastor-label" />: <E k="church.pastor" />
          </p>
        </div>
        <div className="space-y-2 text-sm">
          {nav.map((n) => (
            <NavLink
              key={n.to}
              href={n.to}
              className="block opacity-80 hover:text-gold hover:opacity-100"
            >
              <E k={n.key} />
            </NavLink>
          ))}
        </div>
      </div>
      <div className="border-t border-ink-foreground/10 py-6 text-center text-xs opacity-60">
        © <CurrentYear /> <E k="church.name" lang="en" />. <E k="footer.rights" /> ·{" "}
        <NavLink href="/admin" className="hover:text-gold">
          <E k="footer.admin" />
        </NavLink>
      </div>
    </footer>
  );
}
