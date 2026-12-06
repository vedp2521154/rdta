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
    const initiallyPassed = firstChild.getBoundingClientRect().bottom <= 0;
    if (initiallyPassed) {
      setRevealed(true);
      return;
    }

    let observer: IntersectionObserver | null = null;
    let scrollFrame = 0;
    let hasRevealed = false;
    const reveal = () => {
      if (hasRevealed) return;
      hasRevealed = true;
      setRevealed(true);
      observer?.disconnect();
      window.removeEventListener("scroll", revealPassedSection);
    };
    const revealPassedSection = () => {
      if (scrollFrame) return;
      scrollFrame = window.requestAnimationFrame(() => {
        scrollFrame = 0;
        if (firstChild.getBoundingClientRect().bottom <= 0) reveal();
      });
    };

    observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry || (!entry.isIntersecting && entry.boundingClientRect.bottom > 0)) return;
        reveal();
      },
      // Reveal when a section enters view, or if a quick scroll skips past it.
      // Large lists can never reach a meaningful percentage threshold while only partly visible.
      { rootMargin: "0px 0px -56px 0px", threshold: 0 },
    );

    window.addEventListener("scroll", revealPassedSection, { passive: true });
    observer.observe(firstChild);
    return () => {
      if (scrollFrame) window.cancelAnimationFrame(scrollFrame);
      window.removeEventListener("scroll", revealPassedSection);
      observer?.disconnect();
    };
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
