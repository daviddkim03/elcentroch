"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { refreshContent } from "@/lib/content";
import type { Content, Entry } from "@/lib/content-model";
import { db } from "@/lib/data";

export type SaveState = "saved" | "saving" | "failed";

/** The draft being edited and what is live, with changes saved as they are made. */
export function useDraft() {
  const [draft, setDraft] = useState<Content>();
  const [live, setLive] = useState<Content>();
  const [failed, setFailed] = useState(false);
  const [saveState, setSaveState] = useState<SaveState>("saved");
  // Changes not yet on the server, by key; null means "back to the built-in one".
  const pending = useRef(new Map<string, Entry | null>());
  const chain = useRef(Promise.resolve(true));
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const sending = useRef(false);

  const load = useCallback(async () => {
    setFailed(false);
    const [d, l] = await Promise.all([db().from("site_draft").select("content").single(), db().rpc("site_content")]);
    if (d.error || l.error) return setFailed(true);
    setDraft(d.data.content as Content);
    setLive(l.data as Content);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  /** Sends what is waiting, one save at a time. False when some of it could not be saved. */
  const flush = useCallback(() => {
    clearTimeout(timer.current);
    chain.current = chain.current.then(async () => {
      for (const [key, value] of [...pending.current]) {
        pending.current.delete(key);
        sending.current = true;
        const { error } = await db().rpc("save_site_draft", { p_key: key, p_value: value });
        sending.current = false;
        if (error) {
          // Keep it for the retry, unless it has been changed again since.
          if (!pending.current.has(key)) pending.current.set(key, value);
          setSaveState("failed");
          return false;
        }
      }
      if (!pending.current.size) setSaveState("saved");
      return true;
    });
    return chain.current;
  }, []);

  const change = useCallback(
    (key: string, entry: Entry | undefined) => {
      setDraft((d) => {
        const next = { ...d };
        if (entry) next[key] = entry;
        else delete next[key];
        return next;
      });
      pending.current.set(key, entry ?? null);
      setSaveState("saving");
      clearTimeout(timer.current);
      timer.current = setTimeout(flush, 600);
    },
    [flush]
  );

  // Leaving the editor saves; closing the tab with something unsaved warns.
  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => {
      if (!pending.current.size && !sending.current) return;
      flush();
      e.preventDefault();
    };
    window.addEventListener("beforeunload", warn);
    return () => {
      window.removeEventListener("beforeunload", warn);
      flush();
    };
  }, [flush]);

  const publish = useCallback(async () => {
    if (!(await flush())) return false;
    const { error } = await db().rpc("publish_site");
    if (error) return false;
    refreshContent();
    await load();
    return true;
  }, [flush, load]);

  /** Throws the draft away (no version), or loads an earlier version into it. */
  const reset = useCallback(
    async (version?: number) => {
      clearTimeout(timer.current);
      pending.current.clear();
      await chain.current;
      const { error } = await db().rpc("reset_site_draft", { p_version: version ?? null });
      if (error) return false;
      setSaveState("saved");
      await load();
      return true;
    },
    [load]
  );

  return { draft, live, failed, saveState, load, change, flush, publish, reset };
}
