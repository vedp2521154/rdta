import Image from "next/image";
import { rdtaPhotoArchive } from "@/lib/content/rdta-photo-archive";

export function RdtaPhotoArchiveGrid({ mapUrl }: { mapUrl: string }) {
  return (
    <section aria-labelledby="rdta-photo-archive-title" className="rdta-photo-archive" id="gallery-archive">
      <div className="rdta-photo-archive__heading">
        <div>
          <p className="eyebrow">From training to competition</p>
          <h2 id="rdta-photo-archive-title">The RDTA photo archive</h2>
          <p>People, progress and shared wins from across the association.</p>
        </div>
        <p className="rdta-photo-archive__count"><strong>{String(rdtaPhotoArchive.length).padStart(2, "0")}</strong><span>selected moments</span></p>
      </div>
      <ul aria-label="Selected moments from the RDTA photo archive" className="rdta-photo-archive__grid">
        {rdtaPhotoArchive.map((item) => (
          <li className="rdta-photo-archive__item" key={item.key}>
            <figure>
              <div className="rdta-photo-archive__image">
                <Image alt={item.photo.alt} fill quality={92} sizes="(max-width: 640px) 100vw, (max-width: 1000px) 50vw, 25vw" src={item.photo.src} />
                <span className="rdta-photo-archive__category">{item.category}</span>
              </div>
              <figcaption>{item.title}</figcaption>
            </figure>
          </li>
        ))}
        <li className="rdta-photo-archive__item rdta-photo-archive__item--maps">
          <a className="rdta-photo-archive__maps-card" href={mapUrl} rel="noopener noreferrer" target="_blank">
            <span aria-hidden="true" className="rdta-photo-archive__maps-plus">
              <svg fill="none" viewBox="0 0 24 24"><path d="M12 5v14M5 12h14" /></svg>
            </span>
            <span className="rdta-photo-archive__maps-kicker">Find more moments</span>
            <strong>Explore more photos on Google Maps</strong>
            <span className="rdta-photo-archive__maps-link">Visit the RDTA location <span aria-hidden="true">↗</span></span>
            <span className="sr-only"> (opens in a new tab)</span>
          </a>
        </li>
      </ul>
    </section>
  );
}
