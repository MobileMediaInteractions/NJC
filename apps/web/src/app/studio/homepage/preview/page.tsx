import { SitePlayerProvider } from "@/components/media/site-player";
import { HomeV3 } from "@/components/site-v3/home-v3";
import { getStudioUser } from "@/lib/auth";
import { loadHomePage } from "@/lib/home-page";
import { getSiteConfiguration, v3PresentationSchema } from "@/lib/site-settings";
import { canPublishStory } from "@/lib/story-workflow";

/** Draft homepage for the Studio frame. Renders the reader components with an unsaved arrangement. */
export default async function HomepagePreview({ searchParams }: { searchParams: Promise<{ draft?: string; at?: string }> }) {
  const viewer = await getStudioUser();
  if (!viewer || !canPublishStory(viewer.role)) return <p>Sign in to Studio to preview the homepage.</p>;
  const { draft, at } = await searchParams;
  const configuration = await getSiteConfiguration();
  let home = configuration.presentation.v3.home;
  if (draft) {
    let value: unknown = null;
    try { value = JSON.parse(draft); } catch { /* handled below */ }
    const parsed = v3PresentationSchema.shape.home.safeParse(value);
    if (!parsed.success) return <p>This arrangement is incomplete. Check the times and stories you chose.</p>;
    home = parsed.data;
  }
  const time = at ? new Date(at) : new Date();
  const next = { ...configuration, presentation: { ...configuration.presentation, v3: { ...configuration.presentation.v3, home } } };
  const data = await loadHomePage(next, Number.isNaN(time.getTime()) ? new Date() : time);
  return (
    <div className="public-design-root site-v3" data-site-design="v3" inert>
      <SitePlayerProvider><main><HomeV3 {...data} configuration={next} /></main></SitePlayerProvider>
    </div>
  );
}
