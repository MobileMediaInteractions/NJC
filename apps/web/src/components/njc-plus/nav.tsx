"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

export type PlusNavItem = { href: string; label: string };

export function PlusNav({ items }: { items: PlusNavItem[] }) {
  const pathname = usePathname();
  return (
    <nav aria-label="NJC+">
      {items.map((item) => {
        const path = item.href.split("?")[0]!;
        const here = pathname === path || pathname === path.replace(/^\/plus/, "");
        return <Link key={item.href} href={item.href} aria-current={here ? "page" : undefined}>{item.label}</Link>;
      })}
    </nav>
  );
}
