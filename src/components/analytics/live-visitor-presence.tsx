"use client";

import { useEffect } from "react";

const endpoint = "/api/live-visitors";

function createSessionId() {
  if (typeof crypto.randomUUID === "function") return crypto.randomUUID();
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

export function LiveVisitorPresence() {
  useEffect(() => {
    const sessionId = createSessionId();
    let left = false;

    const heartbeat = () => {
      if (left) return;
      void fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sessionId }),
        keepalive: true,
      }).catch(() => undefined);
    };

    const leave = () => {
      if (left) return;
      left = true;
      const payload = new Blob([JSON.stringify({ sessionId, action: "leave" })], { type: "application/json" });
      if (!navigator.sendBeacon(endpoint, payload)) {
        void fetch(endpoint, { method: "POST", headers: { "Content-Type": "application/json" }, body: payload, keepalive: true }).catch(() => undefined);
      }
    };

    const onVisibilityChange = () => {
      if (document.visibilityState === "visible") heartbeat();
    };
    const onPageShow = (event: PageTransitionEvent) => {
      if (event.persisted) {
        left = false;
        heartbeat();
      }
    };

    heartbeat();
    const timer = window.setInterval(heartbeat, 10_000);
    document.addEventListener("visibilitychange", onVisibilityChange);
    window.addEventListener("pagehide", leave);
    window.addEventListener("pageshow", onPageShow);

    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisibilityChange);
      window.removeEventListener("pagehide", leave);
      window.removeEventListener("pageshow", onPageShow);
      leave();
    };
  }, []);

  return null;
}
