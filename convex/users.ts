import { internalMutation } from "./_generated/server";
import { v } from "convex/values";

export const createUser = internalMutation({
  args: {
    method: v.object({
      name: v.literal("usernamePasskey"),
      profile: v.object({}),
    }),
  },
  returns: v.id("users"),
  handler: async (ctx) => ctx.db.insert("users", {
    accountType: "visitor",
    isActive: true,
    createdAt: Date.now(),
  }),
});
