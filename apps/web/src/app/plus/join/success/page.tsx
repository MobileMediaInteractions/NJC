import type { Metadata } from "next";
import Link from "next/link";
import { NjcPlusHeader } from "@/components/njc-plus/brand";
import { resolveNjcPlusSurface, resolvePremiumAccess } from "@/lib/njc-plus";
import { redirectUnavailableNjcPlus } from "@/lib/njc-plus-routing";

export const metadata: Metadata = { title: "Membership" };

export default async function SuccessPage() {
  if (!(await resolveNjcPlusSurface({ feature: "njc_plus_checkout" })).available) redirectUnavailableNjcPlus();
  const active = (await resolvePremiumAccess()).allowed;
  return (
    <>
      <NjcPlusHeader />
      <main id="main-content" className="plus-form-page">
        <h1>{active ? "Your membership is active" : "Your payment is being confirmed"}</h1>
        <p>{active ? "Your account now opens NJC+ wherever you sign in." : "This usually takes less than a minute. Access starts by itself, so there’s no need to pay again. Reload this page to check."}</p>
        {/* A full reload is the point here: it asks the server again. */}
        {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
        <div className="dial__actions"><Link className="plus-button" href="/plus">Open NJC+</Link>{active ? null : <a className="plus-button is-quiet" href="/plus/join/success">Check again</a>}</div>
      </main>
    </>
  );
}
