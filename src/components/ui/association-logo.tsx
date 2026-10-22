import Image from "next/image";

export function AssociationLogo({ className = "" }: { className?: string }) {
  return (
    <Image
      alt="Ranchi District Taekwondo Association"
      className={`association-logo${className ? ` ${className}` : ""}`}
      height={256}
      src="/images/rdta-logo.jpg"
      width={256}
    />
  );
}
