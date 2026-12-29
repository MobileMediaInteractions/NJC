import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { assetUrl } from "@/lib/assets";
import { njcPlusAssets } from "@/lib/njc-plus-assets";
import "./auth.css";

/** One frame for every sign-in surface: readers, NJC+, Studio and device approval. */
export function AuthShell({ brand = "courier", children, note }: { brand?: "courier" | "plus" | "studio"; children: ReactNode; note?: ReactNode }) {
  return (
    <div className="auth" data-brand={brand}>
      <header className="auth__side">
        {brand === "plus"
          ? <Link href="/plus" className="auth__logo"><Image src={njcPlusAssets.primaryDark} width={176} height={50} alt="NJC+" priority unoptimized /></Link>
          : <Link href="/" className="auth__logo auth__logo--courier"><Image src={assetUrl("/brand/v1/mark.svg")} width={40} height={40} alt="" unoptimized /><span>The New Jersey Courier{brand === "studio" ? <small>Studio</small> : null}</span></Link>}
        {note ? <div className="auth__note">{note}</div> : null}
      </header>
      <main id="main-content" className="auth__main"><div className="auth__task">{children}</div></main>
    </div>
  );
}
