import Link from "next/link";

export function BackLink({
  href,
  children,
  className,
}: {
  href: string;
  children: string;
  className?: string;
}) {
  return (
    <Link className={["back-link", className].filter(Boolean).join(" ")} href={href}>
      <span aria-hidden="true">←</span>
      <span>{children}</span>
    </Link>
  );
}
