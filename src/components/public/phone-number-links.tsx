import { Fragment } from "react";
import { formatPublicPhone } from "@/lib/domain/site-settings";

export function PhoneNumberLinks({ numbers }: { numbers: string[] }) {
  if (numbers.length === 0) return null;

  return (
    <span className="phone-number-links">
      {numbers.map((phone, index) => (
        <Fragment key={phone}>
          {index > 0 ? ", " : null}
          <a aria-label={`Call ${formatPublicPhone(phone)}`} href={`tel:${phone}`}>
            {formatPublicPhone(phone)}
          </a>
        </Fragment>
      ))}
    </span>
  );
}
