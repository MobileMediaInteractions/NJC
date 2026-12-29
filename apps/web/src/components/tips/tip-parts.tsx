import Link from "next/link";
import { tipCategories } from "@/lib/newsroom-tips";
import type { PublicTip } from "@/lib/published-tips";
import { siteConfig } from "@/lib/site";
import { linkName, withLinks } from "@/lib/tip-text";

const day = new Intl.DateTimeFormat("en-US", { dateStyle: "long", timeZone: siteConfig.timezone });
const kind = (value: string) => value === "other" ? null : tipCategories.find(([id]) => id === value)?.[1];
export function TipMeta({ tip }: { tip: PublicTip }) { return <p className="tip__meta"><time dateTime={tip.publishedAt}>{day.format(new Date(tip.publishedAt))}</time>{kind(tip.category) ? <span>{kind(tip.category)}</span> : null}</p>; }
export function TipBody({ tip }: { tip: PublicTip }) {
  return <>{tip.images.length ? <ul className={`tip__pictures${tip.images.length > 1 ? " has-several" : ""}`}>{tip.images.map((image) => <li key={image.url}>
    {/* These live on other people's sites, so they load as they are and without telling that site which page asked. */}
    {/* eslint-disable-next-line @next/next/no-img-element */}
    <img src={image.url} alt={image.alt} loading="lazy" referrerPolicy="no-referrer" /></li>)}</ul> : null}
    {tip.body ? <div className="tip__text">{tip.body.split(/\n{2,}/).map((paragraph, index) => <p key={index}>{withLinks(paragraph).map((part, at) => part.href ? <a key={at} href={part.href} rel="nofollow ugc noopener noreferrer" target="_blank">{part.text}</a> : part.text)}</p>)}</div> : null}
    {tip.links.length ? <section className="tip__links"><h2>Links</h2><ul>{tip.links.map((url) => <li key={url}><a href={url} rel="nofollow ugc noopener noreferrer" target="_blank">{linkName(url)}</a></li>)}</ul></section> : null}</>;
}
export function TipList({ tips }: { tips: PublicTip[] }) {
  return tips.length ? <section className="tip-list" aria-labelledby="published-tips"><h2 id="published-tips">Tips from readers</h2><p>Sent in by readers and published by our editors. These aren’t Courier reports.</p><ul>{tips.map((tip) => <li key={tip.slug}><div><h3><Link href={`/tips/${tip.slug}`}>{tip.headline}</Link></h3><TipMeta tip={tip} />{tip.body ? <p className="tip-list__words">{tip.body}</p> : null}</div>
    {/* eslint-disable-next-line @next/next/no-img-element */}
    {tip.images[0] ? <img src={tip.images[0].url} alt={tip.images[0].alt} loading="lazy" referrerPolicy="no-referrer" /> : null}</li>)}</ul></section> : null;
}
