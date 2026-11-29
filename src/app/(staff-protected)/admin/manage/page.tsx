import type { Metadata } from "next";
import Link from "next/link";
import { requireStaffCapability } from "@/lib/auth/staff-context";

export const metadata: Metadata = { title: "Manage website content" };

const sections = [
  { title: "Website pages", description: "Edit the association name, home page details, about text, history, contact information, links, address and privacy text.", manage: "/admin/settings", manageLabel: "Edit website pages" },
  { title: "Clubs", description: "Create club listings, edit club details and check each club's public status.", manage: "/admin/clubs", manageLabel: "Manage clubs", add: "/admin/content/clubs/new", addLabel: "Add a club" },
  { title: "Club updates", description: "Review draft changes and publish verified updates to approved club pages.", manage: "/admin/content", manageLabel: "Review club updates" },
  { title: "Events", description: "Add events, update existing information and publish association activity.", manage: "/admin/events", manageLabel: "Manage events", add: "/admin/events/new", addLabel: "Add an event" },
  { title: "Notices", description: "Publish announcements and keep public notices up to date.", manage: "/admin/notices", manageLabel: "Manage notices", add: "/admin/notices/new", addLabel: "Add a notice" },
  { title: "Achievements", description: "Add competition results and edit achievement records shown on the website.", manage: "/admin/achievements", manageLabel: "Manage achievements", add: "/admin/achievements/new", addLabel: "Add an achievement" },
  { title: "Gallery", description: "Upload and manage approved event photographs.", manage: "/admin/media", manageLabel: "Manage photos and upload" },
  { title: "Locations", description: "Add or edit the Ranchi areas used by club listings.", manage: "/admin/localities", manageLabel: "Manage locations", add: "/admin/localities", addLabel: "Add a location" },
];

export default async function AdminContentManagerPage() {
  await requireStaffCapability("content:draft");
  return <section className="admin-content-page" aria-labelledby="manage-content-title">
    <p className="eyebrow">Content manager</p>
    <h1 id="manage-content-title">Manage website content</h1>
    <p className="intro-copy">Choose a section to edit existing information or add something new. Drafts stay private until you publish them.</p>
    <p className="editorial-back"><Link href="/admin">← Dashboard</Link></p>
    <div className="admin-content-grid">
      {sections.map((section) => <article className="admin-content-card" key={section.title}>
        <h2>{section.title}</h2>
        <p>{section.description}</p>
        <div className="admin-content-card__actions">
          <Link className="button-secondary" href={section.manage}>{section.manageLabel}</Link>
          {section.add && <Link className="text-link" href={section.add}>+ {section.addLabel}</Link>}
        </div>
      </article>)}
    </div>
  </section>;
}
