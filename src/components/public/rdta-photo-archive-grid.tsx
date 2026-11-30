import Image from "next/image";
import { rdtaPhotoArchive } from "@/lib/content/rdta-photo-archive";

export function RdtaPhotoArchiveGrid() {
  return (
    <section aria-labelledby="rdta-photo-archive-title" className="rdta-photo-archive">
      <div className="rdta-photo-archive__heading">
        <div>
          <p className="eyebrow">From training to competition</p>
          <h2 id="rdta-photo-archive-title">Moments from the mat</h2>
          <p>Training, competition, recognition and community from across the RDTA photo archive.</p>
        </div>
      </div>
      <ul className="rdta-photo-archive__grid">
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
      </ul>
    </section>
  );
}
