import { ClubDirectory } from "@/components/public/club-directory";
import { normalizeClubDirectoryFilters } from "@/lib/domain/clubs";
import { getEnabledClubLocalities, getPublicClubDirectory } from "@/lib/data/public/clubs";
import { publicMetadata } from "@/lib/seo/metadata";

export const dynamic = "force-dynamic";
export const metadata = publicMetadata(
  "/clubs",
  "Find a taekwondo club in Ranchi",
  "Search published Ranchi District Taekwondo Association club details by name or locality.",
);

type ClubsSearchParams = Record<string, string | string[] | undefined>;

export default async function ClubsPage({
  searchParams,
}: {
  searchParams: Promise<ClubsSearchParams>;
}) {
  const filters = normalizeClubDirectoryFilters(await searchParams);
  const [localityResult, result] = await Promise.all([
    getEnabledClubLocalities(),
    getPublicClubDirectory({ query: filters.query, locality: filters.locality, page: filters.page }),
  ]);

  return (
    <ClubDirectory
      result={localityResult.status === "available" ? result : { status: "unavailable" }}
      localities={localityResult.status === "available" ? localityResult.localities : []}
      query={filters.query}
      locality={filters.locality}
      page={filters.page}
      malformed={filters.malformed}
    />
  );
}
