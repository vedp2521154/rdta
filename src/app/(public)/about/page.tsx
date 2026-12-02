import Link from "next/link";
import Image from "next/image";
import { Breadcrumb, ContentState, PageIntro, PageMain, PageSection } from "@/components/public/public-page";
import { getPublicSiteProfile } from "@/lib/data/public/public-content";
import { publicMetadata } from "@/lib/seo/metadata";
import { rdtaPhotoArchive } from "@/lib/content/rdta-photo-archive";

export const metadata = publicMetadata(
  "/about",
  "About RDTA",
  "Learn about the Ranchi District Taekwondo Association, its role and public taekwondo information for Ranchi, Jharkhand.",
);

function ApprovedText({ title, value }: { title: string; value: string }) {
  return <section className="approved-copy"><h3>{title}</h3>{value.split(/(?:\r?\n){2,}/).map((part, index) => <p key={`${title}-${index}`}>{part.trim()}</p>)}</section>;
}

function AboutPhotoStory() {
  const lead = rdtaPhotoArchive[1];
  const training = rdtaPhotoArchive[6];
  const recognition = rdtaPhotoArchive[12];

  return (
    <section aria-labelledby="about-photo-story-title" className="about-photo-story">
      <div className="about-photo-story__copy">
        <p className="eyebrow">Inside RDTA</p>
        <h2 id="about-photo-story-title">Discipline on the mat. Growth beyond it.</h2>
        <p>Explore the people, practice and shared moments that make up taekwondo life in Ranchi.</p>
        <Link className="text-link" href="/gallery">Explore the photo archive <span aria-hidden="true">→</span></Link>
      </div>
      <div className="about-photo-story__visual">
        <figure className="about-photo-story__photo about-photo-story__photo--lead">
          <Image alt={lead.photo.alt} fill quality={92} sizes="(max-width: 900px) 88vw, 45vw" src={lead.photo.src} />
          <figcaption>{lead.title}</figcaption>
        </figure>
        <figure className="about-photo-story__photo about-photo-story__photo--training">
          <Image alt={training.photo.alt} fill quality={92} sizes="(max-width: 900px) 42vw, 20vw" src={training.photo.src} />
          <figcaption>{training.title}</figcaption>
        </figure>
        <figure className="about-photo-story__photo about-photo-story__photo--recognition">
          <Image alt={recognition.photo.alt} fill quality={92} sizes="(max-width: 900px) 42vw, 20vw" src={recognition.photo.src} />
          <figcaption>{recognition.title}</figcaption>
        </figure>
        <span aria-hidden="true" className="about-photo-story__stamp">Ranchi · Jharkhand</span>
      </div>
    </section>
  );
}

function FounderProfile({ name, role, vision }: { name: string; role: string; vision: string }) {
  return (
    <section aria-labelledby="about-founder-title" className="about-founder">
      <figure className="about-founder__portrait">
        <Image
          alt={`${name}, ${role} of Ranchi District Taekwondo Association`}
          fill
          quality={92}
          sizes="(max-width: 900px) 88vw, 30vw"
          src="/images/rdta/mithlesh-kumar-singh.jpg"
        />
      </figure>
      <div className="about-founder__copy">
        <p className="eyebrow">Association leadership</p>
        <h2 id="about-founder-title">{name}</h2>
        <p className="about-founder__role">{role} · Ranchi District Taekwondo Association</p>
        <div className="about-founder__vision">
          <p className="eyebrow">A vision for the sport</p>
          <p>{vision}</p>
        </div>
      </div>
    </section>
  );
}

export default async function AboutPage() {
  const result = await getPublicSiteProfile();
  const profile = result.status === "available" ? result.profile : null;
  const hasApprovedProfile = Boolean(profile?.about || profile?.mission || profile?.history || profile?.affiliationWording);

  return (
    <PageMain>
      <Breadcrumb current="About" />
      <PageIntro eyebrow="Ranchi, Jharkhand" title="About the association" description="The public profile for Ranchi District Taekwondo Association." />
      <AboutPhotoStory />
      <FounderProfile
        name={profile?.founderName ?? "Mithlesh Kumar Singh"}
        role={profile?.founderRole ?? "Founder & Secretary"}
        vision={profile?.founderVision ?? "RDTA’s vision is to help Taekwondo grow across Ranchi and Jharkhand by creating more opportunities for young people to learn, train and compete."}
      />
      {result.status === "unavailable" ? (
        <ContentState kind="unavailable" title="The association profile is temporarily unavailable"><p>Please check back soon. You can still browse club information or see the available contact options.</p></ContentState>
      ) : null}
      {result.status === "available" && !hasApprovedProfile ? (
        <ContentState kind="pending" title="The public overview is being prepared"><p>The association overview, mission, geographic scope and any history or affiliation details will appear here once they have been confirmed for publication.</p></ContentState>
      ) : null}
      {profile?.mission || profile?.about ? (
        <div className="about-overview-grid">
          {profile.mission ? <PageSection className="about-mission" label="Purpose" title="Our mission"><ApprovedText title="Mission" value={profile.mission} /></PageSection> : null}
          {profile.about ? <PageSection className="about-overview" label="Overview" title="About RDTA"><ApprovedText title="Association overview" value={profile.about} /></PageSection> : null}
        </div>
      ) : null}
      {profile?.history || profile?.affiliationWording ? (
        <PageSection className="about-details" label="Confirmed details" title="More about the association">
          {profile.history ? <ApprovedText title="History" value={profile.history} /> : null}
          {profile.affiliationWording ? <ApprovedText title="Affiliations" value={profile.affiliationWording} /> : null}
        </PageSection>
      ) : null}
      <section className="next-step-panel">
        <div><p className="eyebrow">Explore locally</p><h2>Looking for training information?</h2><p>Start with the public club directory or get in touch with the association.</p></div>
        <div className="action-row"><Link className="button-primary" href="/clubs">Find a club <span aria-hidden="true">→</span></Link><Link className="text-link" href="/contact">Contact <span aria-hidden="true">→</span></Link></div>
      </section>
    </PageMain>
  );
}
