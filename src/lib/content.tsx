"use client";

import { usePathname, useRouter } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { withBasePath } from "./base-path";
import { pictures, texts, type PictureKey, type TextKey } from "./content-defaults";
import { inEditorFrame, textValue, type Base, type Content, type FromFrame, type Item, type ToFrame } from "./content-model";
import { useLang, type Lang } from "./i18n";
import { supabase } from "./supabase";

type Ctx = {
  content: Content;
  /** Shown inside the editor: see the site as visitors do, whoever is signed in. */
  inEditor: boolean;
  /** Inside the editor with editing on: things can be clicked to change them. */
  editing: boolean;
  selected: string | null;
  /** The language of the editor's own hints on the page. */
  ui: Lang;
};

const outside = { inEditor: false, editing: false, selected: null, ui: "ko" as Lang };
const ContentContext = createContext<Ctx>({ content: {}, ...outside });

const CACHE = "site-content";
const PUBLISHED = "site-published";

/** Tells this tab that what is live has changed. */
export const refreshContent = () => window.dispatchEvent(new Event(PUBLISHED));

/**
 * The words and pictures to show. Pages are pre-rendered with what was published at build time;
 * the browser then loads the latest, remembering it so a return visit shows it at once.
 * Inside the editor the draft comes from the editor instead.
 */
export function ContentProvider({ initial, children }: { initial: Content; children: React.ReactNode }) {
  const [state, setState] = useState<Ctx>({ content: initial, ...outside });

  useEffect(() => {
    if (inEditorFrame()) return;
    try {
      const saved = localStorage.getItem(CACHE);
      if (saved) setState((s) => ({ ...s, content: JSON.parse(saved) }));
    } catch {}
    const load = () =>
      supabase?.rpc("site_content").then(({ data, error }) => {
        if (error || !data) return;
        setState((s) => ({ ...s, content: data as Content }));
        try {
          localStorage.setItem(CACHE, JSON.stringify(data));
        } catch {}
      });
    load();
    window.addEventListener(PUBLISHED, load);
    return () => window.removeEventListener(PUBLISHED, load);
  }, []);

  return (
    <ContentContext.Provider value={state}>
      <EditorBridge state={state} setState={setState} />
      {children}
    </ContentContext.Provider>
  );
}

const post = (message: FromFrame) => window.parent.postMessage(message, window.location.origin);

/** The page's side of the editor: takes the draft, reports clicks, and keeps clicks from leaving. */
function EditorBridge({ state, setState }: { state: Ctx; setState: React.Dispatch<React.SetStateAction<Ctx>> }) {
  const { lang, setLang } = useLang();
  const router = useRouter();
  const pathname = usePathname();
  const parentLang = useRef<Lang | null>(null);
  const clicked = useRef<Element | null>(null);
  const hint = useCallback((ko: string, en: string) => (state.ui === "ko" ? ko : en), [state.ui]);
  const live = useRef({ editing: false, hint, setLang, router });
  live.current = { editing: state.editing, hint, setLang, router };

  useEffect(() => {
    if (!inEditorFrame()) return;

    const onMessage = (e: MessageEvent<ToFrame>) => {
      if (e.origin !== window.location.origin || e.source !== window.parent) return;
      const m = e.data;
      if (m.type === "editor:state") {
        parentLang.current = m.lang;
        live.current.setLang(m.lang);
        setState({ content: m.content, inEditor: true, editing: m.editing, selected: m.selected, ui: m.ui });
      }
      if (m.type === "editor:go") live.current.router.push(m.path);
    };

    const select = (el: Element) => {
      clicked.current = el;
      const box = el.getBoundingClientRect();
      post({ type: "page:select", items: JSON.parse(el.getAttribute("data-edit")!), x: (box.left + box.width / 2) / window.innerWidth });
    };

    const onClick = (e: MouseEvent) => {
      const target = e.target as Element;
      const stop = () => {
        e.preventDefault();
        e.stopPropagation();
      };
      const link = target.closest("a");
      if (live.current.editing) {
        const el = target.closest("[data-edit]");
        if (el) {
          stop();
          select(el);
        } else if (link || target.closest("form")) stop();
        return;
      }
      if (link) {
        // Preview: browse the public pages, but not into the member or admin areas.
        const url = new URL(link.href);
        const inside = url.origin === window.location.origin;
        if (inside && /\/(admin|my|login)(\/|$)/.test(url.pathname)) {
          stop();
          toast(live.current.hint("미리보기에서는 열 수 없습니다.", "This does not open in the preview."));
        } else if (!inside && /^https?:/.test(url.protocol)) link.target = "_blank";
      }
    };

    // Nothing is really sent from the editor, in either mode.
    const onSubmit = (e: Event) => {
      e.preventDefault();
      e.stopPropagation();
      if (!live.current.editing) toast(live.current.hint("미리보기에서는 보내지 않습니다.", "Nothing is sent from the preview."));
    };

    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") post({ type: "page:escape" });
      const el = e.target as Element;
      if (live.current.editing && (e.key === "Enter" || e.key === " ") && el.matches?.("[data-edit]")) {
        e.preventDefault();
        e.stopPropagation();
        select(el);
      }
    };

    window.addEventListener("message", onMessage);
    window.addEventListener("click", onClick, true);
    window.addEventListener("submit", onSubmit, true);
    window.addEventListener("keydown", onKey, true);
    post({ type: "page:ready" });
    return () => {
      window.removeEventListener("message", onMessage);
      window.removeEventListener("click", onClick, true);
      window.removeEventListener("submit", onSubmit, true);
      window.removeEventListener("keydown", onKey, true);
    };
  }, [setState]);

  useEffect(() => {
    if (state.inEditor) post({ type: "page:path", path: pathname.replace(/\/+$/, "") || "/" });
  }, [pathname, state.inEditor]);

  // The page's own 한국어 / EN switch, used in the preview.
  useEffect(() => {
    if (!state.inEditor || !parentLang.current || parentLang.current === lang) return;
    parentLang.current = lang;
    post({ type: "page:lang", lang });
  }, [lang, state.inEditor]);

  // Keep what is being changed in view when the editor's panel takes up part of the screen.
  useEffect(() => {
    if (!state.selected) return;
    const id = setTimeout(() => {
      const el = clicked.current;
      if (!el?.isConnected) return;
      const box = el.getBoundingClientRect();
      if (box.top < 80 || box.bottom > window.innerHeight) el.scrollIntoView({ block: "center", behavior: "smooth" });
    }, 100);
    return () => clearTimeout(id);
  }, [state.selected]);

  return null;
}

export function useContent() {
  const ctx = useContext(ContentContext);
  const { lang } = useLang();
  const { content } = ctx;
  /** A text as a plain string, in the current language unless one is given. */
  const text = useCallback((key: TextKey, which?: Lang) => textValue(content[key], texts[key], which ?? lang), [content, lang]);
  return { ...ctx, text };
}

/** The editor's own words on the page, in the language of the person editing. */
export function useHint() {
  const { ui } = useContext(ContentContext);
  return useCallback((ko: string, en: string) => (ui === "ko" ? ko : en), [ui]);
}

/** Marks an element as editable; empty outside edit mode. */
function useEditAttrs(items: Item[]) {
  const { editing, selected, content } = useContext(ContentContext);
  const t = useHint();
  if (!editing) return {};
  const { key, image } = items[0];
  return {
    "data-edit": JSON.stringify(items),
    "data-edit-key": key,
    "data-selected": selected === key || undefined,
    "data-stale": items.some((i) => content[i.key]?.stale) || undefined,
    tabIndex: 0,
    title: image === undefined ? t("눌러서 글 바꾸기", "Click to change the text") : t("눌러서 사진 바꾸기", "Click to change the picture"),
  };
}

type TextProps = {
  /** Show this language instead of the current one. */
  lang?: Lang;
  /** More texts to change in the same panel, such as a message that only shows later. */
  also?: [key: TextKey, note: [ko: string, en: string]][];
} & ({ k: TextKey; base?: undefined } | { k: `slide.${string}`; base: Base });

/** One piece of the site's wording. */
export function E({ k, base: given, lang: forced, also }: TextProps) {
  const { content, editing } = useContext(ContentContext);
  const { lang } = useLang();
  const hint = useHint();
  const base: Base = given ?? texts[k as TextKey];
  const value = textValue(content[k], base, forced ?? lang);
  const attrs = useEditAttrs([{ key: k, base }, ...(also ?? []).map(([key, note]) => ({ key, base: texts[key], note }))]);
  const lines = value.includes("\n") ? "whitespace-pre-line" : undefined;
  if (!editing) return lines ? <span className={lines}>{value}</span> : <>{value}</>;
  return (
    <span {...attrs} className={lines}>
      {value || <span className="opacity-50">{hint("+ 글 넣기", "+ Add text")}</span>}
    </span>
  );
}

type PictureProps = { k: string; base?: string };

function usePicture({ k, base }: PictureProps) {
  const { content } = useContext(ContentContext);
  const path = pictures[k as PictureKey];
  const builtIn = base ?? (path ? withBasePath(path as `/${string}`) : "");
  return { src: content[k]?.url ?? builtIn, builtIn };
}

/** One of the site's pictures, as an <img> with whatever size and crop the place gives it. */
export function EImg({ k, base, alt = "", ...props }: PictureProps & Omit<React.ComponentProps<"img">, "src">) {
  const { src, builtIn } = usePicture({ k, base });
  const attrs = useEditAttrs([{ key: k, image: builtIn }]);
  // eslint-disable-next-line @next/next/no-img-element
  return <img {...props} {...attrs} src={src} alt={alt} />;
}

/** The "change picture" button, for pictures that have other things lying on top of them. */
export function EditPicture({ k, base, className }: PictureProps & { className: string }) {
  const { editing } = useContext(ContentContext);
  const t = useHint();
  const { builtIn } = usePicture({ k, base });
  const attrs = useEditAttrs([{ key: k, image: builtIn }]);
  if (!editing) return null;
  return (
    <button type="button" {...attrs} className={`edit-picture ${className}`}>
      {t("사진 바꾸기", "Change picture")}
    </button>
  );
}

/** The header's logo: the drawn mark, or the picture the church uploaded in its place. */
export function ELogo({ className, children }: { className: string; children: React.ReactNode }) {
  const { src } = usePicture({ k: "header.logo" });
  const attrs = useEditAttrs([{ key: "header.logo", image: "" }]);
  return (
    <span {...attrs} className="flex shrink-0">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {src ? <img src={src} alt="" className={`${className} object-contain`} /> : children}
    </span>
  );
}
