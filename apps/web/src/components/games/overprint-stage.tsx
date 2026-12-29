"use client";

import { useEffect, useRef } from "react";
import { CanvasTexture, CustomBlending, DoubleSide, DstColorFactor, Group, Mesh, MeshBasicMaterial, OneFactor, PerspectiveCamera, PlaneGeometry, RepeatWrapping, RingGeometry, Scene, ShapeGeometry, ShapePath, SRGBColorSpace, WebGLRenderer, ZeroFactor } from "three";
import { platePath } from "@/games/art/shapes";
import { turned, type OverprintPuzzle, type Placement } from "@/games/overprint/engine";
import { games } from "@/games/registry";

/*
 * The plates, lifted apart. This only draws positions it is given: every rule and
 * every score lives in the engine, and the flat sheet plays exactly the same puzzle.
 */
const colors = games.overprint.colors;
function outline(path: string) {
  const shape = new ShapePath();
  for (const [, command, values] of path.matchAll(/([MLQZ])([^MLQZ]*)/g)) { const n = values.trim().split(/\s+/).map(Number); if (command === "M") shape.moveTo(n[0], n[1]); else if (command === "L") shape.lineTo(n[0], n[1]); else if (command === "Q") shape.quadraticCurveTo(n[0], n[1], n[2], n[3]); }
  return shape.toShapes(false);
}
function inkTexture(index: number, ink: string) {
  const canvas = document.createElement("canvas"); canvas.width = canvas.height = 64; const draw = canvas.getContext("2d")!;
  draw.fillStyle = "#fff"; draw.fillRect(0, 0, 64, 64); draw.globalAlpha = 0.82; draw.fillStyle = ink; draw.fillRect(0, 0, 64, 64); draw.globalAlpha = 1;
  if (index === 0) { for (let at = -64; at < 128; at += 32) { draw.beginPath(); draw.moveTo(at, 64); draw.lineTo(at + 64, 0); draw.lineTo(at + 76, 0); draw.lineTo(at + 12, 64); draw.fill(); } }
  else if (index === 1) for (const x of [16, 48]) for (const y of [16, 48]) { draw.beginPath(); draw.arc(x, y, 8, 0, Math.PI * 2); draw.fill(); }
  else for (const y of [0, 32]) draw.fillRect(0, y, 64, 9);
  const texture = new CanvasTexture(canvas); texture.wrapS = texture.wrapT = RepeatWrapping; texture.repeat.set(2.2, 2.2); texture.colorSpace = SRGBColorSpace; return texture;
}
type Stage = { place: (placements: readonly Placement[], plate: number) => void };

export default function OverprintStage({ inks, puzzle, placements, plate, onUnavailable }: { inks: readonly string[]; puzzle: OverprintPuzzle; placements: readonly Placement[]; plate: number; onUnavailable: () => void }) {
  const holder = useRef<HTMLDivElement>(null), stage = useRef<Stage | null>(null), first = useRef({ placements, plate, onUnavailable });
  useEffect(() => {
    const element = holder.current!; let renderer: WebGLRenderer;
    try { renderer = new WebGLRenderer({ antialias: true, alpha: true, powerPreference: "low-power" }); } catch { first.current.onUnavailable(); return; }
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches, half = puzzle.size / 2, owned: Array<{ dispose: () => void }> = [];
    const own = <T extends { dispose: () => void }>(item: T) => { owned.push(item); return item; };
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2)); renderer.domElement.setAttribute("aria-hidden", "true"); element.append(renderer.domElement);
    const scene = new Scene(), camera = new PerspectiveCamera(30, 1, 0.1, 100), world = new Group(); scene.add(world);
    const paper = new Mesh(own(new PlaneGeometry(puzzle.size + 1.1, puzzle.size + 1.1)), own(new MeshBasicMaterial({ color: "#F7F9F6", side: DoubleSide }))); paper.position.z = -0.02; world.add(paper);
    const rule = own(new MeshBasicMaterial({ color: "#C9D0CC" }));
    for (let at = 0; at <= puzzle.size; at += 1) { const across = new Mesh(own(new PlaneGeometry(puzzle.size, 0.022)), rule), along = new Mesh(own(new PlaneGeometry(0.022, puzzle.size)), rule); across.position.set(0, half - at, -0.01); along.position.set(at - half, 0, -0.01); world.add(across, along); }
    const ring = own(new RingGeometry(0.19, 0.27, 28)), dark = own(new MeshBasicMaterial({ color: colors.ink }));
    for (const index of puzzle.marks) { const mark = new Mesh(ring, dark); mark.position.set((index % puzzle.size) + 0.5 - half, half - Math.floor(index / puzzle.size) - 0.5, 0); world.add(mark); }
    // Ink on film: each plate multiplies whatever is behind it, as printing does.
    const plates = puzzle.plates.map((cells, index) => {
      const map = own(inkTexture(index, inks[index])), material = own(new MeshBasicMaterial({ map, side: DoubleSide, transparent: true, depthWrite: false, blending: CustomBlending, blendSrc: DstColorFactor, blendDst: ZeroFactor, blendSrcAlpha: ZeroFactor, blendDstAlpha: OneFactor }));
      const shapes = [0, 1, 2, 3].map((turn) => own(new ShapeGeometry(outline(platePath(turned(cells, turn), 1)), 5))), mesh = new Mesh(shapes[0], material); mesh.scale.y = -1; mesh.renderOrder = index + 1; world.add(mesh); return { mesh, shapes, x: 0, y: 0, z: 0 };
    });
    let frame = 0, visible = true, lift = still ? 1 : 0, turnX = -0.62, turnY = 0.5, held: { x: number; y: number } | null = null, selected = 0;
    const draw = () => {
      frame = 0; if (!visible) return; let moving = false;
      if (lift < 1) { lift = Math.min(1, lift + 0.045); moving = true; }
      const ease = 1 - (1 - lift) ** 3; world.rotation.set(turnX * ease, 0, 0); world.rotation.y = turnY * ease * 0.6;
      for (const [index, item] of plates.entries()) { const z = ease * (0.55 + index * 0.95) + (index === selected ? 0.16 : 0); for (const [axis, goal] of [["x", item.x], ["y", item.y], ["z", z]] as const) { const gap = goal - item.mesh.position[axis]; if (still || Math.abs(gap) < 0.004) item.mesh.position[axis] = goal; else { item.mesh.position[axis] += gap * 0.24; moving = true; } } }
      renderer.render(scene, camera); if (moving) wake();
    };
    function wake() { if (!frame && visible) frame = requestAnimationFrame(draw); }
    const place = (next: readonly Placement[], chosen: number) => { selected = chosen; plates.forEach((item, index) => { const at = next[index]; item.mesh.geometry = item.shapes[at.turn]; item.x = at.column - half; item.y = half - at.row; }); wake(); };
    place(first.current.placements, first.current.plate); plates.forEach((item) => item.mesh.position.set(item.x, item.y, still ? 1 : 0)); stage.current = { place };
    const size = new ResizeObserver(() => { const width = element.clientWidth; if (!width) return; renderer.setSize(width, width); camera.position.z = 15.2; camera.updateProjectionMatrix(); wake(); }); size.observe(element);
    const seen = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting && !document.hidden; wake(); }); seen.observe(element);
    const hidden = () => { visible = !document.hidden; wake(); }; document.addEventListener("visibilitychange", hidden);
    const down = (event: PointerEvent) => { held = { x: event.clientX, y: event.clientY }; element.setPointerCapture(event.pointerId); };
    const move = (event: PointerEvent) => { if (!held) return; turnY = Math.max(-1.1, Math.min(1.1, turnY + (event.clientX - held.x) * 0.008)); turnX = Math.max(-1.1, Math.min(0.1, turnX + (event.clientY - held.y) * 0.008)); held = { x: event.clientX, y: event.clientY }; wake(); };
    const up = () => { held = null; }; element.addEventListener("pointerdown", down); element.addEventListener("pointermove", move); element.addEventListener("pointerup", up); element.addEventListener("pointercancel", up);
    const lost = (event: Event) => { event.preventDefault(); first.current.onUnavailable(); }; renderer.domElement.addEventListener("webglcontextlost", lost);
    return () => { stage.current = null; cancelAnimationFrame(frame); size.disconnect(); seen.disconnect(); document.removeEventListener("visibilitychange", hidden); element.removeEventListener("pointerdown", down); element.removeEventListener("pointermove", move); element.removeEventListener("pointerup", up); element.removeEventListener("pointercancel", up); renderer.domElement.removeEventListener("webglcontextlost", lost); for (const item of owned) item.dispose(); renderer.dispose(); renderer.domElement.remove(); };
  }, [inks, puzzle]);
  useEffect(() => { stage.current?.place(placements, plate); }, [placements, plate]);
  return <div className="game-stage" ref={holder} role="img" aria-label="The three plates held apart above the sheet. Drag to look around. The buttons still move the plates." />;
}
