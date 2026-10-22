import Link from "next/link";

export default function StaffNotFound() {
  return <section className="editorial-page">
    <p className="eyebrow">Staff area</p>
    <h1>This record isn’t available.</h1>
    <p>Return to the dashboard or revision list to find an available record.</p>
    <div className="action-row"><Link className="button-primary" href="/admin">Dashboard</Link><Link className="button-secondary" href="/admin/content">Revisions</Link></div>
  </section>;
}
