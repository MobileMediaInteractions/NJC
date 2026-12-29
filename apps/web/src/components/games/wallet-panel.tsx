"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { gameIds, games, type GameId } from "@/games/registry";

export type ShopItem = { id: string; name: string; description: string; cost: number; owned: boolean; inks?: readonly string[] };
export type OwnedItem = { id: string; name: string; kind: string; worn: boolean; used: string | null; bought: string; inks?: readonly string[] };
const newKey = () => crypto.randomUUID();
const Swatch = ({ inks }: { inks: readonly string[] }) => <span className="wallet__inks" aria-hidden="true">{inks.map((ink) => <i key={ink} style={{ background: ink }} />)}</span>;

export function WalletPanel({ picas, shop, owned, conversion }: { picas: number; shop: ShopItem[]; owned: OwnedItem[]; conversion: { rate: number; minimum: number; daily: number } | null }) {
  const router = useRouter(), [asking, setAsking] = useState<{ item: ShopItem; key: string } | null>(null), [busy, setBusy] = useState(false), [said, setSaid] = useState(""), [mend, setMend] = useState<GameId>("overprint"), [credits, setCredits] = useState(1), [turning, setTurning] = useState<string | null>(null);
  async function send(body: Record<string, unknown>, done: string) {
    setBusy(true);
    try { const response = await fetch("/api/v1/rewards", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) }), json = await response.json(); if (!response.ok) { setSaid(json.error?.message ?? "That didn’t work. Nothing was spent."); return false; } setSaid(done); router.refresh(); return true; }
    catch { setSaid("You’re offline. Nothing was spent."); return false; } finally { setBusy(false); }
  }
  return (
    <div className="wallet">
      <p className="game-said" role="status">{said}</p>
      {owned.length ? <section><h3>Yours</h3><ul className="wallet__items">{owned.map((item) => <li key={item.id}><div><strong>{item.name}</strong>{item.inks ? <Swatch inks={item.inks} /> : null}<span>{item.kind === "streak" ? item.used ?? "Not used yet" : item.worn ? "In use" : `Bought ${item.bought}`}</span></div>
        {item.kind === "streak" ? item.used ? null : <div className="game-actions"><label className="sr-only" htmlFor={`mend-${item.id}`}>Streak to mend</label><select id={`mend-${item.id}`} value={mend} onChange={(event) => setMend(event.target.value as GameId)}>{gameIds.map((id) => <option key={id} value={id}>{games[id].name}</option>)}</select><button type="button" disabled={busy} onClick={() => void send({ action: "use", purchaseId: item.id, game: mend }, `Your ${games[mend].name} streak is mended.`)}>Mend streak</button></div>
          : <button type="button" disabled={busy} onClick={() => void send({ action: "use", purchaseId: item.id, off: item.worn }, item.worn ? `${item.name} put away.` : `${item.name} in use.`)}>{item.worn ? "Put away" : "Use"}</button>}</li>)}</ul></section> : null}
      <section><h3>Spend Picas</h3>{shop.length ? <ul className="wallet__items">{shop.map((item) => <li key={item.id}><div><strong>{item.name}</strong>{item.inks ? <Swatch inks={item.inks} /> : null}<span>{item.description}</span></div>
        {asking?.item.id === item.id ? <div className="game-actions"><span>Spend {item.cost} of your {picas} Picas?</span><button type="button" className="is-main" disabled={busy} onClick={async () => { if (await send({ action: "redeem", itemId: item.id, cost: item.cost, key: asking.key }, `${item.name} is yours.`)) setAsking(null); }}>Spend {item.cost}</button><button type="button" onClick={() => setAsking(null)}>Cancel</button></div>
          : item.owned ? <span>You have this</span> : <button type="button" disabled={picas < item.cost} onClick={() => { setSaid(""); setAsking({ item, key: newKey() }); }}>{picas < item.cost ? `${item.cost - picas} Picas to go` : `${item.cost} Picas`}</button>}</li>)}</ul> : <p>There’s nothing to spend Picas on right now. They don’t expire.</p>}</section>
      {conversion ? <section><h3>Turn Picas into NJC+ Access Credits</h3><p>{conversion.rate} Picas make 1 credit, up to {conversion.daily} a day. This can’t be turned back.</p><div className="game-actions"><label>Credits <input type="number" min={conversion.minimum} max={conversion.daily} value={credits} onChange={(event) => setCredits(Number(event.target.value))} /></label>{turning ? <><span>Spend {credits * conversion.rate} Picas for {credits} {credits === 1 ? "credit" : "credits"}?</span><button type="button" className="is-main" disabled={busy} onClick={async () => { if (await send({ action: "convert", credits, rate: conversion.rate, key: turning }, "Your Access Credits have been added.")) setTurning(null); }}>Convert</button><button type="button" onClick={() => setTurning(null)}>Cancel</button></> : <button type="button" disabled={credits < conversion.minimum || credits * conversion.rate > picas} onClick={() => setTurning(newKey())}>Convert</button>}</div></section> : null}
    </div>
  );
}
