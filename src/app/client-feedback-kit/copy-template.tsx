"use client";

import { useState } from "react";
import { Copy } from "lucide-react";

export function CopyTemplate({ text }: { text: string }) {
  const [status, setStatus] = useState("");

  async function copyTemplate() {
    try {
      await navigator.clipboard.writeText(text);
      setStatus("Template copied.");
    } catch {
      setStatus("Select the email text below to copy it.");
    }
  }

  return (
    <div className="cyath-kit-copy-control">
      <button type="button" className="cyath-kit-copy" onClick={copyTemplate}>
        <Copy size={15} aria-hidden="true" /> Copy template
      </button>
      <span role="status" className="cyath-kit-copy-status">{status}</span>
    </div>
  );
}
