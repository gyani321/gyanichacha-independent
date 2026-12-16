"use client";

import type { LearningBlock } from "@/services/learning/learning-service";

/**
 * Safe renderer for published lesson blocks (Phase 6F). Blocks are
 * structured data (not HTML): every string is React-escaped text, links are
 * https-only, and no scripts/embeds can be injected through lesson content.
 */
export function LessonBlocks({ blocks }: { blocks: readonly LearningBlock[] }) {
  return (
    <div className="space-y-4 text-base leading-7 text-ink-soft">
      {blocks.map((block, index) => {
        switch (block.type) {
          case "heading":
            return block.level === 3 ? (
              <h3 key={index} className="font-display text-lg font-extrabold text-ink">
                {block.text}
              </h3>
            ) : (
              <h2 key={index} className="font-display text-xl font-extrabold text-ink">
                {block.text}
              </h2>
            );
          case "list":
            return (
              <ul key={index} className="list-disc space-y-1 pl-6">
                {(block.items ?? []).map((item, i) => (
                  <li key={i}>{item}</li>
                ))}
              </ul>
            );
          case "quote":
            return (
              <blockquote
                key={index}
                className="rounded-r-2xl border-l-4 border-brand bg-brand-soft/50 px-4 py-3 font-semibold text-ink"
              >
                {block.text}
              </blockquote>
            );
          case "code":
          case "math":
            return (
              <pre
                key={index}
                dir="ltr"
                className="overflow-x-auto rounded-2xl bg-ink px-4 py-3 text-left font-mono text-sm leading-6 text-white"
              >
                {block.text}
              </pre>
            );
          case "table":
            return (
              <div key={index} className="overflow-x-auto rounded-2xl border border-border">
                <table className="w-full border-collapse text-sm">
                  <tbody>
                    {(block.rows ?? []).map((row, r) => (
                      <tr key={r} className="border-b border-border last:border-0">
                        {row.map((cell, c) => (
                          <td key={c} className="px-3 py-2">
                            {cell}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            );
          case "link": {
            const href =
              block.href && /^https:\/\//i.test(block.href) ? block.href : null;
            return href ? (
              <p key={index}>
                <a
                  href={href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-bold text-brand-strong underline decoration-brand/40 underline-offset-4 hover:decoration-brand"
                >
                  {block.text ?? href}
                </a>
              </p>
            ) : (
              <p key={index}>{block.text}</p>
            );
          }
          default:
            return (
              <p key={index} className="whitespace-pre-wrap">
                {block.text}
              </p>
            );
        }
      })}
    </div>
  );
}
