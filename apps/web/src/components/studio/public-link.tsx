"use client";

import { usePathname } from "next/navigation";
import { publicHref, usesCleanStudioNavigationPaths } from "@/lib/studio-navigation";

/** A link from Studio to the public site. On the Studio address, a bare path would open a Studio page instead. */
export function PublicLink({ href, ...props }: Omit<React.ComponentProps<"a">, "href"> & { href: string }) { return <a {...props} href={publicHref(href, usesCleanStudioNavigationPaths(usePathname()))} />; }
