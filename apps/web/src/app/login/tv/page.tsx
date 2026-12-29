import type { Metadata } from "next";
import { ApprovalPage, type ApprovalParams } from "@/components/device-pairing/approval-page";

export const metadata: Metadata = { title: "Connect your TV", robots: { index: false, follow: false }, referrer: "no-referrer" };

export default async function TvLoginPage({ searchParams }: { searchParams: ApprovalParams }) {
  return <ApprovalPage kind="tv" params={await searchParams} />;
}
