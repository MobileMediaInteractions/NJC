import { cookies } from "next/headers";
import { ClaimPlays } from "@/components/games/claim-plays";
import { getOptionalAccountId } from "@/lib/auth";
import { PLAYER_COOKIE } from "@/lib/games/plays";

export default async function GamesLayout({ children }: { children: React.ReactNode }) {
  const guestPlays = (await cookies()).has(PLAYER_COOKIE) && Boolean(await getOptionalAccountId());
  return <>{guestPlays ? <ClaimPlays /> : null}{children}</>;
}
