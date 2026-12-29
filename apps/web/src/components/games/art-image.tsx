/** Shows art drawn by src/games/art. Those functions take only fixed or numeric input, never text from people. */
export function GameArt({ svg, label, className }: { svg: string; label?: string; className?: string }) {
  return <span className={`game-art${className ? ` ${className}` : ""}`} {...(label ? { role: "img", "aria-label": label } : { "aria-hidden": true })} dangerouslySetInnerHTML={{ __html: svg }} />;
}
