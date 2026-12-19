"use client";

import { BookOpen, Command as CommandIcon, HandCoins, Home, Menu, PencilRuler, Settings, Users, X } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { Notice } from "@/components/account-gate";
import { CommandMenu } from "@/components/command-menu";
import { LangToggle } from "@/components/lang-toggle";
import { LoginPanel } from "@/components/login-panel";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useAuth } from "@/lib/auth";
import { useContent } from "@/lib/content";
import { useLang } from "@/lib/i18n";
import { portalOn } from "@/lib/supabase";
import { cn } from "@/lib/utils";

type Page = { to: string; ko: string; en: string; editorOnly?: boolean; superOnly?: boolean; tab?: false };
type Section = { icon: typeof Home; ko: string; en: string; pages: Page[] };

// One menu entry per job; a section with several pages shows them as tabs.
// `tab: false` pages belong to a section but are reached from inside it.
const sections: Section[] = [
  { icon: Home, ko: "홈", en: "Home", pages: [{ to: "/admin", ko: "홈", en: "Home" }, { to: "/admin/visits", ko: "방문 문의", en: "Visitor messages", tab: false }] },
  {
    icon: Users, ko: "교인", en: "People",
    pages: [
      { to: "/admin/members", ko: "교인 명단", en: "Members" },
      { to: "/admin/groups", ko: "소그룹·가정", en: "Groups" },
      { to: "/admin/attendance", ko: "출석", en: "Attendance" },
      { to: "/admin/serving", ko: "섬김", en: "Serving" },
      { to: "/admin/children", ko: "주일학교", en: "Children" },
    ],
  },
  {
    icon: BookOpen, ko: "게시", en: "Posts",
    pages: [
      { to: "/admin/news", ko: "소식·주보", en: "News" },
      { to: "/admin/events", ko: "행사", en: "Events" },
      { to: "/admin/sermons", ko: "설교", en: "Sermons" },
    ],
  },
  { icon: PencilRuler, ko: "사이트 편집", en: "Edit site", pages: [{ to: "/admin/edit", ko: "사이트 편집", en: "Edit site", editorOnly: true }] },
  { icon: HandCoins, ko: "헌금", en: "Giving", pages: [{ to: "/admin/giving", ko: "헌금", en: "Giving" }] },
  {
    icon: Settings, ko: "설정", en: "Settings",
    pages: [
      { to: "/admin/access", ko: "권한", en: "Access", superOnly: true },
      { to: "/admin/log", ko: "접근 기록", en: "Access log", superOnly: true },
    ],
  },
];

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const { t } = useLang();
  const { userId, member, isStaff, isSuper, canEdit, signOut } = useAuth();
  const { text } = useContent();
  const [open, setOpen] = useState(false);
  const [command, setCommand] = useState(false);

  const path = usePathname().replace(/\/+$/, "") || "/";
  const visible = isStaff
    ? sections
        .map((s) => ({ ...s, pages: s.pages.filter((p) => (!p.superOnly || isSuper) && (!p.editorOnly || canEdit)) }))
        .filter((s) => s.pages.length)
    : [];
  const current = visible.find((s) => s.pages.some((p) => p.to === path));
  const tabs = current?.pages.filter((p) => p.tab !== false) ?? [];

  let body: React.ReactNode;
  if (userId === null)
    body = <div className="px-4 py-16"><LoginPanel next="/admin" signUp={false} /></div>;
  else if (isStaff) body = children;
  else if (userId === undefined || (portalOn && member === undefined))
    body = (
      <div aria-busy className="space-y-4">
        <Skeleton className="h-9 w-48" />
        <Skeleton className="h-40" />
      </div>
    );
  else
    body = (
      <Notice title={t("관리자 권한이 없습니다", "Admin access required")} body={t("담임목사님께 문의해 주세요.", "Please ask the pastor.")}>
        {portalOn && (
          <Button asChild>
            <Link href="/my">{t("내 교회로", "Go to my page")}</Link>
          </Button>
        )}
        <Button variant="outline" onClick={signOut}>{t("로그아웃", "Sign out")}</Button>
      </Notice>
    );

  return (
    <div className="min-h-dvh bg-background">
      <header className="sticky top-0 z-40 flex h-14 items-center gap-3 border-b bg-ink px-4 text-ink-foreground print:hidden">
        {isStaff && (
          <button className="flex size-10 items-center justify-center lg:hidden" aria-label={t("메뉴", "Menu")} aria-expanded={open} onClick={() => setOpen(!open)}>
            {open ? <X className="size-5" /> : <Menu className="size-5" />}
          </button>
        )}
        <Link href="/" className="truncate font-serif font-bold">{text("church.name")}</Link>
        <div className="ml-auto flex shrink-0 items-center gap-4 text-sm">
          {isStaff && (
            <button onClick={() => setCommand(true)} className="hidden items-center gap-1 opacity-80 hover:opacity-100 sm:flex">
              <CommandIcon className="size-3.5" />K
            </button>
          )}
          {isStaff && <Link href="/my" className="hidden opacity-80 hover:opacity-100 sm:block">{t("내 교회", "My page")}</Link>}
          <LangToggle light />
          {userId && (
            <button onClick={signOut} className="opacity-80 hover:opacity-100">{t("로그아웃", "Sign out")}</button>
          )}
        </div>
      </header>
      <div className="mx-auto flex max-w-7xl">
        {isStaff && (
          <nav
            aria-label={t("관리자 메뉴", "Admin menu")}
            className={cn(
              "fixed inset-x-0 top-14 bottom-0 z-30 overflow-y-auto border-r bg-background p-3 lg:sticky lg:block lg:h-[calc(100dvh-3.5rem)] lg:w-60 lg:shrink-0 print:hidden",
              !open && "hidden"
            )}
          >
            {visible.map((s) => (
              <Link
                key={s.ko}
                href={s.pages[0].to}
                onClick={() => setOpen(false)}
                aria-current={s === current ? "page" : undefined}
                className={cn(
                  "flex min-h-10 items-center gap-3 rounded-md px-3 text-sm text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground",
                  s === current && "bg-secondary font-medium text-foreground"
                )}
              >
                <s.icon className="size-4" />
                {t(s.ko, s.en)}
              </Link>
            ))}
          </nav>
        )}
        <main className={cn("min-w-0 flex-1 px-5 py-8 lg:px-10", !isStaff && "mx-auto max-w-4xl")}>
          {isStaff && tabs.length > 1 && (
            <nav aria-label={t(current!.ko, current!.en)} className="-mx-5 mb-8 flex overflow-x-auto border-b px-5 lg:mx-0 lg:px-0 print:hidden">
              {tabs.map((p) => (
                <Link
                  key={p.to}
                  href={p.to}
                  aria-current={p.to === path ? "page" : undefined}
                  className={cn(
                    "-mb-px flex min-h-11 shrink-0 items-center border-b-2 border-transparent px-3 text-sm whitespace-nowrap text-muted-foreground transition-colors hover:text-foreground",
                    p.to === path && "border-foreground font-medium text-foreground"
                  )}
                >
                  {t(p.ko, p.en)}
                </Link>
              ))}
            </nav>
          )}
          {body}
        </main>
      </div>
      {isStaff && <CommandMenu open={command} setOpen={setCommand} links={visible.flatMap((s) => s.pages)} />}
    </div>
  );
}
