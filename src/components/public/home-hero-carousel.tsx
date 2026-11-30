"use client";

import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import type { RdtaArchivePhoto } from "@/lib/content/rdta-photo-archive";

export function HomeHeroCarousel({ photos }: { photos: readonly RdtaArchivePhoto[] }) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [slideDirection, setSlideDirection] = useState<"next" | "previous">("next");
  const [isEngaged, setIsEngaged] = useState(false);
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(false);
  const touchStartX = useRef<number | null>(null);
  const activePhoto = photos[activeIndex];

  const step = useCallback((direction: -1 | 1) => {
    setSlideDirection(direction > 0 ? "next" : "previous");
    setActiveIndex((current) => (current + direction + photos.length) % photos.length);
  }, [photos.length]);

  useEffect(() => {
    const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
    const updatePreference = () => setPrefersReducedMotion(preference.matches);
    updatePreference();
    preference.addEventListener("change", updatePreference);
    return () => preference.removeEventListener("change", updatePreference);
  }, []);

  useEffect(() => {
    if (photos.length < 2 || isEngaged || prefersReducedMotion) return;
    const timer = window.setInterval(() => step(1), 2000);
    return () => window.clearInterval(timer);
  }, [isEngaged, photos.length, prefersReducedMotion, step]);

  if (!activePhoto) return null;

  const onTouchEnd = (event: React.TouchEvent<HTMLElement>) => {
    const start = touchStartX.current;
    const end = event.changedTouches[0]?.clientX;
    touchStartX.current = null;
    if (start === null || end === undefined) return;
    const distance = end - start;
    if (Math.abs(distance) >= 48) step(distance > 0 ? -1 : 1);
  };

  const onBlurCapture = (event: React.FocusEvent<HTMLElement>) => {
    const nextTarget = event.relatedTarget;
    if (!(nextTarget instanceof Node) || !event.currentTarget.contains(nextTarget)) setIsEngaged(false);
  };

  return (
    <figure
      aria-label={`${activePhoto.title}, photo ${activeIndex + 1} of ${photos.length}`}
      aria-roledescription="carousel"
      className="home-hero__media home-hero-carousel"
      onBlurCapture={onBlurCapture}
      onFocusCapture={() => setIsEngaged(true)}
      onMouseEnter={() => setIsEngaged(true)}
      onMouseLeave={() => setIsEngaged(false)}
      onTouchEnd={onTouchEnd}
      onTouchStart={(event) => { touchStartX.current = event.changedTouches[0]?.clientX ?? null; }}
    >
      <div aria-live="off" className={`home-hero-carousel__slide is-${slideDirection}`} key={activePhoto.key}>
        <Image
          alt={activePhoto.photo.alt}
          className="home-hero__image"
          fill
          preload={activeIndex === 0}
          quality={95}
          sizes="(max-width: 900px) calc(100vw - 2rem), (max-width: 1440px) 48vw, 42rem"
          src={activePhoto.photo.src}
        />
      </div>
      <div aria-label="Photo navigation" className="home-hero-carousel__controls">
        <button aria-label="Previous photo" onClick={() => step(-1)} type="button">
          <svg aria-hidden="true" fill="none" viewBox="0 0 24 24"><path d="m15 18-6-6 6-6" /></svg>
        </button>
        <span aria-label={`Photo ${activeIndex + 1} of ${photos.length}`} className="home-hero-carousel__count">
          {String(activeIndex + 1).padStart(2, "0")} <span aria-hidden="true">/</span> {String(photos.length).padStart(2, "0")}
        </span>
        <button aria-label="Next photo" onClick={() => step(1)} type="button">
          <svg aria-hidden="true" fill="none" viewBox="0 0 24 24"><path d="m9 18 6-6-6-6" /></svg>
        </button>
      </div>
      <figcaption className="home-hero__photo-caption">
        <span><span className="home-hero__caption-kicker">{activePhoto.category}</span><strong>{activePhoto.title}</strong></span>
        <Link href="/gallery">Explore all photos <span aria-hidden="true">↗</span></Link>
      </figcaption>
    </figure>
  );
}
