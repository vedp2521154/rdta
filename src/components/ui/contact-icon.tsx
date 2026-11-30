export type ContactIconName = "phone" | "whatsapp" | "email" | "location" | "directions" | "info" | "website" | "facebook" | "instagram" | "youtube";

export function ContactIcon({ name, className = "" }: { name: ContactIconName; className?: string }) {
  return (
    <span aria-hidden="true" className={`contact-icon contact-icon--${name}${className ? ` ${className}` : ""}`}>
      <svg fill="none" viewBox="0 0 24 24">
        {name === "phone" && <path d="M7.1 3.5 9 3.2a1.5 1.5 0 0 1 1.6.9l1 2.7a1.5 1.5 0 0 1-.4 1.7L10 9.7a14 14 0 0 0 4.3 4.3l1.2-1.2a1.5 1.5 0 0 1 1.7-.4l2.7 1a1.5 1.5 0 0 1 .9 1.6l-.3 1.9a2 2 0 0 1-2 1.7C10.7 20.6 3.4 13.3 4.4 5.5a2 2 0 0 1 2.7-2Z" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.8" />}
        {name === "whatsapp" && <><path d="M20.1 11.7a8.1 8.1 0 0 1-11.9 7.1L4 20l1.2-4A8.1 8.1 0 1 1 20.1 11.7Z" stroke="currentColor" strokeLinejoin="round" strokeWidth="1.7" /><path d="M9 8.4c.2-.5.4-.5.7-.5h.5c.2 0 .4.1.5.4l.8 1.8c.1.2.1.4-.1.6l-.6.7c-.2.2-.2.4 0 .7.5.9 1.2 1.5 2.1 2 .3.2.5.2.7 0l.7-.8c.2-.2.4-.2.6-.1l1.6.8c.3.1.4.3.4.5 0 .4-.2 1.1-.7 1.5-.5.4-1.1.6-1.8.5-.7-.1-1.6-.4-2.7-1.1-1.4-.9-2.4-2.1-3-3.2-.5-.9-.7-1.8-.4-2.6.2-.6.5-1 .7-1.2Z" fill="currentColor" /></>}
        {name === "email" && <><rect height="14" rx="2.2" stroke="currentColor" strokeWidth="1.8" width="18" x="3" y="5" /><path d="m4.5 7 7.5 5.7L19.5 7" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.8" /></>}
        {name === "location" && <><path d="M19 10.1c0 5-7 10.4-7 10.4S5 15.1 5 10.1a7 7 0 1 1 14 0Z" stroke="currentColor" strokeLinejoin="round" strokeWidth="1.8" /><circle cx="12" cy="10" r="2.2" stroke="currentColor" strokeWidth="1.8" /></>}
        {name === "directions" && <><path d="m12 3 9 9-9 9-9-9 9-9Z" stroke="currentColor" strokeLinejoin="round" strokeWidth="1.8" /><path d="M9 12h6m-2.5-2.5L15 12l-2.5 2.5" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.8" /></>}
        {name === "info" && <><circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="1.8" /><path d="M12 11v5m0-8h.01" stroke="currentColor" strokeLinecap="round" strokeWidth="2" /></>}
        {name === "website" && <><circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="1.8" /><path d="M3.5 12h17M12 3c2.2 2.4 3.3 5.4 3.3 9s-1.1 6.6-3.3 9c-2.2-2.4-3.3-5.4-3.3-9S9.8 5.4 12 3Z" stroke="currentColor" strokeWidth="1.5" /></>}
        {name === "facebook" && <path d="M13.7 20v-7.1h2.4l.4-2.8h-2.8V8.3c0-.8.2-1.3 1.4-1.3h1.5V4.5c-.3 0-1.2-.1-2.3-.1-2.3 0-3.8 1.4-3.8 3.9v1.8H8v2.8h2.5V20h3.2Z" fill="currentColor" />}
        {name === "instagram" && <><rect height="16" rx="4.3" stroke="currentColor" strokeWidth="1.9" width="16" x="4" y="4" /><circle cx="12" cy="12" r="3.6" stroke="currentColor" strokeWidth="1.9" /><circle cx="17.5" cy="6.8" fill="currentColor" r="1.1" /></>}
        {name === "youtube" && <><rect height="13" rx="3.3" stroke="currentColor" strokeWidth="1.8" width="19" x="2.5" y="5.5" /><path d="m10 9 5 3-5 3V9Z" fill="currentColor" stroke="currentColor" strokeLinejoin="round" strokeWidth="1.2" /></>}
      </svg>
    </span>
  );
}
