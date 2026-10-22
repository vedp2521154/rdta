"use client";

export default function AdminError({ reset }: { reset: () => void }) {
  return <section className="editorial-page" role="alert"><h1>Staff information could not be loaded</h1><p>Your operation has not been confirmed. Reload the current record before retrying a save or publication.</p><button className="button-secondary" onClick={reset}>Retry loading</button><p><a href="/admin">Return to dashboard</a></p></section>;
}
