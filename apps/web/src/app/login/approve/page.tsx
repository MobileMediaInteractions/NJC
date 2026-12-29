import type { Metadata } from "next";
import { ApprovalPage, type ApprovalParams } from "@/components/device-pairing/approval-page";

export const metadata: Metadata = { title: "Sign in a browser", robots: { index: false, follow: false }, referrer: "no-referrer" };

export default async function BrowserApprovalPage({ searchParams }: { searchParams: ApprovalParams }) {
  return <ApprovalPage kind="web" params={await searchParams} />;
}
