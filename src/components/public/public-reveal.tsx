"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";

export function PublicReveal({ children, className }: { children: ReactNode; className?: string }) {
  const wrapperRef = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(false);
  const [revealed, setRevealed] = useState(false);

  useEffect(() => {
    const firstChild = wrapperRef.current?.firstElementChild;
    if (
      !(firstChild instanceof HTMLElement) ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches ||
      !("IntersectionObserver" in window)
    ) {
      return;
    }

    setActive(true);
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry?.isIntersecting) return;
        setRevealed(true);
        observer.disconnect();
      },
      // Reveal when any part of the section enters the viewport. Large lists
      // can never reach a meaningful percentage threshold while only partly visible.
      { rootMargin: "0px 0px -56px 0px", threshold: 0 },
    );

    observer.observe(firstChild);
    return () => observer.disconnect();
  }, []);

  return (
    <div
      className={`public-reveal${className ? ` ${className}` : ""}`}
      data-public-reveal-active={active ? "true" : undefined}
      data-public-revealed={revealed ? "true" : undefined}
      ref={wrapperRef}
    >
      {children}
    </div>
  );
}
