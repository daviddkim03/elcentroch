"use client";

import { ArrowDown, ArrowUp, Trash2 } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/lib/auth";
import { E, EImg, useContent } from "@/lib/content";
import { useLang } from "@/lib/i18n";
import { supabase } from "@/lib/supabase";
import { uploadPicture } from "@/lib/upload-picture";
import { useHeroSlides } from "@/lib/use-hero-slides";

export function SlideManager() {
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
    else refresh();
  };

  const move = async (i: number, d: number) => {
    const a = slides[i];
    const b = slides[i + d];
    if (!a || !b) return;
    await sb.from("hero_slides").update({ sort_order: b.sort_order }).eq("id", a.id);
    await sb.from("hero_slides").update({ sort_order: a.sort_order }).eq("id", b.id);
    refresh();
  };

  if (!canEdit) return <p className="text-muted-foreground">{t("목사님과 최고 관리자만 바꿀 수 있습니다.", "Only pastors and super admins can change this.")}</p>;
  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">{t("메인 슬라이드", "Home slides")}</h1>
          <p className="mt-1 text-sm text-muted-foreground">{t("슬라이드가 없으면 기본 이미지가 표시됩니다.", "With no slides, the built-in images are shown.")}{" "}
            <Link href="/admin/edit" className="underline underline-offset-2">{t("글과 사진은 사이트 편집에서 바꿉니다.", "Change their words and pictures in Edit site.")}</Link>
          </p>
        </div>
        <label className="cursor-pointer">
          <input type="file" accept="image/jpeg,image/png,image/webp" multiple className="peer sr-only" onChange={(e) => upload(e.target.files)} />
          <span className="inline-flex h-10 items-center rounded-md bg-primary px-5 peer-focus-visible:ring-2 peer-focus-visible:ring-ring text-sm font-medium text-primary-foreground">
            {uploading ? t("업로드 중...", "Uploading...") : t("+ 이미지 추가", "+ Add images")}
          </span>
        </label>
      </div>
      <div className="mt-8 space-y-4">
        {slides.map((s, i) => (
          <div key={s.id} className="grid gap-4 border bg-card p-4 md:grid-cols-[200px_minmax(0,1fr)_auto]">
            <EImg k={`slide.${s.id}.image`} base={s.image_url} className="aspect-video w-full object-cover" />
            <div className="min-w-0 self-center">
              {!s.title_ko && !published[`slide.${s.id}.title`] && <p className="text-muted-foreground">{t("제목 없음", "No title")}</p>}
              <p className="truncate font-medium">
                <E k={`slide.${s.id}.title`} base={[s.title_ko ?? "", s.title_en ?? s.title_ko ?? ""]} />
              </p>
              <p className="truncate text-sm text-muted-foreground">
                <E k={`slide.${s.id}.subtitle`} base={[s.subtitle_ko ?? "", s.subtitle_en ?? s.subtitle_ko ?? ""]} />
              </p>
            </div>
            <div className="flex gap-1 md:flex-col">
              <Button size="icon" variant="outline" onClick={() => move(i, -1)} disabled={i === 0} aria-label="Move up">
                <ArrowUp />
              </Button>
              <Button size="icon" variant="outline" onClick={() => move(i, 1)} disabled={i === slides.length - 1} aria-label="Move down">
                <ArrowDown />
              </Button>
              <Button size="icon" variant="destructive" onClick={() => remove(s.id)} aria-label="Delete">
                <Trash2 />
              </Button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
