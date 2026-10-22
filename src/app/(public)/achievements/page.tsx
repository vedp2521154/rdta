import { ModuleLanding } from "@/components/public/module-landing";
import { publicMetadata } from "@/lib/seo/metadata";

export const metadata = publicMetadata("/achievements", "Achievements", "Read verified, approved taekwondo results and achievements.");

export default function AchievementsPage() {
  return <ModuleLanding collection="achievements" copy={{
    current: "Achievements",
    eyebrow: "Results · Verified information",
    title: "Achievements",
    description: "Association, team and individual results will be shown only when their details are approved for public use.",
    emptyTitle: "No results are published yet",
    emptyCopy: "Verified results and their event details will appear here when they are approved for publication.",
  }} />;
}
