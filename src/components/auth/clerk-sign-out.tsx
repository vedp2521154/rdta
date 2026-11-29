"use client";

import { useClerk } from "@clerk/nextjs";

export function ClerkSignOut() {
  const { signOut } = useClerk();
  return (
    <button className="button-secondary" onClick={() => void signOut({ redirectUrl: "/" })} type="button">
      Sign out
    </button>
  );
}
