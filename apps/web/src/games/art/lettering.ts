/*
 * The Courier Games alphabet, drawn for this site as centre lines in a box 100 high.
 * Each game inks the same skeletons its own way.
 */
type Glyph = { width: number; path: string };
const glyphs: Record<string, Glyph> = {
  A: { width: 84, path: "M0 100L42 0L84 100M15 66H69" },
  B: { width: 64, path: "M0 0V100M0 0H36A24 24 0 0 1 36 48H0M36 48H38A26 26 0 0 1 38 100H0" },
  C: { width: 78, path: "M78 22A44 50 0 1 0 78 78" },
  E: { width: 56, path: "M56 0H0V100H56M0 49H48" },
  G: { width: 84, path: "M80 21A45 50 0 1 0 84 74V54H50" },
  I: { width: 0, path: "M0 0V100" },
  L: { width: 54, path: "M0 0V100H54" },
  M: { width: 92, path: "M0 100V0L46 66L92 0V100" },
  N: { width: 74, path: "M0 100V0L74 100V0" },
  O: { width: 96, path: "M48 0A48 50 0 1 1 48 100A48 50 0 1 1 48 0Z" },
  P: { width: 62, path: "M0 100V0H34A28 28 0 0 1 34 56H0" },
  R: { width: 66, path: "M0 100V0H34A28 28 0 0 1 34 56H0M32 56L66 100" },
  S: { width: 62, path: "M59 17A31 25 0 0 0 31 0A28 24.5 0 0 0 31 49A29 25.5 0 0 1 31 100A33 26 0 0 1 0 82" },
  T: { width: 72, path: "M0 0H72M36 0V100" },
  U: { width: 74, path: "M0 0V62A37 38 0 0 0 74 62V0" },
  V: { width: 80, path: "M0 0L40 100L80 0" },
  " ": { width: 34, path: "" },
};
export type Letter = { letter: string; x: number; width: number; path: string };
/** Places letters along a line. The gap is measured between strokes, so narrow letters are not lost. */
export function setLetters(text: string, gap: number): { letters: Letter[]; width: number } {
  const letters: Letter[] = []; let x = 0;
  for (const letter of text.toUpperCase()) { const glyph = glyphs[letter]; if (!glyph) continue; letters.push({ letter, x, ...glyph }); x += glyph.width + gap; }
  return { letters, width: Math.max(0, x - gap) };
}
