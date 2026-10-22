import Link from "next/link";

export function NotFoundContent() {
  return <div className="page-container not-found-page">
    <p className="eyebrow">Page not found</p>
    <h1>This page isn’t here.</h1>
    <p>Try the home page or browse available club information.</p>
    <div className="action-row"><Link className="button-primary" href="/">Go to home</Link><Link className="button-secondary" href="/clubs">Find a club</Link></div>
  </div>;
}
