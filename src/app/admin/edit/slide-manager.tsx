"use client";

import { ArrowDown, ArrowUp, ImagePlus, Trash2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/lib/auth";
import { E, EImg, useContent } from "@/lib/content";
import { useLang } from "@/lib/i18n";
import { supabase } from "@/lib/supabase";
import { uploadPicture } from "@/lib/upload-picture";
import { useHeroSlides } from "@/lib/use-hero-slides";

/** The home page slides: add, reorder and remove pictures. Shown inside the site editor. */
export function SlideManager({ onChange }: { onChange?: () => void }) {
  const { t } = useLang();
  const { canEdit } = useAuth();
  const { content: published } = useContent();
  const { data: slides = [], refresh } = useHeroSlides();
  const [uploading, setUploading] = useState(false);
  const sb = supabase!;

  const upload = async (files: FileList | null) => {
    if (!files?.length) return;
    setUploading(true);
    try {
      let order = slides.length ? Math.max(...slides.map((s) => s.sort_order ?? 0)) + 1 : 0;
      for (const f of Array.from(files)) {
        const publicUrl = await uploadPicture(f, "hero");
        const ins = await sb.from("hero_slides").insert({ image_url: publicUrl, sort_order: order++ });
        if (ins.error) throw ins.error;
      }
      toast.success(t("업로드 완료", "Uploaded"));
      refresh();
      onChange?.();
    } catch {
      toast.error(t("올리지 못했습니다. JPG나 PNG 사진인지 확인해 주세요.", "Could not upload. Check that it is a JPG or PNG."));
    } finally {
      setUploading(false);
    }
  };

  const remove = async (id: string) => {
    if (!window.confirm(t("이 슬라이드를 삭제할까요?", "Delete this slide?"))) return;
    const { error } = await sb.from("hero_slides").delete().eq("id", id);
    if (error) toast.error(error.message);
    else {
      refresh();
      onChange?.();
    }
  };

  const move = async (i: number, d: number) => {
    const a = slides[i];
    const b = slides[i + d];
    if (!a || !b) return;
    await sb.from("hero_slides").update({ sort_order: b.sort_order }).eq("id", a.id);
    await sb.from("hero_slides").update({ sort_order: a.sort_order }).eq("id", b.id);
    refresh();
    onChange?.();
  };

  if (!canEdit) return null;
  return (
    <div>
      <p className="text-sm text-muted-foreground">
        {t(
          "사진을 더하거나 빼고 순서를 바꾸면 바로 홈페이지에 반영됩니다. 슬라이드의 글은 편집 화면에서 눌러 바꿉니다. 슬라이드가 없으면 기본 사진이 보입니다.",
          "Adding, removing or reordering pictures shows on the site right away. Click a slide's words in the editor to change them. With no slides, the built-in pictures are shown."
        )}
      </p>
      <label className="mt-4 inline-block cursor-pointer">
        <input type="file" accept="image/jpeg,image/png,image/webp" multiple className="peer sr-only" onChange={(e) => upload(e.target.files)} />
        <span className="inline-flex h-10 items-center gap-2 rounded-md bg-primary px-5 text-sm font-medium text-primary-foreground peer-focus-visible:ring-2 peer-focus-visible:ring-ring">
          <ImagePlus className="size-4" />
          {uploading ? t("올리는 중...", "Uploading...") : t("사진 추가", "Add pictures")}
        </span>
      </label>
      <ul className="mt-6 divide-y border bg-card">
        {slides.map((s, i) => (
          <li key={s.id} className="grid grid-cols-[96px_minmax(0,1fr)_auto] items-center gap-3 p-3">
            <EImg k={`slide.${s.id}.image`} base={s.image_url} className="aspect-video w-full object-cover" />
            <div className="min-w-0 text-sm">
              {!s.title_ko && !published[`slide.${s.id}.title`] && <p className="text-muted-foreground">{t("제목 없음", "No title")}</p>}
              <p className="truncate font-medium">
                <E k={`slide.${s.id}.title`} base={[s.title_ko ?? "", s.title_en ?? s.title_ko ?? ""]} />
              </p>
              <p className="truncate text-muted-foreground">
                <E k={`slide.${s.id}.subtitle`} base={[s.subtitle_ko ?? "", s.subtitle_en ?? s.subtitle_ko ?? ""]} />
              </p>
            </div>
            <div className="flex">
              <Button size="icon" variant="ghost" onClick={() => move(i, -1)} disabled={i === 0} aria-label={t("위로", "Move up")}>
                <ArrowUp />
              </Button>
              <Button size="icon" variant="ghost" onClick={() => move(i, 1)} disabled={i === slides.length - 1} aria-label={t("아래로", "Move down")}>
                <ArrowDown />
              </Button>
              <Button size="icon" variant="ghost" onClick={() => remove(s.id)} aria-label={t("삭제", "Delete")}>
                <Trash2 />
              </Button>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
