import Image from "next/image";

const defaultAssociationLogo = "/images/rdta-association-logo.jpg";

export function AssociationLogo({ className = "", src, alt = "Ranchi District Taekwondo Association" }: {
  className?: string;
  src?: string | null;
  alt?: string;
}) {
  const useDefaultLogo = !src;
  return (
    <Image
      alt={alt}
      className={`association-logo${useDefaultLogo ? " association-logo--default" : ""}${className ? ` ${className}` : ""}`}
      height={256}
      src={src || defaultAssociationLogo}
      unoptimized
      width={256}
    />
  );
}
