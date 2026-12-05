"use client";

import Image from "next/image";
import Link from "next/link";
import { useRef, useState } from "react";
import { PublicReveal } from "@/components/public/public-reveal";
import { EventEnquiryPhoneLinks } from "@/components/public/rdta-event-poster";

type HomeEvent = {
  id: string;
  title: string;
  summary: string;
  dateLabel: string;
  venue: string;
  href: string;
  imageSrc: string | null;
  isChampionship: boolean;
  status: string;
};

function EventArtwork({ event }: { event: HomeEvent }) {
  const [failed, setFailed] = useState(false);
  if (!event.imageSrc || failed) {
    return (
      <div aria-hidden="true" className="home-upcoming-events__artwork home-upcoming-events__artwork--fallback">
        <svg fill="none" viewBox="0 0 48 48"><rect height="34" rx="4" width="36" x="6" y="8" /><path d="M32 4v8M16 4v8M6 18h36M15 26h6M15 33h17" /></svg>
        <span>RDTA events</span>
      </div>
    );
  }

  return (
    <div className={`home-upcoming-events__artwork${event.isChampionship ? " home-upcoming-events__artwork--championship" : ""}`}>
      <Image alt="" fill onError={() => setFailed(true)} sizes="(max-width: 680px) calc(100vw - 3rem), 15rem" src={event.imageSrc} />
      {event.isChampionship ? (
        <div className="home-upcoming-events__slogans">
          <p className="home-upcoming-events__tribute">Jai Jharkhand, Jai Bhagwan Birsa Munda</p>
          <p className="home-upcoming-events__motto"><span>Discipline Builds</span><span>Stronger Tomorrow</span></p>
        </div>
      ) : null}
    </div>
  );
}

export function HomeUpcomingEventsCarousel({ events }: { events: HomeEvent[] }) {
  const [selectedIndex, setSelectedIndex] = useState(0);
  const touchStartX = useRef<number | null>(null);
  if (!events.length) return null;

  const activeIndex = Math.min(selectedIndex, events.length - 1);
  const event = events[activeIndex];
  const canNavigate = events.length > 1;
  const move = (direction: -1 | 1) => setSelectedIndex((current) => Math.max(0, Math.min(events.length - 1, current + direction)));

  return (
    <section aria-labelledby="home-upcoming-events-title" className="home-upcoming-events">
      <PublicReveal>
        <header className="home-upcoming-events__header">
          <div>
            <p className="eyebrow">On the calendar</p>
            <h2 id="home-upcoming-events-title">Upcoming &amp; ongoing events</h2>
          </div>
          <div className="home-upcoming-events__header-actions">
            <Link className="home-upcoming-events__all" href="/events">All events <span aria-hidden="true">→</span></Link>
            {canNavigate ? (
              <div aria-label="Event navigation" className="home-upcoming-events__arrows">
                <button aria-label="Previous event" disabled={activeIndex === 0} onClick={() => move(-1)} type="button">
                  <svg aria-hidden="true" fill="none" viewBox="0 0 24 24"><path d="m15 18-6-6 6-6" /></svg>
                </button>
                <button aria-label="Next event" disabled={activeIndex === events.length - 1} onClick={() => move(1)} type="button">
                  <svg aria-hidden="true" fill="none" viewBox="0 0 24 24"><path d="m9 18 6-6-6-6" /></svg>
                </button>
              </div>
            ) : null}
          </div>
        </header>
      </PublicReveal>
      <p aria-live="polite" className="sr-only">Showing event {activeIndex + 1} of {events.length}: {event.title}</p>

      <PublicReveal><div
        aria-label={`Event ${activeIndex + 1} of ${events.length}`}
        aria-roledescription="slide"
        className="home-upcoming-events__slide"
        onKeyDown={(keyboardEvent) => {
          if (keyboardEvent.key === "ArrowLeft" && activeIndex > 0) { keyboardEvent.preventDefault(); move(-1); }
          if (keyboardEvent.key === "ArrowRight" && activeIndex < events.length - 1) { keyboardEvent.preventDefault(); move(1); }
        }}
        onTouchEnd={(touchEvent) => {
          const startX = touchStartX.current;
          const endX = touchEvent.changedTouches[0]?.clientX;
          touchStartX.current = null;
          if (startX === null || endX === undefined) return;
          const distance = endX - startX;
          if (distance <= -48) move(1);
          if (distance >= 48) move(-1);
        }}
        onTouchStart={(touchEvent) => { touchStartX.current = touchEvent.changedTouches[0]?.clientX ?? null; }}
        role="group"
        tabIndex={0}
      >
        <article className="home-upcoming-events__card" key={event.id}>
          <EventArtwork event={event} />
          <div className="home-upcoming-events__content">
            <div className="home-upcoming-events__date-row">
              <span className={`home-upcoming-events__badge${event.status === "Ongoing" ? " home-upcoming-events__badge--ongoing" : event.status.startsWith("Started") ? " home-upcoming-events__badge--started" : ""}`}>{event.status}</span>
              <span className="home-upcoming-events__date">{event.dateLabel}</span>
            </div>
            <h3>{event.title}</h3>
            {event.summary ? <p className="home-upcoming-events__summary">{event.summary}</p> : null}
            {event.venue ? <p className="home-upcoming-events__venue"><svg aria-hidden="true" fill="none" viewBox="0 0 24 24"><path d="M20 10c0 5-8 11-8 11S4 15 4 10a8 8 0 1 1 16 0Z" /><circle cx="12" cy="10" r="2.5" /></svg>{event.venue}</p> : null}
            <div className="home-upcoming-events__footer">
              <Link className="home-upcoming-events__details-link" href={event.href}>Event details <span aria-hidden="true">→</span></Link>
              {event.isChampionship ? <p className="home-upcoming-events__contact"><span>Enquiries</span><EventEnquiryPhoneLinks /></p> : null}
            </div>
          </div>
        </article>
      </div></PublicReveal>

      {canNavigate ? (
        <nav aria-label="Choose an event" className="home-upcoming-events__pagination">
          {events.map((item, index) => (
            <button aria-current={index === activeIndex ? "true" : undefined} aria-label={`Show ${item.title}`} className={index === activeIndex ? "is-active" : undefined} key={item.id} onClick={() => setSelectedIndex(index)} type="button" />
          ))}
        </nav>
      ) : null}
    </section>
  );
}
