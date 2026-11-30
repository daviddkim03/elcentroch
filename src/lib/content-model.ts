// The shape of the pastor's changes, and the messages between the editor and the page it shows.
import type { Lang } from "./i18n";

/** One changed text (`ko`/`en`, or `all` when both languages share it) or picture (`url`). */
export type Entry = {
  ko?: string;
  en?: string;
  all?: string;
  url?: string;
  /** The language that has not been updated since the other one changed. */
  stale?: Lang;
};
export type Content = Record<string, Entry>;
/** The built-in text: [Korean, English], or one string shared by both. */
export type Base = string | readonly [ko: string, en: string];

export const textValue = (entry: Entry | undefined, base: Base, lang: Lang) =>
  typeof base === "string" ? (entry?.all ?? base) : (entry?.[lang] ?? base[lang === "ko" ? 0 : 1]);

/**
 * The entry after typing `next` into a text that read `start` when it was opened; undefined
 * means it is back to the built-in text. Comparing with `start` rather than the last keystroke
 * is what lets the pastor update both languages in one go without a leftover "out of date" mark.
 */
export function changeText(start: Entry | undefined, base: Base, next: { ko: string; en: string }): Entry | undefined {
  if (typeof base === "string") return next.ko === base ? undefined : { all: next.ko };
  const entry: Entry = {};
  if (next.ko !== base[0]) entry.ko = next.ko;
  if (next.en !== base[1]) entry.en = next.en;
  if (!("ko" in entry) && !("en" in entry)) return undefined;
  const ko = next.ko !== textValue(start, base, "ko");
  const en = next.en !== textValue(start, base, "en");
  const stale = ko && en ? undefined : ko ? (start?.stale === "ko" ? undefined : "en") : en ? (start?.stale === "en" ? undefined : "ko") : start?.stale;
  if (stale) entry.stale = stale;
  return entry;
}

/** Equality that ignores key order, which the database does not keep. */
export function sameContent(a: Content, b: Content) {
  const norm = (c: Content) =>
    JSON.stringify(Object.keys(c).sort().map((k) => [k, Object.entries(c[k]).sort(([x], [y]) => (x < y ? -1 : 1))]));
  return norm(a) === norm(b);
}

/** Something on the page that can be changed. */
export type Item = {
  key: string;
  /** Set for a text. */
  base?: Base;
  /** Set for a picture: where the built-in one is ("" for the drawn logo). */
  image?: string;
  /** Says when this shows, for text that is not on screen right now. */
  note?: [ko: string, en: string];
};

/** The name of the editor's page frame, which is how a page knows it is being edited. */
export const EDITOR_FRAME = "elcentro-site-editor";

export const inEditorFrame = () => typeof window !== "undefined" && window.name === EDITOR_FRAME && window.parent !== window;

export type ToFrame =
  // `lang` is the language the site is shown in; `ui` the one the person editing reads.
  | { type: "editor:state"; content: Content; lang: Lang; ui: Lang; editing: boolean; selected: string | null }
  | { type: "editor:go"; path: string };

export type FromFrame =
  | { type: "page:ready" }
  | { type: "page:select"; items: Item[]; x: number }
  | { type: "page:path"; path: string }
  | { type: "page:lang"; lang: Lang }
  | { type: "page:escape" };
