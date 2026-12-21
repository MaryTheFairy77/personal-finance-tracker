"use client";

import { useState } from "react";
import { useFinance } from "./FinanceProvider";

/**
 * "Accounts" card: reminders like which username an investing account uses and a
 * password HINT. Details stay hidden until tapped. Never store real passwords here.
 */
export function AccountsCard() {
  const { notes, saveNote, deleteNote } = useFinance();
  const [open, setOpen] = useState<string | null>(null);
  const [editing, setEditing] = useState<{ id?: string; title: string; body: string } | null>(null);
  const [busy, setBusy] = useState(false);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!editing || !editing.title.trim()) return;
    setBusy(true);
    await saveNote({ title: editing.title.trim(), body: editing.body.trim() }, editing.id);
    setBusy(false);
    setEditing(null);
  }

  return (
    <section className="card">
      <div className="mb-2 flex items-center justify-between">
        <h2 className="label">Accounts</h2>
        {!editing && (
          <button onClick={() => setEditing({ title: "", body: "" })} className="text-sm text-ink-soft underline underline-offset-4">
            Add
          </button>
        )}
      </div>

      {editing ? (
        <form onSubmit={save} className="space-y-2">
          <input
            placeholder="Account, e.g. EasyEquities"
            value={editing.title}
            onChange={(e) => setEditing({ ...editing, title: e.target.value })}
            className="field"
            maxLength={60}
            required
          />
          <textarea
            placeholder={"Username, email, password hint\n(hints only, never the real password)"}
            value={editing.body}
            onChange={(e) => setEditing({ ...editing, body: e.target.value })}
            className="field min-h-28"
            maxLength={1000}
          />
          <div className="flex gap-2">
            <button disabled={busy} className="btn-primary flex-1">
              {busy ? "Saving…" : "Save"}
            </button>
            <button type="button" onClick={() => setEditing(null)} className="btn-ghost">
              Cancel
            </button>
            {editing.id && (
              <button
                type="button"
                onClick={async () => {
                  if (!window.confirm("Delete this account card?")) return;
                  await deleteNote(editing.id!);
                  setEditing(null);
                }}
                className="btn-ghost text-[#d23b2a]"
              >
                Delete
              </button>
            )}
          </div>
        </form>
      ) : notes.length === 0 ? (
        <p className="text-sm text-ink-soft">Keep usernames and password hints for your money accounts here.</p>
      ) : (
        <ul className="divide-y divide-line">
          {notes.map((n) => (
            <li key={n.id} className="py-2.5">
              <div className="flex items-center justify-between gap-2">
                <button onClick={() => setOpen(open === n.id ? null : n.id)} className="flex-1 text-left font-medium">
                  {n.title}
                  <span className="ml-2 text-xs font-normal text-ink-soft">{open === n.id ? "Hide" : "Tap to show"}</span>
                </button>
                {open === n.id && (
                  <button
                    onClick={() => setEditing({ id: n.id, title: n.title, body: n.body })}
                    className="text-xs text-ink-soft underline underline-offset-4"
                  >
                    Edit
                  </button>
                )}
              </div>
              {open === n.id && <p className="mt-1.5 whitespace-pre-wrap text-sm text-ink-soft">{n.body}</p>}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
