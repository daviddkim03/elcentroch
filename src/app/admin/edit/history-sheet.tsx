"use client";

import { DataView } from "@/components/data-view";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Sheet } from "@/components/ui/sheet";
import { db, useFormat, useQuery } from "@/lib/data";
import { useLang } from "@/lib/i18n";

type Version = { id: number; published_at: string; published_by: string | null };

/** Every publish, newest first. Restoring loads one into the draft; nothing goes live here. */
export function HistorySheet({ open, onOpenChange, onRestore }: { open: boolean; onOpenChange: (o: boolean) => void; onRestore: (id: number) => void }) {
  const { t } = useLang();
  return (
    <Sheet open={open} onOpenChange={onOpenChange} title={t("게시 기록", "Publish history")}>
      {open && <Versions onRestore={onRestore} />}
    </Sheet>
  );
}

function Versions({ onRestore }: { onRestore: (id: number) => void }) {
  const { t } = useLang();
  const f = useFormat();
  const q = useQuery<Version[]>(() => db().from("site_versions").select("id, published_at, published_by").order("id", { ascending: false }).limit(1000));
  return (
    <>
      <p className="mb-4 text-sm text-muted-foreground">
        {t("이전 홈페이지를 불러와 확인한 뒤 게시하면 다시 보입니다.", "Load an earlier site, check it, then publish to bring it back.")}
      </p>
      <DataView query={q} empty={t("아직 기록이 없습니다.", "Nothing yet.")}>
        {(versions) => (
          <ul aria-label={t("게시 기록", "Publish history")} className="divide-y border bg-card">
            {versions.map((v, i) => {
              // The first row is the site as it was built, which nobody published.
              const original = i === versions.length - 1 && !v.published_by;
              return (
                <li key={v.id} className="flex items-center gap-3 px-4 py-3">
                  <div className="min-w-0 flex-1">
                    <p className="font-medium tabular-nums">{original ? t("처음 홈페이지", "Original website") : f.time(v.published_at)}</p>
                    {!original && <p className="truncate text-sm text-muted-foreground">{v.published_by}</p>}
                  </div>
                  {i === 0 ? (
                    <Badge tone="good">{t("지금 게시 중", "Live now")}</Badge>
                  ) : (
                    <Button variant="outline" className="h-11 sm:h-9" onClick={() => onRestore(v.id)}>
                      {t("불러오기", "Restore")}
                    </Button>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </DataView>
    </>
  );
}
