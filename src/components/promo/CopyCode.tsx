"use client";

import * as React from "react";
import { Check, Copy } from "lucide-react";

export function CopyCode({ code }: { code: string }) {
  const [copied, setCopied] = React.useState(false);
  return (
    <button
      type="button"
      onClick={() => {
        navigator.clipboard?.writeText(code).then(
          () => {
            setCopied(true);
            setTimeout(() => setCopied(false), 1500);
          },
          () => {},
        );
      }}
      className="inline-flex items-center gap-2 rounded-lg border-2 border-dashed border-rose-500/60 bg-rose-500/5 px-3 py-1.5 font-mono text-base font-bold tracking-wider text-rose-600 transition hover:bg-rose-500/10"
      title="Kopiuj kod"
    >
      {code}
      {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4 opacity-70" />}
      <span className="sr-only">{copied ? "Skopiowano" : "Kopiuj"}</span>
    </button>
  );
}
