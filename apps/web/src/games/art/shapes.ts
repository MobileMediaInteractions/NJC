import { turned, type Cell } from "../overprint/engine";

const f = (value: number) => Number(value.toFixed(2)).toString();
/** The outline around a set of squares, with softened corners, as one path. */
export function platePath(cells: readonly Cell[], unit: number, radius = unit * 0.16): string {
  const has = new Set(cells.map(([row, column]) => `${row},${column}`)), filled = (row: number, column: number) => has.has(`${row},${column}`);
  type Edge = { from: [number, number]; to: [number, number] };
  const edges: Edge[] = [];
  for (const [row, column] of cells) {
    if (!filled(row - 1, column)) edges.push({ from: [column, row], to: [column + 1, row] });
    if (!filled(row, column + 1)) edges.push({ from: [column + 1, row], to: [column + 1, row + 1] });
    if (!filled(row + 1, column)) edges.push({ from: [column + 1, row + 1], to: [column, row + 1] });
    if (!filled(row, column - 1)) edges.push({ from: [column, row + 1], to: [column, row] });
  }
  const at = new Map<string, Edge[]>(); for (const edge of edges) { const key = edge.from.join(); at.set(key, [...(at.get(key) ?? []), edge]); }
  const unused = new Set(edges); let path = "";
  while (unused.size) {
    const first = [...unused][0], points: Array<[number, number]> = []; let edge = first;
    do {
      unused.delete(edge); points.push(edge.from);
      const options = (at.get(edge.to.join()) ?? []).filter((next) => unused.has(next) || next === first);
      // Where two squares touch only at a corner, turn right so they stay separate shapes.
      const heading = [edge.to[0] - edge.from[0], edge.to[1] - edge.from[1]];
      edge = options.sort((a, b) => cross(heading, b) - cross(heading, a))[0] ?? first;
    } while (edge !== first);
    const corners = points.filter((point, index) => { const before = points.at(index - 1)!, after = points[(index + 1) % points.length]; return (point[0] - before[0]) * (after[1] - point[1]) !== (point[1] - before[1]) * (after[0] - point[0]); });
    corners.forEach((corner, index) => {
      const before = corners.at(index - 1)!, after = corners[(index + 1) % corners.length], toward = (other: [number, number]) => { const dx = Math.sign(other[0] - corner[0]), dy = Math.sign(other[1] - corner[1]); return [corner[0] * unit + dx * radius, corner[1] * unit + dy * radius]; };
      const [ax, ay] = toward(before), [bx, by] = toward(after);
      path += `${index ? "L" : "M"}${f(ax)} ${f(ay)}Q${f(corner[0] * unit)} ${f(corner[1] * unit)} ${f(bx)} ${f(by)}`;
    });
    path += "Z";
  }
  return path;
}
const cross = (heading: number[], edge: { from: [number, number]; to: [number, number] }) => heading[0] * (edge.to[1] - edge.from[1]) - heading[1] * (edge.to[0] - edge.from[0]);
export const placedPath = (cells: readonly Cell[], turn: number, unit: number) => platePath(turned(cells, turn), unit);

/** Texture for each plate, so no plate is told apart by colour alone. */
export const plateTextures = ["stripes", "dots", "bars"] as const;
export function textureDef(id: string, index: number, color: string, unit: number): string {
  const s = unit / 5;
  if (index === 0) return `<pattern id="${id}" width="${f(s)}" height="${f(s)}" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="${f(s * 0.34)}" height="${f(s)}" fill="${color}"/></pattern>`;
  if (index === 1) return `<pattern id="${id}" width="${f(s)}" height="${f(s)}" patternUnits="userSpaceOnUse"><circle cx="${f(s / 2)}" cy="${f(s / 2)}" r="${f(s * 0.24)}" fill="${color}"/></pattern>`;
  return `<pattern id="${id}" width="${f(s)}" height="${f(s)}" patternUnits="userSpaceOnUse"><rect width="${f(s)}" height="${f(s * 0.3)}" fill="${color}"/></pattern>`;
}
export function registrationMark(x: number, y: number, size: number, color: string): string {
  return `<g stroke="${color}" stroke-width="${f(size * 0.07)}" fill="none"><circle cx="${f(x)}" cy="${f(y)}" r="${f(size * 0.3)}"/><path d="M${f(x - size / 2)} ${f(y)}H${f(x + size / 2)}M${f(x)} ${f(y - size / 2)}V${f(y + size / 2)}"/></g>`;
}
