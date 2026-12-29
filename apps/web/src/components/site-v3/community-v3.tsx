import Link from "next/link";
import { CommunityEventForm } from "@/components/community-event-form";
import { communityCategories } from "@/lib/community";
import { formatCommunityDate } from "@/lib/community-date-format";
import { communityBulletinPath, type PublicCommunityBulletin } from "@/lib/community-public-model";

export function CommunityV3({ events, connected, timezone, shortName }: { events: PublicCommunityBulletin[]; connected: boolean; timezone: string; shortName: string }) {
  return (
    <div className="v3-page v3-bulletin">
      <header><h1>In the community</h1><p>Events and notices from around Middlesex County. Our staff reviews every listing before it appears. <a href="#submit-event">Add yours</a></p></header>
      {events.length ? <ul className="v3-bulletin__list">{events.map((event) => (
        <li key={event.id}>
          <p className="v3-bulletin__when">{event.startsAt ? <time dateTime={new Date(event.startsAt).toISOString()}>{formatCommunityDate(event.startsAt, timezone)}</time> : "Ongoing"}</p>
          <div><h2><Link href={communityBulletinPath(event.slug)}>{event.title}</Link></h2><p>{event.description}</p></div>
          <p className="v3-bulletin__where">{[event.venue, event.city].filter(Boolean).join(", ")}<span>{communityCategories.find(([value]) => value === event.category)?.[1] ?? "Community"}</span></p>
        </li>
      ))}</ul> : <div className="v3-empty"><h2>{connected ? "Nothing is listed right now" : "Listings aren’t available right now"}</h2><p>{connected ? <>Know about something neighbors should hear about? <a href="#submit-event">Send it to us</a>.</> : "Please try again in a few minutes."}</p></div>}
      <section id="submit-event" className="v3-bulletin__send">
        <div><h2>Add an event</h2><p>An editor checks each listing and may contact you before it’s published. Please don’t include private or sensitive information.</p><p>A listing isn’t an endorsement by {shortName}.</p></div>
        <CommunityEventForm />
      </section>
    </div>
  );
}
