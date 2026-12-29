import { clockTime, type AlibiCase, type Conflict, type Exhibit, type Statement } from "./engine";

export const exhibitNames: Record<Exhibit["kind"], string> = { ticket: "Tram ticket", receipt: "Receipt", register: "Tag register", log: "Door log", notice: "Closure notice", delivery: "Delivery slip" };
const place = (game: AlibiCase, id: string) => game.map.places.find((item) => item.id === id)?.name ?? "an unknown place";
const person = (game: AlibiCase, id: string) => game.people.find((item) => item.id === id)?.name ?? "someone";
const lower = (text: string) => text.charAt(0).toLowerCase() + text.slice(1);
/** The whole of what an exhibit says. The picture never adds anything this leaves out. */
export function exhibitText(game: AlibiCase, exhibit: Exhibit): string {
  if (exhibit.kind === "ticket") return `Issued to ${person(game, exhibit.person)}. Punched at ${place(game, exhibit.place)} at ${clockTime(exhibit.time)}`;
  if (exhibit.kind === "receipt") return `${person(game, exhibit.person)} paid for ${exhibit.goods} at ${place(game, exhibit.place)} at ${clockTime(exhibit.time)}`;
  if (exhibit.kind === "register") return `Tag ${exhibit.tag} is issued to ${person(game, exhibit.person)}.`;
  if (exhibit.kind === "log") return `Tag ${exhibit.tag} opened the door at ${place(game, exhibit.place)} at ${clockTime(exhibit.time)}`;
  if (exhibit.kind === "notice") return `${place(game, exhibit.place)} closed from ${clockTime(exhibit.from)} to ${clockTime(exhibit.to)} Reason given: ${lower(exhibit.reason)}.`;
  return `${exhibit.item.charAt(0).toUpperCase() + exhibit.item.slice(1)} arrived at ${place(game, exhibit.place)} at ${clockTime(exhibit.time)}`;
}
export const statementText = (game: AlibiCase, statement: Statement) => `I was at ${place(game, statement.place)} at ${clockTime(statement.time)}${statement.item ? ` I was using ${statement.item}.` : ""}`;
/** Why a statement fails, said in full, for after the case closes. */
export function reasonText(game: AlibiCase, statement: Statement, reason: Conflict): string {
  const name = person(game, statement.person), names = reason.exhibits.map((id) => { const index = game.exhibits.findIndex((item) => item.id === id); return `${lower(exhibitNames[game.exhibits[index].kind])} (exhibit ${index + 1})`; }).join(" and the ");
  if (reason.kind === "closed") return `The ${names} shows ${place(game, statement.place)} was closed at ${clockTime(statement.time)}`;
  if (reason.kind === "delivery") return `The ${names} shows that ${statement.item} had not arrived yet at ${clockTime(statement.time)}`;
  return `The ${names} ${reason.exhibits.length > 1 ? "put" : "puts"} ${name} ${reason.needed} minutes away, with only ${reason.had} minutes to make the trip.`;
}
