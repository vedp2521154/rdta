export const STAFF_CAPABILITIES = [
  "dashboard:access",
  "content:draft",
  "content:publish",
  "staff:manage",
  "settings:manage",
  "evidence:read",
] as const;

export type StaffCapability = (typeof STAFF_CAPABILITIES)[number];
export type StaffRole = "editor" | "admin";

const ROLE_CAPABILITIES: Record<StaffRole, ReadonlySet<StaffCapability>> = {
  editor: new Set(["dashboard:access", "content:draft"]),
  admin: new Set(STAFF_CAPABILITIES),
};

export function roleCan(role: StaffRole, capability: StaffCapability) {
  return ROLE_CAPABILITIES[role].has(capability);
}
