import type { ReactNode } from "react";
import { StaffClerkProvider } from "@/components/auth/staff-clerk-provider";

export default function StaffAuthLayout({ children }: Readonly<{ children: ReactNode }>) {
  return <StaffClerkProvider>{children}</StaffClerkProvider>;
}
