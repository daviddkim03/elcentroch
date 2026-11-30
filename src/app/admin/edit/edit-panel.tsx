"use client";

import { ImageUp, X } from "lucide-react";
import { useId, useState } from "react";
import { toast } from "sonner";
import { LogoMark } from "@/components/logo-mark";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { changeText, textValue, type Base, type Content, type Entry, type Item } from "@/lib/content-model";
import { useLang, type Lang } from "@/lib/i18n";
import { UnreadablePicture, uploadPicture } from "@/lib/upload-picture";
import { cn } from "@/lib/utils";

type Change = (key: string, entry: Entry | undefined) => void;

/** Changes the thing that was clicked on the page. */
export function EditPanel({
  items,
  draft,
  change,
  lang,
  setLang,
  onClose,
  status,
  className,
}: {
  items: Item[];
  draft: Content;
  change: Change;
  lang: Lang;
  setLang: (l: Lang) => void;
  onClose: () => void;
  status: React.ReactNode;
  className?: string;
}) {
  const { t } = useLang();
  const picture = items[0].image !== undefined;
  const title = picture ? t("사진 바꾸기", "Change picture") : t("글 바꾸기", "Change text");
  return (
    <section aria-label={title} className={cn("flex flex-col border-t bg-card shadow-lg sm:rounded-lg sm:border", className)}>
      <div className="flex items-center justify-between gap-3 border-b py-2 pr-2 pl-4">
        <h2 className="font-sans font-bold">{title}</h2>
        <button
          onClick={onClose}
          aria-label={t("닫기", "Close")}
          className="flex size-11 items-center justify-center rounded-md hover:bg-secondary focus-visible:ring-1 focus-visible:ring-ring focus-visible:outline-none sm:size-9"
        >
          <X className="size-4" />
        </button>
      </div>
      <div className="min-h-0 flex-1 space-y-6 overflow-y-auto p-4">
        {items.map((item) =>
          picture ? (
            <PictureFields key={item.key} item={item} draft={draft} change={change} />
          ) : (
            <TextFields key={item.key} item={item} draft={draft} change={change} lang={lang} setLang={setLang} />
          )
        )}
      </div>
      <div className="flex items-center justify-between gap-3 border-t px-4 py-2">
        <p role="status" className="text-xs text-muted-foreground">{status}</p>
        <Button variant="secondary" className="h-11 sm:h-9" onClick={onClose}>{t("완료", "Done")}</Button>
      </div>
    </section>
  );
}

function TextFields({ item, draft, change, lang, setLang }: { item: Item; draft: Content; change: Change; lang: Lang; setLang: (l: Lang) => void }) {
  const { t } = useLang();
  const id = useId();
  const base = item.base as Base;
  const shared = typeof base === "string";
  const read = (entry: Entry | undefined) => ({ ko: textValue(entry, base, "ko"), en: textValue(entry, base, "en") });
  // The text as it was when the panel opened; "out of date" is judged against this.
  const [start, setStart] = useState<Entry | undefined>(draft[item.key]);
  const [values, setValues] = useState(() => read(draft[item.key]));
  // The language on screen comes first, and the order then stays put.
  const [order] = useState<Lang[]>(() => (shared ? ["ko"] : lang === "ko" ? ["ko", "en"] : ["en", "ko"]));
  const entry = draft[item.key];
  const builtIn = read(undefined);
  /** An emptied box keeps the last text: the page's shape depends on there being something. */
  const blank = (l: Lang, v: typeof values) => !v[l].trim() && !!builtIn[l];

  const type = (l: Lang, value: string) => {
    const next = { ...values, [l]: value };
    setValues(next);
    const kept = read(draft[item.key]);
    change(item.key, changeText(start, base, { ko: blank("ko", next) ? kept.ko : next.ko, en: blank("en", next) ? kept.en : next.en }));
  };

  return (
    <div className="space-y-3">
      {item.note && <p className="text-sm font-medium">{t(...item.note)}</p>}
      {order.map((l) => (
        <div key={l} className="space-y-1.5">
          <Label htmlFor={id + l}>{shared ? t("한국어 · English 공통", "Same in 한국어 and English") : l === "ko" ? "한국어" : "English"}</Label>
          <Textarea
            id={id + l}
            maxLength={5000}
            lang={shared ? undefined : l}
            value={values[l]}
            onChange={(e) => type(l, e.target.value)}
            // Show the language being typed.
            onFocus={() => !shared && setLang(l)}
            className="field-sizing-content max-h-48 min-h-16"
          />
          {blank(l, values) && <p className="text-xs text-destructive">{t("비워 둘 수 없습니다. 이전 글이 그대로 남습니다.", "This can't be empty. The previous text stays.")}</p>}
          {entry?.stale === l && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-md bg-amber-100 px-3 py-1.5 text-xs text-amber-900">
              <span>{l === "ko" ? t("한국어는 아직 예전 글일 수 있습니다.", "The 한국어 text may be out of date.") : t("영어는 아직 예전 글일 수 있습니다.", "The English text may be out of date.")}</span>
              <button
                className="min-h-8 font-medium underline underline-offset-2"
                onClick={() => {
                  const rest = { ...entry };
                  delete rest.stale;
                  setStart(rest);
                  change(item.key, rest.ko === undefined && rest.en === undefined ? undefined : rest);
                }}
              >
                {t("그대로 두기", "It's fine")}
              </button>
            </div>
          )}
        </div>
      ))}
      {entry && (
        <button
          className="min-h-8 text-sm text-muted-foreground underline underline-offset-2 hover:text-foreground"
          onClick={() => {
            setStart(undefined);
            setValues(builtIn);
            change(item.key, undefined);
          }}
        >
          {t("처음 글로 되돌리기", "Back to the original text")}
        </button>
      )}
    </div>
  );
}

function PictureFields({ item, draft, change }: { item: Item; draft: Content; change: Change }) {
  const { t } = useLang();
  const [busy, setBusy] = useState(false);
  const url = draft[item.key]?.url;
  const src = url ?? item.image;

  const upload = async (input: HTMLInputElement) => {
    const file = input.files?.[0];
    input.value = "";
    if (!file) return;
    setBusy(true);
    try {
      change(item.key, { url: await uploadPicture(file, "site") });
    } catch (e) {
      toast.error(
        e instanceof UnreadablePicture
          ? t("이 사진은 열 수 없습니다. JPG나 PNG 사진을 골라 주세요.", "This picture can't be opened. Choose a JPG or PNG.")
          : t("올리지 못했습니다. 다시 시도해 주세요.", "Could not upload. Please try again.")
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-3">
      <div className="flex aspect-video max-h-44 w-full items-center justify-center overflow-hidden rounded-md bg-secondary">
        {src ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={src} alt={t("지금 사진", "Current picture")} className="h-full w-full object-contain" />
        ) : (
          <LogoMark className="size-16 text-gold" />
        )}
      </div>
      <label className="block cursor-pointer">
        <input type="file" accept="image/jpeg,image/png,image/webp" className="peer sr-only" disabled={busy} onChange={(e) => upload(e.target)} />
        <span className="flex h-11 items-center justify-center gap-2 rounded-md border border-input text-sm font-medium peer-focus-visible:ring-2 peer-focus-visible:ring-ring peer-disabled:opacity-50 hover:bg-secondary">
          <ImageUp className="size-4" />
          {busy ? t("올리는 중...", "Uploading...") : t("새 사진 올리기", "Upload a new picture")}
        </span>
      </label>
      {url && (
        <button className="min-h-8 text-sm text-muted-foreground underline underline-offset-2 hover:text-foreground" onClick={() => change(item.key, undefined)}>
          {t("처음 사진으로 되돌리기", "Back to the original picture")}
        </button>
      )}
    </div>
  );
}
