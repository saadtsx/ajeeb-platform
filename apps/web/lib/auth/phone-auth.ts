/** Auth email used when the user registers with mobile only. */
export function phoneAuthEmail(e164Phone: string): string {
  const digits = e164Phone.replace(/\D/g, "");
  return `${digits}@phone.ajeeb.app`;
}

/** Synthetic auth emails that may exist for the same Saudi mobile. */
export function phoneAuthEmails(e164Phone: string): string[] {
  const emails = new Set<string>();
  for (const variant of phoneLookupVariants(e164Phone)) {
    const digits = variant.replace(/\D/g, "");
    if (digits.length >= 9) {
      emails.add(`${digits}@phone.ajeeb.app`);
    }
  }
  return [...emails];
}

/** Common stored formats for the same Saudi mobile number. */
export function phoneLookupVariants(e164Phone: string): string[] {
  const digits = e164Phone.replace(/\D/g, "");
  const local =
    digits.startsWith("966") && digits.length >= 12 ? digits.slice(3) : digits;

  const variants = new Set<string>([
    e164Phone,
    digits,
    local,
    `0${local}`,
    `+${digits}`,
  ]);

  if (digits.startsWith("966")) {
    variants.add(`0${digits.slice(3)}`);
    variants.add(digits.slice(3));
  }

  return [...variants].filter(Boolean);
}
