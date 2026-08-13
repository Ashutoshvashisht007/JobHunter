"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

export function JobActions({ jobId, url }: { jobId: string; url: string }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [busy, setBusy] = useState(false);

  async function setStatus(status: string) {
    setBusy(true);
    try {
      await fetch(`/api/jobs/${jobId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      startTransition(() => router.refresh());
    } finally {
      setBusy(false);
    }
  }

  const disabled = busy || pending;
  const btn =
    "rounded-md px-2.5 py-1 text-xs font-medium transition-colors disabled:opacity-50";

  return (
    <div className="flex flex-wrap gap-1.5">
      <a
        href={url}
        target="_blank"
        rel="noreferrer"
        onClick={() => setStatus("VIEWED")}
        className={`${btn} bg-blue-600 text-white hover:bg-blue-500`}
      >
        Open ↗
      </a>
      <button disabled={disabled} onClick={() => setStatus("SAVED")} className={`${btn} bg-amber-500/15 text-amber-600 hover:bg-amber-500/25`}>
        Save
      </button>
      <button disabled={disabled} onClick={() => setStatus("APPLIED")} className={`${btn} bg-emerald-500/15 text-emerald-600 hover:bg-emerald-500/25`}>
        Applied
      </button>
      <button disabled={disabled} onClick={() => setStatus("SKIPPED")} className={`${btn} bg-zinc-500/15 text-zinc-500 hover:bg-zinc-500/25`}>
        Skip
      </button>
    </div>
  );
}
