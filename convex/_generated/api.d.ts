/* eslint-disable */
/**
 * Generated `api` utility.
 *
 * THIS CODE IS AUTOMATICALLY GENERATED.
 *
 * To regenerate, run `npx convex dev`.
 * @module
 */

import type * as achievementWrites from "../achievementWrites.js";
import type * as activityWrites from "../activityWrites.js";
import type * as adminReads from "../adminReads.js";
import type * as adminWrites from "../adminWrites.js";
import type * as auth from "../auth.js";
import type * as domain_achievements from "../domain/achievements.js";
import type * as domain_club_revisions from "../domain/club_revisions.js";
import type * as domain_clubs from "../domain/clubs.js";
import type * as domain_events_notices from "../domain/events_notices.js";
import type * as domain_site_settings from "../domain/site_settings.js";
import type * as gallery from "../gallery.js";
import type * as public_ from "../public.js";
import type * as settingsWrites from "../settingsWrites.js";
import type * as staff from "../staff.js";
import type * as users from "../users.js";
import type * as writeHelpers from "../writeHelpers.js";

import type {
  ApiFromModules,
  FilterApi,
  FunctionReference,
} from "convex/server";

declare const fullApi: ApiFromModules<{
  achievementWrites: typeof achievementWrites;
  activityWrites: typeof activityWrites;
  adminReads: typeof adminReads;
  adminWrites: typeof adminWrites;
  auth: typeof auth;
  "domain/achievements": typeof domain_achievements;
  "domain/club_revisions": typeof domain_club_revisions;
  "domain/clubs": typeof domain_clubs;
  "domain/events_notices": typeof domain_events_notices;
  "domain/site_settings": typeof domain_site_settings;
  gallery: typeof gallery;
  public: typeof public_;
  settingsWrites: typeof settingsWrites;
  staff: typeof staff;
  users: typeof users;
  writeHelpers: typeof writeHelpers;
}>;

/**
 * A utility for referencing Convex functions in your app's public API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = api.myModule.myFunction;
 * ```
 */
export declare const api: FilterApi<
  typeof fullApi,
  FunctionReference<any, "public">
>;

/**
 * A utility for referencing Convex functions in your app's internal API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = internal.myModule.myFunction;
 * ```
 */
export declare const internal: FilterApi<
  typeof fullApi,
  FunctionReference<any, "internal">
>;

export declare const components: {
  auth: import("@convex-dev/auth/_generated/component.js").ComponentApi<"auth">;
  authPasskey: import("@convex-dev/auth/components/passkey/_generated/component.js").ComponentApi<"authPasskey">;
  authUsername: import("@convex-dev/auth/components/username/_generated/component.js").ComponentApi<"authUsername">;
};
