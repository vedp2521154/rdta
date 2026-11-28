import { ConvexError, v } from "convex/values";
import { getAuthUserId } from "@convex-dev/auth/server";
import { env, mutation, query, type QueryCtx } from "./_generated/server";

const roleValidator = v.union(v.literal("editor"), v.literal("admin"));

export type StaffCapability = "dashboard:access" | "content:draft" | "content:publish" | "staff:manage" | "settings:manage" | "evidence:read";

export async function requireStaffCapability(ctx: QueryCtx, capability: StaffCapability) {
  const userId = await getAuthUserId(ctx);
  if (!userId) throw new ConvexError("not_authenticated");
  const user = await ctx.db.get(userId);
  const allowed = user?.isActive && (user.role === "admin" || (user.role === "editor" && ["dashboard:access", "content:draft"].includes(capability)));
  if (!allowed) throw new ConvexError("not_authorized");
  return { userId, user };
}

export const myAccess = query({
  args: {},
  returns: v.union(v.null(), v.object({
    userId: v.id("users"),
    displayName: v.union(v.string(), v.null()),
    accountType: v.union(v.literal("visitor"), v.literal("staff")),
    role: v.union(roleValidator, v.null()),
    isActive: v.boolean(),
    provisionedAt: v.union(v.number(), v.null()),
    revokedAt: v.union(v.number(), v.null()),
  })),
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) return null;
    const user = await ctx.db.get(userId);
    if (!user) return null;
    return {
      userId,
      displayName: user.displayName ?? null,
      accountType: user.accountType ?? "visitor",
      role: user.role ?? null,
      isActive: user.isActive,
      provisionedAt: user.provisionedAt ?? null,
      revokedAt: user.revokedAt ?? null,
    };
  },
});

export const listVisitorAccounts = query({
  args: {},
  returns: v.array(v.object({ userId: v.id("users"), displayName: v.union(v.string(), v.null()), createdAt: v.number() })),
  handler: async (ctx) => {
    await requireStaffCapability(ctx, "staff:manage");
    const accounts = await ctx.db.query("users").withIndex("by_account_type_and_creation", (q) => q.eq("accountType", "visitor")).order("desc").take(100);
    return accounts.map((account) => ({ userId: account._id, displayName: account.displayName ?? null, createdAt: account.createdAt }));
  },
});

export const listStaffAccess = query({
  args: {},
  returns: v.array(v.object({
    userId: v.id("users"),
    displayName: v.union(v.string(), v.null()),
    role: roleValidator,
    isActive: v.boolean(),
    provisionedAt: v.union(v.number(), v.null()),
    revokedAt: v.union(v.number(), v.null()),
  })),
  handler: async (ctx) => {
    await requireStaffCapability(ctx, "staff:manage");
    const [admins, editors] = await Promise.all([
      ctx.db.query("users").withIndex("by_role_and_active", (q) => q.eq("role", "admin")).take(100),
      ctx.db.query("users").withIndex("by_role_and_active", (q) => q.eq("role", "editor")).take(100),
    ]);
    return [...admins, ...editors]
      .sort((a, b) => (a.displayName ?? "").localeCompare(b.displayName ?? "", "en"))
      .map((user) => ({
        userId: user._id,
        displayName: user.displayName ?? null,
        role: user.role!,
        isActive: user.isActive,
        provisionedAt: user.provisionedAt ?? null,
        revokedAt: user.revokedAt ?? null,
      }));
  },
});

export const claimInitialAdmin = mutation({
  args: { setupCode: v.string(), displayName: v.string() },
  returns: v.object({ success: v.literal(true) }),
  handler: async (ctx, args) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) throw new ConvexError("not_authenticated");
    const expectedCode = env.INITIAL_ADMIN_SETUP_CODE;
    const submittedCode = args.setupCode.trim();
    const configuredCode = expectedCode?.trim();
    if (!configuredCode || configuredCode.length < 32 || submittedCode !== configuredCode) {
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
    const user = await ctx.db.get(userId);
    if (!user) throw new ConvexError("account_not_found");
    const displayName = args.displayName.trim();
    if (displayName.length < 2 || displayName.length > 120) throw new ConvexError("invalid_display_name");
    const now = Date.now();
    await ctx.db.patch(userId, {
      accountType: "staff",
      displayName,
      role: "admin",
      isActive: true,
      provisionedAt: now,
      revokedAt: undefined,
    });
    await ctx.db.insert("staffAudit", { actorId: userId, targetId: userId, action: "provisioned", occurredAt: now });
    await ctx.db.insert("adminBootstrapClaims", { key: "initial_admin", claimedBy: userId, claimedAt: now });
    return { success: true as const };
  },
});

export const setStaffAccess = mutation({
  args: { userId: v.id("users"), role: roleValidator, isActive: v.boolean(), displayName: v.optional(v.string()) },
  returns: v.null(),
  handler: async (ctx, args) => {
    const { userId: actorId } = await requireStaffCapability(ctx, "staff:manage");
    if (actorId === args.userId) throw new ConvexError("cannot_change_own_access");
    const target = await ctx.db.get(args.userId);
    if (!target) throw new ConvexError("staff_account_not_found");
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
