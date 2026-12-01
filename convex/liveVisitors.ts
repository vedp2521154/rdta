import { ConvexError, v } from "convex/values";
import { mutation, query, type MutationCtx } from "./_generated/server";
import { requireStaffCapability } from "./staff";

const activeWindowMs = 30_000;
const sessionIdValidator = v.string();

function assertSessionId(sessionId: string) {
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(sessionId)) {
    throw new ConvexError("invalid_visitor_session");
  }
}

async function removeExpiredSessions(ctx: MutationCtx, now: number) {
  const expired = await ctx.db.query("liveVisitors")
    .withIndex("by_expires_at", (q) => q.lt("expiresAt", now))
    .take(100);
  for (const session of expired) await ctx.db.delete(session._id);
}

export const heartbeat = mutation({
  args: { sessionId: sessionIdValidator },
  returns: v.null(),
  handler: async (ctx, { sessionId }) => {
    assertSessionId(sessionId);
    const now = Date.now();
    const existing = await ctx.db.query("liveVisitors")
      .withIndex("by_session_id", (q) => q.eq("sessionId", sessionId))
      .unique();
    if (existing) {
      await ctx.db.patch(existing._id, { expiresAt: now + activeWindowMs });
    } else {
      await ctx.db.insert("liveVisitors", { sessionId, expiresAt: now + activeWindowMs });
    }
    await removeExpiredSessions(ctx, now);
    return null;
  },
});

export const leave = mutation({
  args: { sessionId: sessionIdValidator },
  returns: v.null(),
  handler: async (ctx, { sessionId }) => {
    assertSessionId(sessionId);
    const existing = await ctx.db.query("liveVisitors")
      .withIndex("by_session_id", (q) => q.eq("sessionId", sessionId))
      .unique();
    if (existing) await ctx.db.delete(existing._id);
    await removeExpiredSessions(ctx, Date.now());
    return null;
  },
});

export const activeCount = query({
  args: {},
  returns: v.object({ count: v.number(), capped: v.boolean() }),
  handler: async (ctx) => {
    await requireStaffCapability(ctx, "dashboard:access");
    const active = await ctx.db.query("liveVisitors")
      .withIndex("by_expires_at", (q) => q.gt("expiresAt", Date.now()))
      .take(1001);
    return { count: Math.min(active.length, 1000), capped: active.length > 1000 };
  },
});
