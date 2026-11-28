import Image from "next/image";
import type { PublishedPhoto } from "@/lib/data/public/media";

export function PublishedPhotoFigure({ photo }: { photo: PublishedPhoto }) {
  return (
    <figure className="published-photo">
      <Image alt={photo.alt} className="summary-item__photo" src={photo.src} width={960} height={640} unoptimized />
      {photo.caption && <figcaption>{photo.caption}</figcaption>}
    </figure>
  );
}
