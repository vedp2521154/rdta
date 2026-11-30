"use client";

import Link from "next/link";
import { useState } from "react";

export type AdminContentSection = {
  title: string;
  description: string;
  manage: string;
  manageLabel: string;
  add?: string;
  addLabel?: string;
};

export function AdminContentDirectory({ sections }: { sections: AdminContentSection[] }) {
  const [query, setQuery] = useState("");
  const normalizedQuery = query.trim().toLowerCase();
  const visibleSections = normalizedQuery ? sections.filter((section) => [
      section.title,
      section.description,
      section.manageLabel,
      section.addLabel ?? "",
    ].join(" ").toLowerCase().includes(normalizedQuery)) : sections;

  return <div className="admin-content-directory">
    <label className="admin-directory-search" htmlFor="admin-section-search">
      <span>Find a section</span>
      <span className="admin-directory-search__control">
        <svg aria-hidden="true" viewBox="0 0 24 24"><circle cx="10.8" cy="10.8" r="6.8" /><path d="m16 16 5 5" /></svg>
        <input autoComplete="off" id="admin-section-search" onChange={(event) => setQuery(event.currentTarget.value)} placeholder="Search clubs, events, contact details…" type="search" value={query} />
      </span>
    </label>
    <p aria-live="polite" className="admin-directory-count" role="status">{visibleSections.length} section{visibleSections.length === 1 ? "" : "s"} {query.trim() ? "match your search" : "available"}</p>
    {visibleSections.length ? <div className="admin-content-grid">
      {visibleSections.map((section) => {
        const number = String(sections.indexOf(section) + 1).padStart(2, "0");
        return <article className="admin-content-card" key={section.title}>
          <span aria-hidden="true" className="admin-content-card__index">{number}</span>
          <h2>{section.title}</h2>
          <p>{section.description}</p>
          <div className="admin-content-card__actions">
            <Link className="button-secondary" href={section.manage}>{section.manageLabel} <span aria-hidden="true">→</span></Link>
            {section.add && <Link className="text-link" href={section.add}>+ {section.addLabel}</Link>}
          </div>
        </article>;
      })}
    </div> : <div className="admin-directory-empty"><strong>No sections found</strong><p>Try another term, such as “club”, “photos” or “contact”.</p><button className="button-secondary" onClick={() => setQuery("")} type="button">Clear search</button></div>}
  </div>;
}
