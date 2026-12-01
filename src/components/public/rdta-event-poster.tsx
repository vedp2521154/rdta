import Image from "next/image";
import Link from "next/link";
import { Fragment } from "react";

const artworkSrc = "/images/rdta/events/bhagwan-birsa-munda-championship-2026-banner-v3.png";
const eventEnquiryPhones = [
  { display: "+91 97090 11760", dial: "+919709011760" },
  { display: "+91 79032 07189", dial: "+917903207189" },
  { display: "+91 78709 89487", dial: "+917870989487" },
] as const;
export const reportingDateFromText = (text: string) => text.match(/reporting\s+date\s*[:–-]\s*([^.;\n]+)/i)?.[1]?.trim() ?? "2 December 2026";

export function EventEnquiryPhoneLinks() {
  return <span className="rdta-event-contact-phones">{eventEnquiryPhones.map((phone, index) => <Fragment key={phone.dial}>
    {index > 0 ? <span aria-hidden="true">, </span> : null}
    <a aria-label={`Call ${phone.display}`} href={`tel:${phone.dial}`}>{phone.display}</a>
  </Fragment>)}</span>;
}

type BannerProps = {
  title: string;
  dateLabel: string;
  venue: string;
  reportingDate: string;
  href?: string;
  label?: string;
  headingLevel?: "h1" | "h2";
  variant?: "detail" | "gallery" | "home";
  directionsUrl?: string | null;
};

function ChampionshipBanner({ title, dateLabel, venue, reportingDate, href, label, headingLevel = "h2", variant = "gallery", directionsUrl }: BannerProps) {
  const Heading = headingLevel;
  return (
    <section aria-labelledby="rdta-championship-banner-title" className={`rdta-event-banner rdta-event-banner--${variant}`}>
      <div className="rdta-event-banner__art">
        <Image alt="" aria-hidden="true" className="rdta-event-banner__image" fill sizes="(max-width: 900px) 100vw, (max-width: 1300px) 94vw, 78rem" src={artworkSrc} />
        <span className="rdta-event-banner__shade" />
        <div className="rdta-event-banner__art-copy">
          <p className="rdta-event-banner__tribute">Jai Jharkhand <span aria-hidden="true">·</span><br />Jai Bhagwan Birsa Munda</p>
          <p className="rdta-event-banner__motto">Discipline Builds Stronger Tomorrow</p>
        </div>
      </div>
      <div className="rdta-event-banner__copy">
        <p className="rdta-event-banner__eyebrow">{label ?? "Upcoming · Open National Taekwondo Championship"}</p>
        <p className="rdta-event-banner__organiser">Taekwondo Federation of India <span aria-hidden="true">·</span> Under TFI Dhanbad</p>
        <Heading className="rdta-event-banner__title" id="rdta-championship-banner-title">{title}</Heading>
        <dl className="rdta-event-banner__facts">
          <div><dt>Championship dates</dt><dd>{dateLabel}</dd></div>
          <div className="rdta-event-banner__venue"><dt>Venue</dt><dd>{venue}{directionsUrl ? <> <a href={directionsUrl} rel="noopener noreferrer" target="_blank">Directions <span aria-hidden="true">↗</span></a></> : null}</dd></div>
          <div><dt>Reporting date</dt><dd>{reportingDate}</dd></div>
        </dl>
        {href ? <div className="rdta-event-banner__actions">
          <div className="rdta-event-banner__contact">
            <span>Event enquiries</span>
            <div className="rdta-event-banner__phones">
              <EventEnquiryPhoneLinks />
            </div>
          </div>
          {href ? <Link className="rdta-event-banner__link" href={href}>View event details <span aria-hidden="true">→</span></Link> : null}
        </div> : null}
      </div>
    </section>
  );
}

export function RdtaEventPosterFigure({ title, dateLabel, venue, reportingDate, eventState, directionsUrl }: BannerProps & { eventState: string }) {
  return <ChampionshipBanner title={title} dateLabel={dateLabel} venue={venue} reportingDate={reportingDate} label={`${eventState} · Open National Taekwondo Championship`} headingLevel="h1" variant="detail" directionsUrl={directionsUrl} />;
}

export function RdtaEventPosterFeature({ title, summary, href, dateLabel, venue, variant = "gallery" }: { title: string; summary: string; href: string; dateLabel: string; venue: string; variant?: "gallery" | "home" }) {
  return <ChampionshipBanner title={title} dateLabel={dateLabel} venue={venue} reportingDate={reportingDateFromText(summary)} href={href} label={variant === "home" ? "Upcoming event" : "Championship feature"} variant={variant} />;
}
