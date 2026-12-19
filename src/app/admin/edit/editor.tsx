"use client";

import { ArrowLeft, History, Images, Undo2 } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { Notice } from "@/components/account-gate";
import { Button } from "@/components/ui/button";
import { NativeSelect } from "@/components/ui/native-select";
import { Sheet } from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { useAuth } from "@/lib/auth";
import { withBasePath } from "@/lib/base-path";
import { texts } from "@/lib/content-defaults";
import { EDITOR_FRAME, sameContent, type FromFrame, type Item, type ToFrame } from "@/lib/content-model";
import { useLang, type Lang } from "@/lib/i18n";
import { nav } from "@/lib/site";
import { cn } from "@/lib/utils";
import { EditPanel } from "./edit-panel";
import { HistorySheet } from "./history-sheet";
import { SlideManager } from "./slide-manager";
import { useDraft } from "./use-draft";

const pages = [
  { path: "/", name: ["홈", "Home"] },
  ...nav.map((n) => ({ path: n.to, name: texts[n.key] })),
  { path: "/sermons", name: texts["sermons.title"] },
];

export function Editor() {
  const { t } = useLang();
  const { canEdit } = useAuth();
  if (!canEdit)
    return (
      <Notice
        title={t("권한이 없습니다", "You do not have permission")}
        body={t("사이트 편집은 목사님과 최고 관리자만 할 수 있습니다.", "Only pastors and super admins can edit the site.")}
      >
        <Button asChild>
          <Link href="/admin">{t("관리자 홈으로", "Back to Admin")}</Link>
        </Button>
      </Notice>
    );
  return <Workspace />;
}

/** The public site in a frame, showing the draft, with the tools to change and publish it. */
function Workspace() {
  const { t, lang: uiLang } = useLang();
  const { draft, live, failed, saveState, load, change, flush, publish, reset } = useDraft();
  const frame = useRef<HTMLIFrameElement>(null);
  // Counts the frame's page loads, each of which needs the draft again.
  const [ready, setReady] = useState(0);
  const [path, setPath] = useState("/");
  const [lang, setLang] = useState<Lang>(uiLang);
  const [editing, setEditing] = useState(true);
  const [selected, setSelected] = useState<{ items: Item[]; side: "left" | "right"; n: number } | null>(null);
  const [history, setHistory] = useState(false);
  const [slides, setSlides] = useState(false);
  const [busy, setBusy] = useState(false);
  const [src, setSrc] = useState<string>();

  const send = useCallback((m: ToFrame) => frame.current?.contentWindow?.postMessage(m, window.location.origin), []);

  const close = useCallback(() => {
    setSelected(null);
    flush();
  }, [flush]);

  useEffect(() => {
    let clicks = 0;
    const onMessage = (e: MessageEvent<FromFrame>) => {
      if (e.origin !== window.location.origin || e.source !== frame.current?.contentWindow) return;
      const m = e.data;
      if (m.type === "page:ready") setReady((n) => n + 1);
      if (m.type === "page:path") {
        setPath(m.path);
        setSelected(null);
      }
      if (m.type === "page:lang") setLang(m.lang);
      if (m.type === "page:escape") close();
      if (m.type === "page:select") setSelected({ items: m.items, side: m.x > 0.5 ? "left" : "right", n: ++clicks });
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && close();
    window.addEventListener("message", onMessage);
    window.addEventListener("keydown", onKey);
    // Only now is it safe for the page to load and say it is ready.
    setSrc(withBasePath("/"));
    return () => {
      window.removeEventListener("message", onMessage);
      window.removeEventListener("keydown", onKey);
    };
  }, [close]);

  const key = selected?.items[0].key ?? null;
  useEffect(() => {
    if (ready && draft) send({ type: "editor:state", content: draft, lang, ui: uiLang, editing, selected: key });
  }, [ready, draft, lang, uiLang, editing, key, send]);

  const changed = !!draft && !!live && !sameContent(draft, live);
  const status =
    saveState === "saving" ? (
      t("저장 중...", "Saving...")
    ) : saveState === "failed" ? (
      <button className="min-h-8 font-medium text-destructive underline" onClick={flush}>
        {t("저장하지 못했습니다. 다시 시도", "Not saved. Try again")}
      </button>
    ) : changed ? (
      t("저장됨 · 아직 게시 전", "Saved · not published yet")
    ) : (
      t("지금 홈페이지와 같습니다", "Same as the live site")
    );

  const onPublish = async () => {
    setBusy(true);
    setSelected(null);
    if (await publish()) toast.success(t("게시했습니다. 이제 방문자에게 보입니다.", "Published. Visitors can see it now."));
    else toast.error(t("게시하지 못했습니다. 다시 시도해 주세요.", "Could not publish. Please try again."));
    setBusy(false);
  };

  const onReset = async (version?: number) => {
    const question = version
      ? t("게시하지 않은 변경은 사라집니다. 불러올까요?", "Unpublished changes will be lost. Restore this version?")
      : t("게시하지 않은 변경을 모두 버릴까요?", "Throw away all unpublished changes?");
    if (changed && !window.confirm(question)) return;
    setBusy(true);
    setSelected(null);
    if (!(await reset(version))) toast.error(t("문제가 생겼습니다. 다시 시도해 주세요.", "Something went wrong. Please try again."));
    else if (version) {
      setHistory(false);
      toast.success(t("불러왔습니다. 확인한 뒤 게시를 눌러 주세요.", "Restored. Check it, then press Publish."));
    } else toast.success(t("변경을 버렸습니다.", "Changes thrown away."));
    setBusy(false);
  };

  const segment = <V,>(label: string, value: V, set: (v: V) => void, options: [V, string][]) => (
    <div role="group" aria-label={label} className="flex shrink-0 rounded-md bg-secondary p-0.5">
      {options.map(([v, name]) => (
        <button
          key={name}
          aria-pressed={value === v}
          onClick={() => set(v)}
          className={cn(
            "h-10 rounded-[calc(var(--radius)-2px)] px-3 text-sm whitespace-nowrap text-muted-foreground transition-colors sm:h-8",
            value === v && "bg-card font-medium text-foreground shadow-sm"
          )}
        >
          {name}
        </button>
      ))}
    </div>
  );

  return (
    <div className="fixed inset-0 z-40 flex flex-col bg-background">
      <h1 className="sr-only">{t("사이트 편집", "Edit site")}</h1>
      <div className="flex flex-wrap items-center gap-x-2 gap-y-2 border-b px-3 py-2">
        <Link href="/admin" aria-label={t("관리자 홈으로", "Back to Admin")} className="flex size-10 shrink-0 items-center justify-center rounded-md hover:bg-secondary">
          <ArrowLeft className="size-5" />
        </Link>
        <NativeSelect
          aria-label={t("페이지", "Page")}
          className="h-10 w-auto min-w-0 flex-1 sm:w-48 sm:flex-none"
          value={path}
          onChange={(e) => {
            close();
            setPath(e.target.value);
            send({ type: "editor:go", path: e.target.value });
          }}
        >
          {pages.map((p) => (
            <option key={p.path} value={p.path}>
              {t(p.name[0], p.name[1])}
            </option>
          ))}
        </NativeSelect>
        <Button className="order-none h-10 shrink-0 px-5 sm:order-last" disabled={!changed || busy} onClick={onPublish}>
          {t("게시", "Publish")}
        </Button>
        {/* Wraps to a second row on phones. */}
        <div className="flex w-full items-center gap-2 sm:w-auto sm:flex-1">
          {segment<Lang>(t("보는 언어", "Language shown"), lang, setLang, [["ko", "한국어"], ["en", "EN"]])}
          {segment<boolean>(t("방식", "Mode"), editing, (v) => { setEditing(v); close(); }, [[true, t("편집", "Edit")], [false, t("미리보기", "Preview")]])}
          <p role="status" className="ml-auto hidden truncate text-sm text-muted-foreground lg:block">{status}</p>
          {path === "/" && (
            <Button variant="ghost" className="ml-auto h-10 min-w-10 px-2 lg:ml-0 lg:px-3" aria-label={t("메인 슬라이드", "Home slides")} disabled={busy} onClick={() => { close(); setSlides(true); }}>
              <Images />
              <span className="hidden md:inline">{t("슬라이드", "Slides")}</span>
            </Button>
          )}
          <Button variant="ghost" className={cn("h-10 min-w-10 px-2 lg:ml-0 lg:px-3", path !== "/" && "ml-auto")} aria-label={t("변경 버리기", "Discard changes")} disabled={!changed || busy} onClick={() => onReset()}>
            <Undo2 />
            <span className="hidden md:inline">{t("변경 버리기", "Discard")}</span>
          </Button>
          <Button variant="ghost" className="h-10 min-w-10 px-2 lg:px-3" aria-label={t("게시 기록", "Publish history")} disabled={busy} onClick={() => { close(); setHistory(true); }}>
            <History />
            <span className="hidden md:inline">{t("기록", "History")}</span>
          </Button>
        </div>
      </div>
      <div className="relative flex min-h-0 flex-1 flex-col bg-secondary">
        <iframe
          ref={frame}
          name={EDITOR_FRAME}
          title={t("홈페이지 화면", "Website")}
          src={src}
          className="min-h-0 w-full flex-1 border-0 bg-background"
        />
        {(!draft || !ready) && (
          <div className="absolute inset-0 bg-background">
            {failed ? (
              <Notice title={t("불러오지 못했습니다", "Could not load")} body={t("인터넷 연결을 확인해 주세요.", "Please check your connection.")}>
                <Button onClick={load}>{t("다시 시도", "Try again")}</Button>
              </Notice>
            ) : (
              <div aria-busy className="space-y-4 p-6">
                <Skeleton className="h-12" />
                <Skeleton className="h-[50vh]" />
                <Skeleton className="h-24" />
              </div>
            )}
          </div>
        )}
        {selected && draft && (
          // A sheet under the page on phones; a floating card beside the clicked thing otherwise.
          <EditPanel
            key={selected.items.map((i) => i.key).join() + selected.n}
            items={selected.items}
            draft={draft}
            change={change}
            lang={lang}
            setLang={setLang}
            onClose={close}
            status={status}
            className={cn(
              "max-h-[60%] shrink-0 sm:absolute sm:bottom-4 sm:max-h-[calc(100%-2rem)] sm:w-96",
              selected.side === "left" ? "sm:left-4" : "sm:right-4"
            )}
          />
        )}
      </div>
      <HistorySheet open={history} onOpenChange={setHistory} onRestore={onReset} />
      <Sheet open={slides} onOpenChange={setSlides} title={t("메인 슬라이드", "Home slides")}>
        <SlideManager onChange={() => frame.current?.contentWindow?.location.reload()} />
      </Sheet>
    </div>
  );
}
