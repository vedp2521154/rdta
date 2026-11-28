import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AuthPage } from "@/components/auth/auth-page";

export const metadata: Metadata = {
  title: "Admin interface preview",
  robots: { index: false, follow: false },
};

const sections = [
  { title: "Dashboard", description: "An overview of staff work and pending content." },
  { title: "Clubs", description: "Review club information and directory records." },
  { title: "Events and notices", description: "Prepare updates for review and publication." },
  { title: "Achievements", description: "Maintain verified results and achievement records." },
  { title: "Site settings", description: "Maintain approved association details and public copy." },
  { title: "Staff access", description: "Review access for provisioned staff accounts." },
];

export default function AdminPreviewPage() {
  if (process.env.NODE_ENV !== "development") notFound();

  return (
    <AuthPage backHref="/admin/login" backLabel="Back to staff sign in" title="Admin interface preview">
      <p className="form-message" data-kind="warning" role="status">
        Read-only preview for local development. This does not sign you in, load private records,
        or enable any admin actions. Real staff access requires an active Convex staff role and a device passkey.
      </p>
      <div aria-label="Staff dashboard sections" className="admin-preview-grid">
        {sections.map((section) => (
          <article className="admin-preview-card" key={section.title}>
            <p className="eyebrow">Staff area</p>
            <h2>{section.title}</h2>
            <p>{section.description}</p>
          </article>
        ))}
      </div>
    </AuthPage>
  );
}
