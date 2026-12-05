import { PublicReveal } from "@/components/public/public-reveal";
import Image from "next/image";
import Link from "next/link";

type HomePhoto = {
  key: string;
  title: string;
  photo: { src: string; alt: string };
};

export function HomePhotoRail({ photos }: { photos: readonly HomePhoto[] }) {
  const shouldScroll = photos.length > 1;

  if (photos.length === 0) return null;

  const renderPhotos = (copy = false) => (
    <ul aria-hidden={copy || undefined} className="home-photo-rail__group">
      {photos.map((item) => (
        <li className="home-photo-rail__item" key={item.key}>
          <figure className="home-photo-rail__card">
            <div className="home-photo-rail__image">
              <Image
                alt={item.photo.alt}
                fill
                quality={92}
                sizes="(max-width: 640px) 78vw, (max-width: 1000px) 38vw, 24vw"
                src={item.photo.src}
              />
            </div>
            <figcaption>{item.title}</figcaption>
          </figure>
        </li>
      ))}
    </ul>
  );

  return (
    <section aria-labelledby="home-photo-rail-title" aria-roledescription="carousel" className="home-photo-rail">
      <PublicReveal>
        <div className="home-photo-rail__heading">
          <div>
            <p className="eyebrow">RDTA photo archive</p>
            <h2 id="home-photo-rail-title">Moments from the Mat</h2>
          </div>
          <div className="home-photo-rail__controls">
            <Link className="home-photo-rail__link" href="/gallery">View all photos <span aria-hidden="true">→</span></Link>
          </div>
        </div>
      </PublicReveal>
      <PublicReveal>
        <div aria-live="off" className="home-photo-rail__viewport">
          <div className={`home-photo-rail__track${shouldScroll ? " is-moving" : ""}`}>
            {renderPhotos()}
            {shouldScroll ? renderPhotos(true) : null}
          </div>
        </div>
      </PublicReveal>
    </section>
  );
}
