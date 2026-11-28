import Image from "next/image";

export function AssociationLogo({ className = "", src, alt = "Ranchi District Taekwondo Association" }: {
  className?: string;
  src?: string | null;
  alt?: string;
}) {
  if (!src) return null;
  return (
    <Image
      alt={alt}
      className={`association-logo${className ? ` ${className}` : ""}`}
      height={256}
      src={src}
      unoptimized
      width={256}
    />
  );
}
