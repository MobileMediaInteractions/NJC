import { hand } from "@/lib/store/hand";
/** Words in a game's own lettering. The real words sit beside them for anyone who can't see the drawing. */
export function Hand({ text, weight = 0.12, cell }: { text: string; weight?: number; /** A fixed width, so counting never makes digits shuffle. */ cell?: number }) {
  const one = hand[text]; if (!one) return <span>{text}</span>; const pad = 0.12, width = cell ?? one.w;
  return <svg className="hand" aria-hidden="true" viewBox={`${((one.w - width) / 2 - pad).toFixed(3)} ${-1 - pad} ${(width + pad * 2).toFixed(3)} ${1 + pad * 2}`}><path d={one.d} strokeWidth={weight} /></svg>;
}
