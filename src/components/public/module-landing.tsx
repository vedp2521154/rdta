import Link from "next/link";
import type { ReactNode } from "react";
import type { getPublicGallery } from "@/lib/data/public/public-content";
import { Breadcrumb, CollectionView, PageIntro, PageMain } from "@/components/public/public-page";

type ModuleCopy = {
  current: string;
  eyebrow: string;
  title: string;
  description: string;
  emptyTitle: string;
  emptyCopy: string;
  sources?: { title: string; description?: string; links: { label: string; href: string; internal?: boolean }[] }[];
};

export function ModuleLanding({
  gallery,
  copy,
  page = 1,
  afterGallery,
}: {
  gallery: Awaited<ReturnType<typeof getPublicGallery>>;
  copy: ModuleCopy;
  page?: number;
  afterGallery?: ReactNode;
}) {
  return (
    <PageMain>
      <Breadcrumb current={copy.current} />
      <PageIntro eyebrow={copy.eyebrow} title={copy.title} description={copy.description} />
      <div className="module-content">
        <CollectionView result={gallery} collection="gallery" emptyTitle={copy.emptyTitle} emptyCopy={copy.emptyCopy} />
        {(page > 1 || gallery.hasNext) && (
          <nav aria-label="Gallery pages" className="activity-pagination">
            {page > 1 && <Link href={page === 2 ? "/gallery" : `/gallery?page=${page - 1}`}>Previous</Link>}
            {gallery.hasNext && <Link href={`/gallery?page=${page + 1}`}>Next</Link>}
          </nav>
        )}
      </div>
      {afterGallery}
      {copy.sources?.map((source, index) => (
        <section key={source.title} aria-labelledby={`module-source-${index}`} className="module-next-step">
          <div>
            <h2 id={`module-source-${index}`}>{source.title}</h2>
            {source.description && <p>{source.description}</p>}
          </div>
          <div className="module-next-step__links">
            {source.links.map((link) => link.internal ? (
              <Link className="text-link" href={link.href} key={link.href}>
                {link.label}<span aria-hidden="true"> →</span>
              </Link>
            ) : (
              <a className="text-link" href={link.href} key={link.href} rel="noopener noreferrer" target="_blank">
                {link.label}<span aria-hidden="true"> ↗</span><span className="sr-only"> (opens in a new tab)</span>
              </a>
            ))}
          </div>
        </section>
      ))}
      <section className="module-next-step">
        <div><h2>Find local training</h2></div>
        <div className="module-next-step__links"><Link className="text-link" href="/clubs">Find a club <span aria-hidden="true">→</span></Link><Link className="text-link" href="/contact">Contact <span aria-hidden="true">→</span></Link></div>
      </section>
    </PageMain>
  );
}
