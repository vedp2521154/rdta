"use client";

export default function PublicError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="page-container error-page">
      <span aria-hidden="true" className="content-state__marker" />
      <h1>We couldn’t load this page</h1>
      <p>Please try again. If you need help finding a training location, open the club directory or contact page.</p>
      <div className="action-row"><button className="button-primary" onClick={() => reset()} type="button">Try again</button><a className="button-secondary" href="/contact">Contact</a></div>
    </div>
  );
}
