import { defineApp } from "convex/server";
import { v } from "convex/values";

const app = defineApp({
  env: {
    CLERK_JWT_ISSUER_DOMAIN: v.string(),
    CLERK_ADMIN_MIGRATION_CODE: v.optional(v.string()),
    INITIAL_ADMIN_SETUP_CODE: v.optional(v.string()),
  },
});

export default app;
