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
      <section className="module-next-step">
        <div><p className="eyebrow">A useful next step</p><h2>Looking for local training information?</h2><p>Browse club information or get in touch with the association.</p></div>
        <div className="module-next-step__links"><Link className="text-link" href="/clubs">Find a club <span aria-hidden="true">→</span></Link><Link className="text-link" href="/contact">Contact <span aria-hidden="true">→</span></Link></div>
      </section>
    </PageMain>
  );
}
