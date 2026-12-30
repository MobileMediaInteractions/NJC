import Image from "@/components/njc-plus/plus-image";
import { njcPlusAssets } from "@/lib/njc-plus-assets";

/** The dial with no programme tuned in: the same stage, needle and scale NJC+ always opens with. */
export function EmptyStage({ staff = false, children }: { staff?: boolean; children?: React.ReactNode }) {
  return (
    <section className="dial is-empty" aria-labelledby="plus-empty">
      <div className="dial__art" aria-hidden="true"><Image src={njcPlusAssets.signalField} alt="" fill sizes="(min-width: 60rem) 72vw, 100vw" priority data-on /></div>
      <div className="dial__copy">
        <h1 id="plus-empty" className="plus-title" data-length="medium">Nothing is showing yet</h1>
        <p className="dial__summary">{staff ? "Publish a title in NJC+ Studio, or list one as coming soon, and it will appear here." : "The first NJC+ titles are still being made. Check back soon."}</p>
        {children ? <div className="dial__actions">{children}</div> : null}
      </div>
      <div className="dial__scale" aria-hidden="true" />
    </section>
  );
}
