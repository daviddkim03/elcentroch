"use client";

import { useState } from "react";
import { RecordForm } from "@/components/record-form";
import { E, useContent } from "@/lib/content";
import { db, useAct } from "@/lib/data";

const fields = [
  { name: "name", key: "visit.form.name", required: true, max: 80 },
  { name: "contact", key: "visit.form.contact", required: true, max: 200 },
  { name: "message", key: "visit.form.message", type: "textarea", max: 2000 },
] as const;

export function VisitForm() {
  const { text } = useContent();
  const act = useAct();
  const [sent, setSent] = useState(false);
  const [trap, setTrap] = useState("");

  if (sent)
    return (
      <p role="status" className="border bg-card p-8 text-lg">
        {text("visit.form.sent")}
      </p>
    );
  return (
    <div className="border bg-card p-8">
      {/* People never see this field; bots fill it in. */}
      <input className="hidden" tabIndex={-1} autoComplete="off" aria-hidden name="website" value={trap} onChange={(e) => setTrap(e.target.value)} />
      <RecordForm
        fields={fields.map(({ key, ...f }) => ({ ...f, ko: text(key, "ko"), en: text(key, "en"), label: <E k={key} /> }))}
        submitLabel={<E k="visit.form.send" also={[["visit.form.sent", ["보낸 뒤에 보이는 글", "Shown after sending"]]]} />}
        onSubmit={async (v) => {
          if (trap) return setSent(true);
          const p = db().rpc("submit_visit", { p_name: v.name, p_contact: v.contact, p_message: v.message ?? "" });
          if (await act(p)) setSent(true);
        }}
      />
    </div>
  );
}
