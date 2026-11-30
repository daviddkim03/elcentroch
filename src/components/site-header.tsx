"use client";

import { Menu, X } from "lucide-react";
import { useEffect, useState } from "react";
import { useAuth } from "@/lib/auth";
import { E, ELogo, useContent } from "@/lib/content";
import { useLang } from "@/lib/i18n";
import { nav } from "@/lib/site";
import { portalOn } from "@/lib/supabase";
import { cn } from "@/lib/utils";
import { LangToggle } from "./lang-toggle";
import { LogoMark } from "./logo-mark";
import { NavLink } from "./nav-link";

export function SiteHeader({ transparent }: { transparent?: boolean }) {
  const { lang } = useLang();
  const { userId } = useAuth();
  // The editor shows the header as visitors see it.
  const signedIn = !useContent().inEditor && !!userId;
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 40);
    onScroll();
    window.addEventListener("scroll", onScroll);
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const light = !!transparent && !scrolled && !open;

  const account = portalOn && {
    href: signedIn ? "/my" : "/login",
    label: signedIn ? <E k="header.my" /> : <E k="header.login" also={[["header.my", ["로그인한 교인에게 보이는 글", "Shown to signed-in members"]]]} />,
  };

  return (
    <header
      className={cn(
        "fixed inset-x-0 top-0 z-50 transition-colors duration-300",
        light
          ? "text-ink-foreground"
          : "bg-background/95 text-foreground shadow-sm backdrop-blur"
      )}
    >
      <div className="mx-auto flex h-20 max-w-7xl items-center justify-between px-6">
        <NavLink href="/" className="flex items-center gap-2.5 sm:gap-3">
          <ELogo className="size-8 shrink-0 sm:size-9">
            <LogoMark className="size-8 sm:size-9 shrink-0 text-gold" />
          </ELogo>
          <span className="flex flex-col leading-tight">
            <span className="font-serif text-base leading-tight font-bold text-balance sm:text-xl">
              <E k="church.name" />
            </span>
            <span className={cn("hidden text-[10px] tracking-[0.25em] uppercase sm:block", light ? "opacity-80" : "text-muted-foreground")}>
              <E k="church.name" lang={lang === "ko" ? "en" : "ko"} />
            </span>
          </span>
        </NavLink>
        <nav className="hidden items-center gap-7 xl:flex">
          {nav.map((n) => (
            <NavLink
              key={n.to}
              href={n.to}
              className="text-[15px] font-medium transition-colors hover:text-gold"
              activeClassName="text-gold"
            >
              <E k={n.key} />
            </NavLink>
          ))}
          {account && (
            <NavLink href={account.href} className="text-sm transition-colors hover:text-gold">
              {account.label}
            </NavLink>
          )}
          <LangToggle light={light} />
        </nav>
        <div className="flex items-center gap-3 xl:hidden">
          <LangToggle light={light} />
          <button onClick={() => setOpen(!open)} aria-label="Menu">
            {open ? <X /> : <Menu />}
          </button>
        </div>
      </div>
      {open && (
        <nav className="border-t bg-background px-6 py-4 xl:hidden">
          {nav.map((n) => (
            <NavLink
              key={n.to}
              href={n.to}
              onClick={() => setOpen(false)}
              className="block py-3 text-base font-medium"
            >
              <E k={n.key} />
            </NavLink>
          ))}
          {account && (
            <NavLink href={account.href} className="block border-t py-3 text-base font-medium">
              {account.label}
            </NavLink>
          )}
        </nav>
      )}
    </header>
  );
}
