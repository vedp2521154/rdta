import "server-only";
import { revalidateTag, unstable_cache } from "next/cache";

/**
 * Shared cache for published, public-only reads. Writers invalidate this tag
 * after successful publish, unpublish, archive, or locality changes.
 */
export const PUBLIC_CONTENT_CACHE_TAG = "rdta-public-content";

export function invalidatePublicContentCache(): void {
  revalidateTag(PUBLIC_CONTENT_CACHE_TAG, { expire: 0 });
}

export function cachePublicRead<Args extends unknown[], Result>(
  key: string,
  read: (...args: Args) => Promise<Result>,
  revalidateSeconds = 30,
): (...args: Args) => Promise<Result> {
  return unstable_cache(read, [key], {
    tags: [PUBLIC_CONTENT_CACHE_TAG],
    revalidate: revalidateSeconds,
  }) as (...args: Args) => Promise<Result>;
}
