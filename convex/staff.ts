import { ConvexError, v } from "convex/values";
import { env, mutation, query, type QueryCtx } from "./_generated/server";

const roleValidator = v.union(v.literal("editor"), v.literal("admin"));
const accountTypeValidator = v.union(v.literal("unassigned"), v.literal("staff"));

export type StaffCapability = "dashboard:access" | "content:draft" | "content:publish" | "staff:manage" | "settings:manage" | "evidence:read";

async function getClerkSubject(ctx: QueryCtx) {
  const identity = await ctx.auth.getUserIdentity();
  return identity?.subject ?? null;
}

async function findClerkUser(ctx: QueryCtx, clerkUserId: string) {
  return ctx.db.query("users")
    .withIndex("by_clerk_user_id", (q) => q.eq("clerkUserId", clerkUserId))
    .unique();
}

export async function requireStaffCapability(ctx: QueryCtx, capability: StaffCapability) {
  void capability;
  const clerkUserId = await getClerkSubject(ctx);
  if (!clerkUserId) throw new ConvexError("not_authenticated");
  const user = await findClerkUser(ctx, clerkUserId);
  const allowed = user?.isActive && user.role === "admin";
  if (!allowed) throw new ConvexError("not_authorized");
  return { userId: user._id, user };
}

export const myAccess = query({
  args: {},
  returns: v.union(v.null(), v.object({
    userId: v.id("users"),
    clerkUserId: v.string(),
    displayName: v.union(v.string(), v.null()),
    accountType: accountTypeValidator,
    role: v.union(roleValidator, v.null()),
    isActive: v.boolean(),
    provisionedAt: v.union(v.number(), v.null()),
    revokedAt: v.union(v.number(), v.null()),
  })),
  handler: async (ctx) => {
    const clerkUserId = await getClerkSubject(ctx);
    if (!clerkUserId) return null;
    const user = await findClerkUser(ctx, clerkUserId);
    if (!user) return null;
    return {
      userId: user._id,
      clerkUserId,
      displayName: user.displayName ?? null,
      accountType: user.accountType ?? (user.role ? "staff" : "unassigned"),
      role: user.role ?? null,
      isActive: user.isActive,
      provisionedAt: user.provisionedAt ?? null,
      revokedAt: user.revokedAt ?? null,
    };
  },
});

export const migrationStatus = query({
  args: {},
  returns: v.object({
    accountExists: v.boolean(),
    accountType: v.union(accountTypeValidator, v.null()),
    role: v.union(roleValidator, v.null()),
    isActive: v.boolean(),
    canLinkLegacyAdmin: v.boolean(),
    canClaimInitialAdmin: v.boolean(),
  }),
  handler: async (ctx) => {
    const clerkUserId = await getClerkSubject(ctx);
    if (!clerkUserId) throw new ConvexError("not_authenticated");
    const account = await findClerkUser(ctx, clerkUserId);
    const activeAdmins = await ctx.db.query("users")
      .withIndex("by_role_and_active", (q) => q.eq("role", "admin").eq("isActive", true))
      .take(2);
    const migrationClaim = await ctx.db.query("authMigrationClaims")
      .withIndex("by_key", (q) => q.eq("key", "legacy_admin_to_clerk"))
      .unique();
    const initialClaim = await ctx.db.query("adminBootstrapClaims")
      .withIndex("by_key", (q) => q.eq("key", "initial_admin"))
      .unique();
    const canLinkLegacyAdmin = !account && !migrationClaim && activeAdmins.length === 1 && activeAdmins[0].clerkUserId === undefined;
    const canClaimInitialAdmin = !account && activeAdmins.length === 0 && !initialClaim;
    return {
      accountExists: Boolean(account),
      accountType: account ? account.accountType ?? (account.role ? "staff" : "unassigned") : null,
      role: account?.role ?? null,
      isActive: account?.isActive ?? false,
      canLinkLegacyAdmin,
      canClaimInitialAdmin,
    };
  },
});

/** Only an invitation signed by Clerk's backend can provision an administrator. */
export const provisionInvitedAdmin = mutation({
  args: {},
  returns: v.id("users"),
  handler: async (ctx) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) throw new ConvexError("not_authenticated");
    const claims = identity as typeof identity & Record<string, unknown>;
    if (claims.rdta_role !== "admin" || claims.rdta_email_verified !== true || typeof claims.rdta_email !== "string") {
      throw new ConvexError("admin_invitation_required");
    }
    const clerkUserId = identity.subject;
    if (!clerkUserId) throw new ConvexError("not_authenticated");
    const current = await findClerkUser(ctx, clerkUserId);
    if (current?.role === "admin" && current.isActive) return current._id;
    if (current?.role === "admin" && !current.isActive) throw new ConvexError("admin_access_revoked");
    const email = claims.rdta_email.trim().toLowerCase();
    if (!email || email.length > 320) throw new ConvexError("verified_email_required");
    const displayName = typeof claims.rdta_name === "string" ? claims.rdta_name.trim() : "";
    const name = displayName.length >= 2 && displayName.length <= 120 ? displayName : email;
    const now = Date.now();
    let userId = current?._id;
    if (userId) {
      await ctx.db.patch(userId, { accountType: "staff", role: "admin", isActive: true, displayName: name, provisionedAt: current?.provisionedAt ?? now, revokedAt: undefined });
    } else {
      userId = await ctx.db.insert("users", { clerkUserId, accountType: "staff", role: "admin", isActive: true, displayName: name, createdAt: now, provisionedAt: now });
    }
    await ctx.db.insert("staffAudit", { actorId: userId, targetId: userId, action: "provisioned", occurredAt: now });
    return userId;
  },
});

export const listStaffAccess = query({
  args: {},
  returns: v.array(v.object({
    userId: v.id("users"),
    clerkUserId: v.union(v.string(), v.null()),
    displayName: v.union(v.string(), v.null()),
    role: roleValidator,
    isActive: v.boolean(),
    provisionedAt: v.union(v.number(), v.null()),
    revokedAt: v.union(v.number(), v.null()),
  })),
  handler: async (ctx) => {
    await requireStaffCapability(ctx, "staff:manage");
    const admins = await ctx.db.query("users")
      .withIndex("by_role_and_active", (q) => q.eq("role", "admin"))
      .take(100);
    return admins
      .sort((a, b) => (a.displayName ?? "").localeCompare(b.displayName ?? "", "en"))
      .map((user) => ({
        userId: user._id,
        clerkUserId: user.clerkUserId ?? null,
        displayName: user.displayName ?? null,
        role: user.role!,
        isActive: user.isActive,
        provisionedAt: user.provisionedAt ?? null,
        revokedAt: user.revokedAt ?? null,
      }));
  },
});

export const claimLegacyAdmin = mutation({
  args: { setupCode: v.string(), displayName: v.string() },
  returns: v.object({ success: v.literal(true) }),
  handler: async (ctx, args) => {
    const clerkUserId = await getClerkSubject(ctx);
    if (!clerkUserId) throw new ConvexError("not_authenticated");
    if (await findClerkUser(ctx, clerkUserId)) throw new ConvexError("account_already_linked");

    const expectedCode = env.CLERK_ADMIN_MIGRATION_CODE?.trim();
    const submittedCode = args.setupCode.trim();
    if (!expectedCode || expectedCode.length < 32 || submittedCode !== expectedCode) {
      throw new ConvexError("invalid_setup_code");
    }
    const previousClaim = await ctx.db.query("authMigrationClaims")
      .withIndex("by_key", (q) => q.eq("key", "legacy_admin_to_clerk"))
      .unique();
    if (previousClaim) throw new ConvexError("legacy_admin_already_linked");
    const activeAdmins = await ctx.db.query("users")
      .withIndex("by_role_and_active", (q) => q.eq("role", "admin").eq("isActive", true))
      .take(2);
    if (activeAdmins.length !== 1 || activeAdmins[0].clerkUserId !== undefined) {
      throw new ConvexError("legacy_admin_migration_not_available");
    }
    const displayName = args.displayName.trim();
    if (displayName.length < 2 || displayName.length > 120) throw new ConvexError("invalid_display_name");
    const now = Date.now();
    const admin = activeAdmins[0];
    await ctx.db.patch(admin._id, { clerkUserId, displayName, accountType: "staff" });
    await ctx.db.insert("staffAudit", { actorId: admin._id, targetId: admin._id, action: "auth_linked", occurredAt: now });
    await ctx.db.insert("authMigrationClaims", { key: "legacy_admin_to_clerk", claimedBy: admin._id, clerkUserId, claimedAt: now });
    return { success: true as const };
  },
});

export const claimInitialAdmin = mutation({
  args: { setupCode: v.string(), displayName: v.string() },
  returns: v.object({ success: v.literal(true) }),
  handler: async (ctx, args) => {
    const clerkUserId = await getClerkSubject(ctx);
    if (!clerkUserId) throw new ConvexError("not_authenticated");
    const expectedCode = env.INITIAL_ADMIN_SETUP_CODE?.trim();
    const submittedCode = args.setupCode.trim();
    if (!expectedCode || expectedCode.length < 32 || submittedCode !== expectedCode) {
      throw new ConvexError("invalid_setup_code");
    }
    const previousClaim = await ctx.db.query("adminBootstrapClaims")
      .withIndex("by_key", (q) => q.eq("key", "initial_admin"))
      .unique();
    if (previousClaim) throw new ConvexError("initial_admin_already_claimed");
    const activeAdmins = await ctx.db.query("users")
      .withIndex("by_role_and_active", (q) => q.eq("role", "admin").eq("isActive", true))
      .take(1);
    if (activeAdmins.length) throw new ConvexError("initial_admin_already_claimed");
    let user = await findClerkUser(ctx, clerkUserId);
    if (!user) {
      const id = await ctx.db.insert("users", { clerkUserId, accountType: "unassigned", isActive: false, createdAt: Date.now() });
      user = await ctx.db.get(id);
    }
    if (!user) throw new ConvexError("account_not_found");
    const displayName = args.displayName.trim();
    if (displayName.length < 2 || displayName.length > 120) throw new ConvexError("invalid_display_name");
    const now = Date.now();
    await ctx.db.patch(user._id, {
      clerkUserId,
      accountType: "staff",
      displayName,
      role: "admin",
      isActive: true,
      provisionedAt: now,
      revokedAt: undefined,
    });
    await ctx.db.insert("staffAudit", { actorId: user._id, targetId: user._id, action: "provisioned", occurredAt: now });
    await ctx.db.insert("adminBootstrapClaims", { key: "initial_admin", claimedBy: user._id, claimedAt: now });
    return { success: true as const };
  },
});

export const grantAdminToClerkAccount = mutation({
  args: { clerkUserId: v.string(), displayName: v.string() },
  returns: v.null(),
  handler: async (ctx, args) => {
    const { userId: actorId } = await requireStaffCapability(ctx, "staff:manage");
    const clerkUserId = args.clerkUserId.trim();
    const displayName = args.displayName.trim();
    if (!clerkUserId || clerkUserId.length > 100 || displayName.length < 2 || displayName.length > 120) {
      throw new ConvexError("invalid_admin_account");
    }
    const current = await findClerkUser(ctx, clerkUserId);
    const now = Date.now();
    if (current) {
      if (current.role === "admin" && current.isActive) return null;
      if (current._id === actorId) return null;
      await ctx.db.patch(current._id, { accountType: "staff", role: "admin", isActive: true, displayName, provisionedAt: current.provisionedAt ?? now, revokedAt: undefined });
      await ctx.db.insert("staffAudit", { actorId, targetId: current._id, action: current.role ? "role_changed" : "provisioned", occurredAt: now });
    } else {
      const userId = await ctx.db.insert("users", { clerkUserId, accountType: "staff", role: "admin", isActive: true, displayName, createdAt: now, provisionedAt: now });
      await ctx.db.insert("staffAudit", { actorId, targetId: userId, action: "provisioned", occurredAt: now });
    }
    return null;
  },
});

export const setStaffAccess = mutation({
  args: { userId: v.id("users"), role: v.literal("admin"), isActive: v.boolean(), displayName: v.optional(v.string()) },
  returns: v.null(),
  handler: async (ctx, args) => {
    const { userId: actorId } = await requireStaffCapability(ctx, "staff:manage");
    if (actorId === args.userId) throw new ConvexError("cannot_change_own_access");
    const target = await ctx.db.get(args.userId);
    if (!target) throw new ConvexError("staff_account_not_found");
    if (target.role === undefined && !target.clerkUserId) throw new ConvexError("staff_account_not_found");
    if (target.role === "admin" && target.isActive && (!args.isActive || args.role !== "admin")) {
      const activeAdmins = await ctx.db.query("users")
        .withIndex("by_role_and_active", (q) => q.eq("role", "admin").eq("isActive", true))
        .take(2);
      if (activeAdmins.length <= 1) throw new ConvexError("last_active_admin");
    }
    const displayName = args.displayName?.trim();
    if (displayName !== undefined && (displayName.length < 2 || displayName.length > 120)) {
      throw new ConvexError("invalid_display_name");
    }
    const now = Date.now();
    const action = target.role === undefined
      ? "provisioned"
      : target.isActive && !args.isActive
        ? "deactivated"
        : !target.isActive && args.isActive
          ? "activated"
          : "role_changed";
    await ctx.db.patch(args.userId, {
      accountType: "staff",
      role: args.role,
      isActive: args.isActive,
      provisionedAt: target.provisionedAt ?? now,
      revokedAt: args.isActive ? undefined : now,
      ...(displayName === undefined ? {} : { displayName }),
    });
    await ctx.db.insert("staffAudit", { actorId, targetId: args.userId, action, occurredAt: now });
    return null;
  },
});
