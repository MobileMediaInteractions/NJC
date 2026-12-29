import type { Said } from "@/components/studio-games/use-studio";

export function Notice({ said }: { said: Said }) { return <div role={said?.bad ? "alert" : "status"} className={`gs-notice${said ? (said.bad ? " is-bad" : " is-good") : ""}`}>{said ? <><p>{said.text}</p>{said.details && said.details.length > 1 ? <ul>{said.details.slice(1).map((item) => <li key={item}>{item}</li>)}</ul> : null}</> : null}</div>; }
