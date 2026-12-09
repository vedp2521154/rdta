import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

// Preserves source records verbatim in a migration landing table. The source
// table name and primary key remain explicit while the application is moved.
export default defineSchema({
  users: defineTable({
    role: v.optional(v.union(v.literal("editor"), v.literal("admin"))),
    accountType: v.optional(v.union(v.literal("unassigned"), v.literal("staff"))),
    clerkUserId: v.optional(v.string()),
    displayName: v.optional(v.string()),
    isActive: v.boolean(),
    createdAt: v.number(),
    provisionedAt: v.optional(v.number()),
    revokedAt: v.optional(v.number()),
  }).index("by_role_and_active", ["role", "isActive"])
    .index("by_account_type_and_creation", ["accountType", "createdAt"])
    .index("by_clerk_user_id", ["clerkUserId"]),
  staffAudit: defineTable({
    actorId: v.id("users"),
    targetId: v.id("users"),
    action: v.union(v.literal("provisioned"), v.literal("role_changed"), v.literal("activated"), v.literal("deactivated"), v.literal("auth_linked")),
    occurredAt: v.number(),
  }).index("by_target_and_time", ["targetId", "occurredAt"]),
  adminBootstrapClaims: defineTable({
    key: v.literal("initial_admin"),
    claimedBy: v.id("users"),
    claimedAt: v.number(),
  }).index("by_key", ["key"]),
  authMigrationClaims: defineTable({
    key: v.literal("legacy_admin_to_clerk"),
    claimedBy: v.id("users"),
    clerkUserId: v.string(),
    claimedAt: v.number(),
  }).index("by_key", ["key"]),
  sourceRows: defineTable({
    sourceTable: v.string(),
    sourceId: v.string(),
    record: v.any(),
  })
    .index("by_source_table_and_id", ["sourceTable", "sourceId"])
    .index("by_source_table", ["sourceTable"]),
  storageCopies: defineTable({
    sourceBucket: v.union(v.literal("rdta-media"), v.literal("rdta-media-originals")),
    sourceName: v.string(),
    storageId: v.id("_storage"),
    contentType: v.string(),
    byteSize: v.number(),
    sha256: v.string(),
  }).index("by_source_bucket_and_name", ["sourceBucket", "sourceName"]),
  liveVisitors: defineTable({
    sessionId: v.string(),
    expiresAt: v.number(),
  })
    .index("by_session_id", ["sessionId"])
    .index("by_expires_at", ["expiresAt"]),
  pageVisits: defineTable({
    path: v.string(),
    day: v.string(),
    views: v.number(),
  })
    .index("by_day_and_path", ["day", "path"])
    .index("by_day", ["day"]),
});
