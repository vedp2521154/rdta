import { ModuleLanding } from "@/components/public/module-landing";
import { publicMetadata } from "@/lib/seo/metadata";

export const metadata = publicMetadata("/gallery", "Gallery", "Browse association photos approved for public display.");

export default function GalleryPage() {
  return <ModuleLanding collection="gallery" copy={{
    current: "Gallery",
    eyebrow: "Gallery · Approved photographs",
    title: "Gallery",
    description: "Only photographs approved for public display belong here. Each published entry includes its confirmed caption and context.",
    emptyTitle: "No approved photographs are available yet",
    emptyCopy: "Approved photographs will appear here when they are ready to share.",
    photoSources: [
      { label: "Ranchi District Taekwondo Association photos", href: "https://share.google/tFUXzvCs0hCIpAEnD" },
      { label: "Kanke Road Taekwondo Club photos", href: "https://share.google/JGLYAdMcexgmG3YR0" },
      { label: "Press Club, Ranchi photos", href: "https://share.google/j9iEQB0C3ys9vLHuj" },
    ],
  }} />;
}
