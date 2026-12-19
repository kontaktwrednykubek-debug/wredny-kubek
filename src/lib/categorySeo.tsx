import * as React from "react";
import Link from "next/link";

/**
 * SEO kategorii: prosty Markdown dla długiego opisu (## nagłówki, listy,
 * **pogrubienie**, [linki](/sklep/kategoria/x)) oraz FAQ zapisane jako tekst:
 * bloki rozdzielone pustą linią, pierwsza linia = pytanie, reszta = odpowiedź.
 */

export type FaqItem = { q: string; a: string };

export function parseFaq(text: string | null | undefined): FaqItem[] {
  if (!text) return [];
  return text
    .replace(/\r/g, "")
    .split(/\n\s*\n/)
    .map((block) => {
      // Bez przedrostków „Q:/A:”, „P:/O:”, „Pytanie:/Odpowiedź:”.
      const clean = (l: string) => l.replace(/^\s*(q|a|p|o|pytanie|odpowied[zź])\s*[:.)-]\s*/i, "").trim();
      const [q, ...rest] = block.trim().split("\n");
      return { q: clean(q ?? ""), a: rest.map(clean).join(" ").trim() };
    })
    .filter((f) => f.q && f.a);
}

/** Usuwa znaczniki Markdown — do JSON-LD i llms.txt. */
export function stripMarkdown(s: string): string {
  return s
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/\*\*([^*]+)\*\*/g, "$1")
    .replace(/^#{1,6}\s+/gm, "")
    .replace(/^\s*[*-]\s+/gm, "")
    .trim();
}

function renderInline(text: string, keyBase: string): React.ReactNode[] {
  const out: React.ReactNode[] = [];
  const re = /\[([^\]]+)\]\(([^)\s]+)\)|\*\*([^*]+)\*\*/g;
  let last = 0;
  let m: RegExpExecArray | null;
  let i = 0;
  while ((m = re.exec(text))) {
    if (m.index > last) out.push(text.slice(last, m.index));
    if (m[1]) {
      const href = m[2];
      out.push(
        href.startsWith("/") ? (
          <Link key={`${keyBase}-${i++}`} href={href} className="font-medium text-primary underline underline-offset-2">
            {m[1]}
          </Link>
        ) : (
          <a key={`${keyBase}-${i++}`} href={href} rel="noopener" className="font-medium text-primary underline underline-offset-2">
            {m[1]}
          </a>
        ),
      );
    } else {
      out.push(
        <strong key={`${keyBase}-${i++}`} className="font-semibold text-foreground">
          {m[3]}
        </strong>,
      );
    }
    last = re.lastIndex;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}

export function CategoryRichText({ text }: { text: string }) {
  const blocks = text.replace(/\r/g, "").split(/\n\s*\n/);
  return (
    <>
      {blocks.map((raw, bi) => {
        const block = raw.trim();
        if (!block) return null;
        const h = block.match(/^(#{2,3})\s+(.+)$/);
        if (h && !block.includes("\n")) {
          const Tag = h[1].length === 2 ? "h2" : "h3";
          return (
            <Tag
              key={bi}
              className={
                Tag === "h2"
                  ? "mb-3 mt-8 text-lg font-bold text-foreground first:mt-0"
                  : "mb-2 mt-6 text-base font-semibold text-foreground"
              }
            >
              {renderInline(h[2], `h${bi}`)}
            </Tag>
          );
        }
        const lines = block.split("\n");
        // Nagłówek bez pustej linii pod spodem: nagłówek + akapit.
        const hm = lines[0].match(/^(#{2,3})\s+(.+)$/);
        if (hm && lines.length > 1) {
          return (
            <React.Fragment key={bi}>
              <CategoryRichText text={lines[0]} />
              <CategoryRichText text={lines.slice(1).join("\n")} />
            </React.Fragment>
          );
        }
        if (lines.every((l) => /^\s*[*-]\s+/.test(l))) {
          return (
            <ul key={bi} className="mb-4 list-disc space-y-1.5 pl-5">
              {lines.map((l, li) => (
                <li key={li} className="leading-relaxed">
                  {renderInline(l.replace(/^\s*[*-]\s+/, ""), `l${bi}-${li}`)}
                </li>
              ))}
            </ul>
          );
        }
        return (
          <p key={bi} className="mb-4 leading-relaxed">
            {renderInline(lines.join(" "), `p${bi}`)}
          </p>
        );
      })}
    </>
  );
}
