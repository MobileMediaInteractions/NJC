import type { Metadata } from "next";
import { SavedStoriesLibrary } from "@/components/saved-stories-library";

export const metadata: Metadata = {
  title: "Saved Stories",
  description: "Stories saved in this browser from The New Jersey Courier.",
  robots: { index: false, follow: true },
};

export default function SavedStoriesPage() {
  return (
    <section className="v2-saved-page container-news">
      <header><p>Your Courier</p><h1>Saved Stories</h1><span>Kept in this browser only. Clearing your browser’s data removes them.</span></header>
      <SavedStoriesLibrary />
    </section>
  );
}
