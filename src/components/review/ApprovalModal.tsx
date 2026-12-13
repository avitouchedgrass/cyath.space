"use client";

import { useState, type FormEvent } from "react";
import { CheckCircle2 } from "lucide-react";
import { ModalDialog } from "@/components/common/ModalDialog";
import { reviewErrorMessage } from "@/lib/reviews/client";
import type { Project } from "@/types";

function printReceipt(project: Project) {
  const popup = window.open("", "_blank");
  if (!popup) throw new Error("Allow pop-ups for Cyath to print the receipt.");
  popup.opener = null;
  const doc = popup.document;
  doc.title = "Cyath approval receipt";
  const style = doc.createElement("style");
  style.textContent = "body{font:16px system-ui;color:#18181b;margin:3rem}p{overflow-wrap:anywhere}";
  doc.head.append(style);
  const heading = doc.createElement("h1");
  heading.textContent = doc.title;
  doc.body.append(heading);
  for (const line of [
    project.title,
    `Studio: ${project.agencyName}`,
    `Approved by: ${project.approvedBy ?? "Reviewer"}`,
    `Approval time: ${project.approvedAt ? new Date(project.approvedAt).toISOString() : "Unknown"}`,
    `Review revision: ${project.approvedRevision ?? "Legacy review"}`,
  ]) {
    const paragraph = doc.createElement("p");
    paragraph.textContent = line;
    doc.body.append(paragraph);
  }
  popup.print();
}

export function ApprovalModal({ project, onApprove, onRevoke, onClose, theme = "night" }: {
  project: Project;
  theme?: "day" | "night";
  onApprove?: (name: string, organization?: string) => Promise<void>;
  onRevoke?: () => Promise<void>;
  onClose: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const open = project.pins.filter(pin => pin.status !== "resolved").length;
  const isDay = theme === "day";
  const muted = isDay ? "text-stone-600" : "text-zinc-400";
  const button = "press-feedback min-h-11 rounded-lg px-4 py-2 text-sm focus-visible:outline-2 focus-visible:outline-offset-2 disabled:opacity-50";
  const primary = `${button} font-medium ${isDay ? "bg-stone-900 text-white hover:bg-stone-700" : "bg-stone-100 text-stone-950 hover:bg-white"}`;
  const field = `mt-1 block w-full rounded-md border p-2 ${isDay ? "border-stone-400 bg-white" : "border-white/40 bg-white/5"}`;
  const receiptFields = [
    ["Approver", project.approvedBy || "Reviewer"],
    ["Date", project.approvedAt ? new Date(project.approvedAt).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" }) : "Unknown"],
    ["Revision", project.approvedRevision ?? "Legacy review"],
  ];

  async function update(action: () => Promise<void>) {
    if (busy) return;
    setError("");
    setBusy(true);
    try {
      await action();
    } catch (error) {
      setError(reviewErrorMessage(error));
    } finally {
      setBusy(false);
    }
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!onApprove || open) return;
    const form = new FormData(event.currentTarget);
    void update(() => onApprove(String(form.get("name")), String(form.get("organization") || "")));
  }

  return (
    <ModalDialog title={project.isApproved ? "Approval receipt" : "Finish review"} onClose={onClose} theme={theme}>
      <div className="space-y-4 p-4 sm:p-6">
        {error && <p role="alert" className={`text-sm ${isDay ? "text-red-700" : "text-red-400"}`}>{error}</p>}
        {project.isApproved ? (
          <>
            <div className="surface-enter flex items-center gap-3">
              <CheckCircle2 aria-hidden="true" className="size-9 shrink-0 stroke-[1.5]" />
              <div className="min-w-0">
                <h3 className="font-serif text-3xl leading-tight">Approved</h3>
                <p className={`wrap-anywhere text-sm ${muted}`}>{project.title}</p>
              </div>
            </div>
            <dl className={`divide-y border-b text-sm ${isDay ? "divide-stone-200 border-stone-200" : "divide-white/15 border-white/15"}`}>
              {receiptFields.map(([label, value]) => (
                <div key={label} className="grid grid-cols-[5rem_minmax(0,1fr)] gap-x-3 py-2.5 sm:grid-cols-[7rem_minmax(0,1fr)]">
                  <dt className={muted}>{label}</dt>
                  <dd className="wrap-anywhere tabular-nums">{value}</dd>
                </div>
              ))}
            </dl>
            <div className="flex flex-wrap gap-2 pt-1">
              <button type="button" className={primary} onClick={() => {
                try { printReceipt(project); } catch (error) { setError(reviewErrorMessage(error)); }
              }}>Print receipt</button>
              {onRevoke && <button type="button" className={`${button} ${isDay ? "hover:bg-stone-200" : "hover:bg-white/10"}`} disabled={busy}
                onClick={() => void update(async () => { await onRevoke(); onClose(); })}>Reopen review</button>}
            </div>
          </>
        ) : <>
          <h3 className="wrap-anywhere font-serif text-xl">{project.title}</h3>
          {open ? (
            <p className="text-sm">The studio needs to resolve {open} open {open === 1 ? "note" : "notes"} before approval.</p>
          ) : onApprove && (
            <form onSubmit={submit} className="space-y-3">
              <p className="text-sm">Approve this review as shown. Cyath records your name and the time of approval.</p>
              <label className="block text-sm">Your name
                <input name="name" autoComplete="name" required maxLength={120} className={field} />
              </label>
              <label className="block text-sm">Organization (optional)
                <input name="organization" autoComplete="organization" maxLength={150} className={field} />
              </label>
              <button type="submit" className={primary} disabled={busy}>{busy ? "Saving…" : "Approve review"}</button>
            </form>
          )}
        </>}
      </div>
    </ModalDialog>
  );
}
