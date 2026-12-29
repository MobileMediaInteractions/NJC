import type { OverprintPuzzle, Placement } from "../overprint/engine";
import { platePositions, turned, type Cell } from "../overprint/engine";
import { createRandom } from "../random";
import { games, type GameId } from "../registry";
import { setLetters, type Letter } from "./lettering";
import { platePath, registrationMark, textureDef } from "./shapes";

/*
 * Every picture in Courier Games, built from code. Each function returns a complete
 * SVG string from fixed inputs, so the same input always gives the same picture.
 * No text from players or editors is ever placed inside one.
 */
const f = (value: number) => Number(value.toFixed(2)).toString();
const svg = (width: number, height: number, body: string) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${f(width)} ${f(height)}" width="${f(width)}" height="${f(height)}">${body}</svg>`;
const press = 'style="mix-blend-mode:multiply"';
const O = games.overprint.colors, L = games.alibi.colors, M = games.misprint.colors;
export const FOREST = "#173E32", PAPER = "#F4F7F3";

const stroke = (letter: Letter, attributes: string) => letter.path ? `<path d="${letter.path}" transform="translate(${f(letter.x)} 0)" fill="none" ${attributes}/>` : "";

/** Wordmarks. `tone` picks the version for light or dark ground. */
export function wordmark(game: GameId | "games", tone: "light" | "dark" = "light"): string {
  if (game === "overprint") {
    const { letters, width } = setLetters("Overprint", 30), pad = 16, draw = (color: string, dx: number, dy: number, blend: string) => `<g transform="translate(${pad + dx} ${pad + dy})" stroke="${color}" stroke-width="21" stroke-linejoin="miter" ${blend}>${letters.map((letter) => stroke(letter, "")).join("")}</g>`;
    return svg(width + pad * 2, 100 + pad * 2, tone === "light" ? draw(O.first, -3, -3, press) + draw(O.second, 5, 5, press) : draw("#FF7A5C", -3, -3, 'style="mix-blend-mode:screen"') + draw("#4C8DF0", 5, 5, 'style="mix-blend-mode:screen"'));
  }
  if (game === "alibi") {
    // A tram line through five stops. The last stop is one the line never reached.
    const { letters, width } = setLetters("Alibi", 38), pad = 18, line = tone === "light" ? L.ink : "#E6F0EA", hot = tone === "light" ? L.first : "#F2836B";
    const body = letters.map((letter, index) => index === 4
      ? `<g transform="translate(${f(letter.x)} 0)"><path d="M0 0V100" stroke="${hot}" stroke-width="13" stroke-dasharray="1 24.7" stroke-linecap="round" fill="none"/></g>`
      : stroke(letter, `stroke="${line}" stroke-width="13" stroke-linecap="round" stroke-linejoin="round"`)).join("");
    const stops = [[42, 0], [letters[1].x, 100], [letters[2].x, 0], [letters[3].x, 48]].map(([x, y]) => `<circle cx="${f(x)}" cy="${y}" r="10.5" fill="${tone === "light" ? "#fff" : L.ink}" stroke="${line}" stroke-width="6"/>`).join("");
    return svg(width + pad * 2, 100 + pad * 2, `<g transform="translate(${pad} ${pad})">${body}${stops}</g>`);
  }
  if (game === "misprint") {
    const { letters } = setLetters("Misprint", 0), face = tone === "light" ? M.first : "#F3B9A6", mark = tone === "light" ? "#FFF6F1" : "#33101B"; let x = 0;
    const body = letters.map((letter, index) => { const block = letter.width + 44, turnedOver = index === 4, lift = index === 4 ? -9 : 0, at = x; x += block + 5; return `<g transform="translate(${f(at)} ${lift + 12})"><rect width="${f(block)}" height="136" rx="3" fill="${face}"/><g transform="${turnedOver ? `rotate(180 ${f(block / 2)} 68) ` : ""}translate(22 18)"><path d="${letter.path}" fill="none" stroke="${mark}" stroke-width="17"/></g></g>`; }).join("");
    return svg(x - 5, 150, body);
  }
  // Courier Games: the O is printed twice, slightly out of register.
  const { letters, width } = setLetters("Courier Games", 24), pad = 12, color = tone === "light" ? FOREST : "#E9F0EB";
  return svg(width + pad * 2, 100 + pad * 2, `<g transform="translate(${pad} ${pad})">${letters.map((letter, index) => index === 1 ? `<g transform="translate(${f(letter.x)} 0)" fill="none" stroke-width="15"><path d="${letter.path}" stroke="${tone === "light" ? O.first : "#FF7A5C"}" transform="translate(9 7)"/><path d="${letter.path}" stroke="${color}"/></g>` : stroke(letter, `stroke="${color}" stroke-width="15" stroke-linejoin="miter"`)).join("")}</g>`);
}

const trio = `<rect x="10" y="35" width="36" height="36" rx="4" fill="${O.first}"/><rect x="32" y="17" width="36" height="36" rx="4" fill="${L.third}"/><rect x="50" y="42" width="36" height="36" rx="4" fill="${M.ground}"/>`;
/** Small square symbols. They carry their own ground, so they work on any page. */
export function symbol(game: GameId | "games"): string {
  if (game === "overprint") return svg(96, 96, `<rect width="96" height="96" fill="${PAPER}"/><g><rect x="12" y="12" width="50" height="50" rx="6" fill="${O.first}" ${press}/><rect x="34" y="34" width="50" height="50" rx="6" fill="${O.second}" ${press}/><circle cx="48" cy="48" r="7" fill="none" stroke="#fff" stroke-width="4"/></g>`);
  if (game === "alibi") return svg(96, 96, `<rect width="96" height="96" fill="${L.ink}"/><path d="M16 74V40L40 22H58" stroke="${L.ground}" stroke-width="9" stroke-linecap="round" stroke-linejoin="round" fill="none"/><path d="M58 22L80 44V74" stroke="${L.third}" stroke-width="9" stroke-linecap="round" stroke-dasharray="0.1 16.5" fill="none"/><circle cx="16" cy="74" r="8" fill="${L.ink}" stroke="${L.ground}" stroke-width="5"/><circle cx="58" cy="22" r="8" fill="${L.ink}" stroke="${L.ground}" stroke-width="5"/>`);
  if (game === "misprint") return svg(96, 96, `<rect width="96" height="96" fill="${M.first}"/><rect x="13" y="30" width="30" height="50" rx="2" fill="${M.ground}"/><rect x="53" y="16" width="30" height="50" rx="2" fill="${M.ground}"/><path d="M9 20C30 2 44 14 48 48S66 94 87 76" fill="none" stroke="#fff" stroke-width="7" stroke-linecap="round"/>`);
  return svg(96, 96, `<rect width="96" height="96" fill="${FOREST}"/>${trio}`);
}

const coverPlates: Array<{ cells: Cell[]; row: number; column: number }> = [
  { cells: [[0, 0], [0, 1], [0, 2], [1, 0], [2, 0], [2, 1]], row: 0.55, column: 0.7 },
  { cells: [[0, 1], [1, 0], [1, 1], [1, 2], [2, 2], [3, 2], [3, 1]], row: 1.55, column: 1.7 },
  { cells: [[0, 0], [1, 0], [1, 1], [1, 2], [1, 3]], row: 2.55, column: 0.7 },
];
function overprintScene(width: number, height: number, id: string): string {
  const unit = Math.min(width, height) / 4.5, inks = [O.first, O.second, O.third], sets = Math.ceil((width / height - 1) / 1.2);
  const sheet = (at: number) => `<g transform="translate(${f(width / 2 + at * unit * 5.1)} ${f(height / 2)}) rotate(${-13 + at * 90}) translate(${f(-2.75 * unit)} ${f(-3.05 * unit)})">${coverPlates.map((plate, index) => { const d = platePath(plate.cells, unit); return `<g transform="translate(${f(plate.column * unit)} ${f(plate.row * unit)})" ${press}><path d="${d}" fill="${inks[index]}" fill-opacity="0.86"/><path d="${d}" fill="url(#${id}${index})"/></g>`; }).join("")}${registrationMark(0.2 * unit, 3.05 * unit, unit * 0.55, O.ink)}${registrationMark(4.4 * unit, 1.1 * unit, unit * 0.55, O.ink)}</g>`;
  return `<defs>${inks.map((ink, index) => textureDef(`${id}${index}`, index, ink, unit)).join("")}</defs><rect width="${f(width)}" height="${f(height)}" fill="${PAPER}"/>${Array.from({ length: Math.max(0, sets) * 2 + 1 }, (_, index) => sheet(index - Math.max(0, sets))).join("")}`;
}

export type Face = { skin: string; hair: string; coat: string; style: number; glasses: boolean; brow: number };
/** A face from a name. Only the name decides it, so it can never hint at an answer. */
export function faceFor(name: string): Face {
  const random = createRandom(`face:${name}`);
  return { skin: random.pick(["#F1C9A5", "#D99E73", "#B97750", "#8A5236", "#5E3626", "#E8B58C"]), hair: random.pick(["#1F1A1D", "#5B3420", "#A65A2A", "#C9C4BC", "#3C2B4F", "#7A1F2B"]), coat: random.pick(["#C8452F", "#2F6F63", "#D9A32E", "#3B5B8C", "#7B4B7A", "#566B3A"]), style: random.int(6), glasses: random.int(3) === 0, brow: random.int(3) };
}
const hairShapes = [
  "M22 46C18 16 78 16 74 46C70 34 60 30 48 30S26 34 22 46Z",
  "M20 66C12 20 40 12 50 14S86 22 76 66L70 66C74 44 66 34 48 32S22 44 26 66Z",
  "M24 38C24 14 74 10 74 38C62 26 46 40 24 38Z",
  "M26 34A10 10 0 0 1 30 18A12 12 0 0 1 48 13A12 12 0 0 1 66 18A10 10 0 0 1 72 36C64 28 34 28 26 34Z",
  "M23 44C20 18 74 14 73 44C68 30 58 32 40 26C36 34 28 36 23 44ZM42 14A9 9 0 1 1 58 14Z",
  "M20 38H76V32H66C64 16 32 16 30 32H20Z",
];
export function portraitBody(face: Face): string {
  const brows = ["M35 45L43 44M53 44L61 45", "M35 43L43 45M53 45L61 43", "M35 45Q39 41 43 44M53 44Q57 41 61 45"][face.brow];
  return `<path d="M8 100C10 80 30 76 48 76S86 80 88 100Z" fill="${face.coat}"/><path d="M40 64H56V78Q48 86 40 78Z" fill="${face.skin}"/><path d="M27 44C27 26 69 26 69 44C69 62 60 73 48 73S27 62 27 44Z" fill="${face.skin}"/><path d="${hairShapes[face.style]}" fill="${face.hair}"/><path d="${brows}" stroke="#241A1A" stroke-width="2.4" stroke-linecap="round" fill="none"/><circle cx="39" cy="51" r="2.6" fill="#241A1A"/><circle cx="57" cy="51" r="2.6" fill="#241A1A"/>${face.glasses ? '<g fill="none" stroke="#241A1A" stroke-width="2"><circle cx="39" cy="51" r="7"/><circle cx="57" cy="51" r="7"/><path d="M46 51H50"/></g>' : ""}<path d="M48 53V60H45" stroke="#241A1A" stroke-opacity="0.45" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"/><path d="M42 66H54" stroke="#241A1A" stroke-width="2.4" stroke-linecap="round"/>`;
}
export const portrait = (name: string) => svg(96, 100, portraitBody(faceFor(name)));

function alibiScene(width: number, height: number): string {
  const unit = Math.min(width, height), cx = width / 2, scale = unit / 118;
  const route = (d: string, color: string) => `<path d="${d}" fill="none" stroke="${color}" stroke-width="${f(unit * 0.028)}" stroke-linejoin="round" stroke-linecap="round"/>`;
  const at = (x: number, y: number) => `${f(cx + x * unit)} ${f(height / 2 + y * unit)}`, wide = width / unit;
  const lines = route(`M${at(-wide, -0.3)}L${at(-0.42, -0.3)}L${at(-0.1, 0.02)}L${at(0.36, 0.02)}L${at(0.62, -0.24)}L${at(wide, -0.24)}`, "#2F6F63") + route(`M${at(-wide, 0.32)}L${at(-0.55, 0.32)}L${at(-0.3, 0.07)}L${at(-0.3, -0.6)}`, "#5E9A87") + route(`M${at(0.42, 0.7)}L${at(0.42, 0.22)}L${at(0.7, -0.06)}L${at(wide, -0.06)}`, "#5E9A87");
  const stops = [[-0.42, -0.3], [-0.55, 0.32], [0.62, -0.24], [0.42, 0.22], [-0.3, -0.38]].map(([x, y]) => `<circle cx="${f(cx + x * unit)}" cy="${f(height / 2 + y * unit)}" r="${f(unit * 0.026)}" fill="${L.ink}" stroke="${L.ground}" stroke-width="${f(unit * 0.014)}"/>`).join("");
  const face: Face = { skin: "#D99E73", hair: "#1F1A1D", coat: L.first, style: 1, glasses: false, brow: 0 };
  // The witness, with a tram ticket where the eyes should be.
  const ticket = `<g transform="translate(48 50) rotate(-7)"><path d="M-37 -11H37V-4A4 4 0 0 0 37 4V11H-37V4A4 4 0 0 0 -37 -4Z" fill="${L.third}"/><path d="M-22 -11V11" stroke="${L.ink}" stroke-width="1" stroke-dasharray="2 2"/><path d="M-15 -4H12M-15 2H22" stroke="${L.ink}" stroke-width="2.4"/><circle cx="26" cy="-4" r="3" fill="${L.ink}"/></g>`;
  return `<rect width="${width}" height="${height}" fill="${L.ink}"/>${lines}${stops}<g transform="translate(${f(cx - 48 * scale)} ${f(height - 100 * scale)}) scale(${f(scale)})">${portraitBody(face)}${ticket}</g>`;
}

/** One piece of type: a block with a drawn letter. */
export function sort(letter: string, x: number, y: number, size: number, face: string, ink: string, turn = 0): string {
  const glyph = setLetters(letter, 0).letters[0], scale = (size * 0.56) / 100;
  return `<g transform="translate(${f(x)} ${f(y)}) rotate(${turn} ${f(size / 2)} ${f(size / 2)})"><rect width="${f(size)}" height="${f(size)}" rx="${f(size * 0.045)}" fill="${face}"/>${glyph ? `<path d="${glyph.path}" transform="translate(${f(size / 2 - (glyph.width * scale) / 2)} ${f(size * 0.22)}) scale(${f(scale)})" fill="none" stroke="${ink}" stroke-width="19"/>` : ""}</g>`;
}
function misprintScene(width: number, height: number): string {
  // The letters spell nothing from any puzzle. The two dark pieces are changing places.
  const rows = ["TREM", "OPIN", "MALS", "SVEG"], size = Math.min(width, height) / 4.7, gap = size * 0.07, span = 4 * size + 3 * gap, dx = (width - span) / 2, dy = (height - span) / 2, step = size + gap;
  const extra = Math.ceil(dx / step), pieces: string[] = [];
  rows.forEach((row, r) => { for (let c = -extra; c < 4 + extra; c += 1) { const moving = c === 2 && (r === 1 || r === 2); pieces.push(sort(row[((c % 4) + 4) % 4], dx + c * step + (moving ? size * (r === 1 ? 0.13 : -0.13) : 0), dy + r * step, size, moving ? M.first : c < 0 || c > 3 ? "#EFC4B7" : M.third, moving ? "#FFF6F1" : c < 0 || c > 3 ? "#D99A88" : M.ink)); } });
  const x = dx + 2 * step + size / 2, y = dy + 2 * step - gap / 2, w = size * 0.92;
  return `<rect width="${width}" height="${height}" fill="${M.ground}"/>${pieces.join("")}<path d="M${f(x - w)} ${f(y - step * 0.72)}C${f(x + w * 1.5)} ${f(y - step * 1.6)} ${f(x + w * 1.05)} ${f(y)} ${f(x)} ${f(y)}S${f(x - w * 1.5)} ${f(y + step * 1.6)} ${f(x + w)} ${f(y + step * 0.72)}" fill="none" stroke="${M.second}" stroke-width="${f(size * 0.085)}" stroke-linecap="round"/>`;
}
/** Cover art, composed for whatever shape it has to fill. */
export function cover(game: GameId, width = 800, height = 800, id = "c"): string {
  return svg(width, height, game === "overprint" ? overprintScene(width, height, id) : game === "alibi" ? alibiScene(width, height) : misprintScene(width, height));
}

/** A finished Overprint, exactly as the player made it. Never used in anything shared. */
export function finishedPrint(puzzle: Pick<OverprintPuzzle, "size" | "plates">, placements: readonly Placement[], id: string, unit = 60, inks: readonly string[] = [O.first, O.second, O.third]): string {
  const margin = unit * 0.7, side = puzzle.size * unit + margin * 2;
  const plates = puzzle.plates.map((plate, index) => { const at = placements[index], d = platePath(turned(plate, at.turn), unit); return platePositions(plate, at, puzzle.size) ? `<g transform="translate(${f(margin + at.column * unit)} ${f(margin + at.row * unit)})" ${press}><path d="${d}" fill="${inks[index]}" fill-opacity="0.86"/><path d="${d}" fill="url(#${id}${index})"/></g>` : ""; }).join("");
  return svg(side, side, `<defs>${inks.map((ink, index) => textureDef(`${id}${index}`, index, ink, unit)).join("")}</defs><rect width="${f(side)}" height="${f(side)}" fill="${PAPER}"/>${plates}${[[0.5, 0.5], [side / margin - 0.5, 0.5], [0.5, side / margin - 0.5], [side / margin - 0.5, side / margin - 0.5]].map(([x, y]) => registrationMark(x * margin, y * margin, margin * 0.55, O.ink)).join("")}`);
}

/** The picture on a result: how it went, never how it was done. */
export function resultMark(input: { game: "overprint"; solved: boolean; over: number } | { game: "alibi"; solved: boolean; attempts: number; examined: number } | { game: "misprint"; solved: boolean; strokes: ReadonlyArray<0 | 1 | 2> }): string {
  if (input.game === "overprint") {
    // The blue plate slips a little further out of register with every move over par.
    const over = input.solved ? Math.min(input.over, 9) : 14, slip = over ? 6 + over * 5 : 0;
    const rings = Array.from({ length: 5 }, (_, index) => `<circle cx="${index % 2 ? 200 + slip : 200}" cy="${f(index % 2 ? 200 - slip * 0.6 : 200)}" r="${32 + index * 31}" fill="none" stroke="${index % 2 ? O.second : O.first}" stroke-width="${over ? 24 : 32}" ${press}/>`).join("");
    return svg(400, 400, `<rect width="400" height="400" fill="${PAPER}"/>${rings}${[[34, 34], [366, 34], [34, 366], [366, 366]].map(([x, y]) => registrationMark(x, y, 40, O.ink)).join("")}`);
  }
  if (input.game === "alibi") {
    const folders = Array.from({ length: Math.min(input.examined, 8) }, (_, index) => `<rect x="${56 + index * 9}" y="${112 - index * 9}" width="224" height="190" rx="5" fill="${index % 2 ? "#E4C98B" : L.third}" stroke="${L.ink}" stroke-width="3"/>`).join("");
    const last = Math.max(0, Math.min(input.examined, 8) - 1) * 9;
    return svg(400, 400, `<rect width="400" height="400" fill="${L.ground}"/>${folders}<g transform="translate(${168 + last} ${207 - last})">${input.solved ? `<path d="M0 -95V95M-112 0H112" stroke="${L.first}" stroke-width="13"/><circle r="22" fill="${L.first}"/><circle r="8" fill="${L.third}"/>` : `<circle r="48" fill="none" stroke="${L.ink}" stroke-width="9" stroke-dasharray="14 16"/>`}</g>${Array.from({ length: 3 }, (_, index) => `<circle cx="${160 + index * 40}" cy="358" r="11" fill="${index < input.attempts ? (input.solved && index === input.attempts - 1 ? L.first : L.ink) : "none"}" stroke="${L.ink}" stroke-width="4"/>`).join("")}`);
  }
  // A proof sheet: one stroke for each swap, longer when it finished a line.
  const count = input.strokes.length, columns = count > 12 ? 6 : 4, rows = Math.max(1, Math.ceil(count / columns)), pitch = Math.min(84, 270 / rows), body = input.strokes.map((value, index) => { const x = 72 + (index % columns) * (264 / columns), y = 200 - ((rows - 1) * pitch) / 2 + Math.floor(index / columns) * pitch, height = pitch * (value === 2 ? 0.42 : value === 1 ? 0.31 : 0.16); return `<path d="M${x} ${f(y - height)}C${x + 26} ${f(y - height - 8)} ${x - 8} ${f(y + height + 8)} ${x + 18} ${f(y + height)}" fill="none" stroke="${value ? M.first : M.second}" stroke-width="${value === 2 ? 11 : 7}" stroke-linecap="round"/>`; }).join("");
  return svg(400, 400, `<rect width="400" height="400" fill="${M.ground}"/><rect x="34" y="34" width="332" height="332" fill="${M.third}"/>${body}${input.solved ? `<circle cx="326" cy="326" r="30" fill="${M.first}"/><path d="M313 327L323 337L341 316" fill="none" stroke="#fff" stroke-width="7"/>` : ""}`);
}

export const achievements = {
  "first-overprint": { name: "First pull", how: "Finish an Overprint", game: "overprint" }, "first-alibi": { name: "First case", how: "Close a case in Alibi", game: "alibi" }, "first-misprint": { name: "First proof", how: "Finish a Misprint", game: "misprint" },
  "perfect-overprint": { name: "In register", how: "Finish an Overprint in the fewest moves, without hints", game: "overprint" }, "perfect-alibi": { name: "Airtight", how: "Close a case on the first try, without hints", game: "alibi" }, "perfect-misprint": { name: "Clean copy", how: "Finish a Misprint in the fewest swaps, without hints", game: "misprint" },
  "week-overprint": { name: "Seven sheets", how: "Finish Overprint seven days running", game: "overprint" }, "week-alibi": { name: "Seven files", how: "Close a case seven days running", game: "alibi" }, "week-misprint": { name: "Seven formes", how: "Finish Misprint seven days running", game: "misprint" },
  "full-edition": { name: "Full edition", how: "Finish all three games on the same day", game: null },
} as const satisfies Record<string, { name: string; how: string; game: GameId | null }>;
export type AchievementId = keyof typeof achievements;
/** Each badge keeps its game's ink and changes with what was done. */
export function badge(id: AchievementId): string {
  const { game } = achievements[id], c = game ? games[game].colors : { first: "#F3F7F4", second: "#8FB8A6", third: "#C49545", ground: FOREST, ink: "#F3F7F4" }, ground = game === "alibi" ? L.ink : game === "misprint" ? M.ground : game ? PAPER : FOREST, kind = id.split("-")[0];
  const blend = game === "overprint" ? press : "", ink = game === "alibi" ? L.third : c.first, other = game === "alibi" ? "#5E9A87" : c.second;
  const body = kind === "first" ? symbol(game!).replace("<svg ", '<svg x="12" y="12" ')
    : kind === "perfect" ? `<rect x="22" y="22" width="52" height="52" rx="6" fill="${ink}" ${blend}/><rect x="46" y="46" width="52" height="52" rx="6" fill="${other}" ${blend}/><circle cx="60" cy="60" r="50" fill="none" stroke="${other}" stroke-width="4"/><circle cx="60" cy="60" r="7" fill="none" stroke="#fff" stroke-width="4"/>`
    : kind === "week" ? Array.from({ length: 7 }, (_, index) => `<rect x="${18 + index * 7}" y="${60 - index * 6}" width="42" height="42" rx="4" fill="${index % 2 ? other : ink}" stroke="${ground}" stroke-width="2"/>`).join("")
    : `<g transform="translate(12 12)">${trio}</g>`;
  return svg(120, 120, `<rect width="120" height="120" fill="${ground}"/>${body}`);
}
/** The hub picture: the three games meeting on one sheet. */
export function heroArt(width = 1600, height = 700): string {
  const part = width / 3, inner = (body: string, index: number) => `<svg x="${f(index * part)}" y="0" width="${f(part + 1)}" height="${height}" viewBox="0 0 ${f(part + 1)} ${height}">${body}</svg>`;
  return svg(width, height, inner(overprintScene(part + 1, height, "h"), 0) + inner(alibiScene(part + 1, height), 1) + inner(misprintScene(part + 1, height), 2));
}
