"use client";

import * as React from "react";
import Link from "next/link";
import { Countdown } from "./Countdown";
import { CopyCode } from "./CopyCode";

type Props = {
  title: string;
  endsAt: string;
  code: string | null;
  description: string | null;
};

/** Ramka promocji z zegarem na stronie produktu; znika po końcu odliczania. */
export function ProductPromoBox({ title, endsAt, code, description }: Props) {
  const [ended, setEnded] = React.useState(false);
  if (ended) return null;

  const endLabel = new Date(endsAt).toLocaleString("pl-PL", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });

  return (
    <div className="overflow-hidden rounded-xl border-2 border-rose-500">
      <div className="flex flex-wrap items-center justify-between gap-2 bg-gradient-to-r from-rose-500 to-red-600 px-4 py-2 text-white">
        <Link href="/promocje" className="font-bold hover:underline">
          {title}
        </Link>
        <span className="text-xs font-medium">Kończy się: {endLabel}</span>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3 bg-card px-4 py-3">
        <div className="space-y-1.5">
          {description && <p className="text-sm text-foreground/90">{description}</p>}
          {code && (
            <div className="flex items-center gap-2 text-sm">
              <span className="text-muted-foreground">Kod:</span>
              <CopyCode code={code} />
            </div>
          )}
        </div>
        <Countdown
          endsAt={endsAt}
          variant="boxes"
          onEnd={() => setEnded(true)}
          className="text-rose-600"
        />
      </div>
    </div>
  );
}
