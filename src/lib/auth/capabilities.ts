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

export function roleCan(role: StaffRole, capability: StaffCapability) {
  return role === "admin" && STAFF_CAPABILITIES.includes(capability);
}
