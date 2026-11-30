"use client";

import { useState } from "react";
import { Copy } from "lucide-react";
import styles from "./kit.module.css";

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
    <div className={styles.copyControl}>
      <button type="button" className={styles.copy} onClick={copyTemplate}>
        <Copy size={15} aria-hidden="true" /> Copy template
      </button>
      <span role="status" className={styles.copyStatus}>{status}</span>
    </div>
  );
}
