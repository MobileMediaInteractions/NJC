"use client";

import { useState, type CSSProperties } from "react";

const front = ["NJC+  ", "GAMES "], turned = ["COMING", "SOON  "];
const columns = front[0]!.length;

/** A wall of solid blocks. Pressing any one turns them all over, spreading out from where it was pressed. */
export function GameBlocks() {
  const [over, setOver] = useState(false);
  const [from, setFrom] = useState({ row: 1, column: 0 });
  return (
    <div className="blocks">
      <button type="button" aria-label="Turn the blocks over" aria-pressed={over} onClick={(event) => {
        const block = (event.target as HTMLElement).closest<HTMLElement>("[data-at]");
        const at = block ? Number(block.dataset.at) : columns;
        setFrom({ row: Math.floor(at / columns), column: at % columns });
        setOver(!over);
      }}>
        <span className="blocks__wall" aria-hidden="true">{front.flatMap((word, row) => [...word].map((letter, column) => {
          const back = turned[row]![column]!;
          return (
            <span key={`${row}-${column}`} className="block" data-at={row * columns + column} style={{ "--wait": Math.hypot(row - from.row, column - from.column) } as CSSProperties}>
              <span className="block__solid" data-over={over || undefined}>
                <i data-face="front" data-letter={letter.trim() || undefined}>{letter.trim()}</i><i data-face="under" data-letter={back.trim() || undefined}>{back.trim()}</i>
                <i data-face="top" /><i data-face="back" /><i data-face="left" /><i data-face="right" />
              </span>
            </span>
          );
        }))}</span>
      </button>
      <p role="status">{over ? "Coming soon." : ""}</p>
    </div>
  );
}
