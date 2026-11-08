import Link from "next/link";
import type { PublicCollection } from "@/lib/data/public/public-content";
import { getPublicCollection } from "@/lib/data/public/public-content";
import { Breadcrumb, CollectionView, PageIntro, PageMain } from "@/components/public/public-page";

type ModuleCopy = {
  current: string;
  eyebrow: string;
  title: string;
  description: string;
  emptyTitle: string;
  emptyCopy: string;
  photoSources?: { label: string; href: string }[];
};

export async function ModuleLanding({
  collection,
  copy,
}: {
  collection: PublicCollection;
  copy: ModuleCopy;
}) {
  const result = await getPublicCollection(collection);
  return (
    <PageMain>
      <Breadcrumb current={copy.current} />
      <PageIntro eyebrow={copy.eyebrow} title={copy.title} description={copy.description} />
      <div className="module-content">
        <CollectionView result={result} collection={collection} emptyTitle={copy.emptyTitle} emptyCopy={copy.emptyCopy} />
      </div>
      {copy.photoSources?.length ? (
        <section aria-labelledby="external-photo-sources-title" className="module-next-step">
          <div>
            <p className="eyebrow">Original photo sources</p>
            <h2 id="external-photo-sources-title">View the location photos on Google Maps</h2>
            <p>These links open the original Google Maps profiles, where their current photo galleries are hosted.</p>
          </div>
          <div className="module-next-step__links">
            {copy.photoSources.map((source) => (
              <a className="text-link" href={source.href} key={source.href} rel="noopener noreferrer" target="_blank">
                {source.label}<span aria-hidden="true"> ↗</span><span className="sr-only"> (opens in a new tab)</span>
              </a>
            ))}
          </div>
        </section>
      ) : null}
      <section className="module-next-step">
        <div><p className="eyebrow">A useful next step</p><h2>Looking for local training information?</h2><p>Browse club information or get in touch with the association.</p></div>
        <div className="module-next-step__links"><Link className="text-link" href="/clubs">Find a club <span aria-hidden="true">→</span></Link><Link className="text-link" href="/contact">Contact <span aria-hidden="true">→</span></Link></div>
      </section>
    </PageMain>
  );
}
