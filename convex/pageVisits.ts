import { ConvexError, v } from "convex/values";
import { mutation, query } from "./_generated/server";
import { requireStaffCapability } from "./staff";

const publicPages = new Set([
  "/",
  "/about",
  "/achievements",
  "/clubs",
  "/contact",
  "/events",
  "/gallery",
  "/notices",
  "/privacy",
  "/clubs/[detail]",
  "/events/[detail]",
  "/achievements/[detail]",
  "/notices/[detail]",
]);

function indiaDateKey(date: Date): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  const values = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  return `${values.year}-${values.month}-${values.day}`;
}

function daysBefore(day: string, count: number): string {
  const [year, month, date] = day.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, date - count)).toISOString().slice(0, 10);
}

function canonicalPagePath(path: string): string | null {
  if (publicPages.has(path)) return path;
  const detail = /^\/(clubs|events|achievements|notices)\/[a-z0-9]+(?:-[a-z0-9]+)*$/.exec(path);
  return detail ? `/${detail[1]}/[detail]` : null;
}

export const record = mutation({
  args: { path: v.string() },
  returns: v.null(),
  handler: async (ctx, { path }) => {
    const canonicalPath = canonicalPagePath(path);
    if (!canonicalPath) throw new ConvexError("invalid_public_page");

    const today = indiaDateKey(new Date());
    const existing = await ctx.db.query("pageVisits")
      .withIndex("by_day_and_path", (q) => q.eq("day", today).eq("path", canonicalPath))
      .unique();
    if (existing) await ctx.db.patch(existing._id, { views: existing.views + 1 });
    else await ctx.db.insert("pageVisits", { path: canonicalPath, day: today, views: 1 });
    return null;
  },
});

export const summary = query({
  args: {},
  returns: v.object({
    todayViews: v.number(),
    last7DaysViews: v.number(),
    topPages: v.array(v.object({ path: v.string(), views: v.number() })),
  }),
  handler: async (ctx) => {
    await requireStaffCapability(ctx, "dashboard:access");
    const today = indiaDateKey(new Date());
    const startDay = daysBefore(today, 6);
    const records = await ctx.db.query("pageVisits")
      .withIndex("by_day", (q) => q.gte("day", startDay).lte("day", today))
      .collect();

    let todayViews = 0;
    let last7DaysViews = 0;
    const pageTotals = new Map<string, number>();
    for (const item of records) {
      last7DaysViews += item.views;
      if (item.day === today) todayViews += item.views;
      pageTotals.set(item.path, (pageTotals.get(item.path) ?? 0) + item.views);
    }

    return {
      todayViews,
      last7DaysViews,
      topPages: Array.from(pageTotals, ([path, views]) => ({ path, views }))
        .sort((a, b) => b.views - a.views || a.path.localeCompare(b.path))
        .slice(0, 8),
    };
  },
});
