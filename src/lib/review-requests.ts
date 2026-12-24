/** Pure helpers for review-request outreach: parsing pasted contacts and building send links. */

export type ParsedContact = { name: string; phone?: string; email?: string };

const EMAIL_RE = /[^\s,;<>"']+@[^\s,;<>"']+\.[^\s,;<>"']+/;

/** Digits only; a bare 10-digit number gets the default country code (India unless told otherwise). */
export function normalizePhone(raw: string, defaultCountryCode = "91"): string | null {
  let digits = raw.replace(/\D/g, "");
  if (digits.startsWith("00")) digits = digits.slice(2);
  if (digits.length === 10) digits = defaultCountryCode + digits;
  if (digits.length === 11 && digits.startsWith("0")) digits = defaultCountryCode + digits.slice(1);
  return digits.length >= 11 && digits.length <= 15 ? digits : null;
}

/**
 * One contact per line, any order: "Priya, 98765 43210", "Rahul rahul@x.com",
 * "+91 99999 11111 - Amit", or a lone phone/email. Lines that yield neither a phone nor an
 * email are returned in `rejected` so the owner can see what was skipped.
 */
export function parseContacts(text: string, defaultCountryCode = "91") {
  const contacts: ParsedContact[] = [];
  const rejected: string[] = [];
  const seen = new Set<string>();

  for (const line of text.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed) continue;

    const emailMatch = trimmed.match(EMAIL_RE);
    const email = emailMatch ? emailMatch[0].toLowerCase() : undefined;
    const withoutEmail = emailMatch ? trimmed.replace(emailMatch[0], " ") : trimmed;

    const phoneMatch = withoutEmail.match(/\+?\d[\d\s().-]{7,}\d/);
    const phone = phoneMatch ? normalizePhone(phoneMatch[0], defaultCountryCode) ?? undefined : undefined;
    const rest = (phoneMatch ? withoutEmail.replace(phoneMatch[0], " ") : withoutEmail).replace(/[,;|\t-]+/g, " ").replace(/\s+/g, " ").trim();

    if (!phone && !email) {
      rejected.push(trimmed);
      continue;
    }
    const key = phone ?? email!;
    if (seen.has(key)) continue;
    seen.add(key);
    contacts.push({ name: rest || "there", phone, email });
  }
  return { contacts, rejected };
}

export function requestUrl(campaignUrl: string, token: string) {
  return `${campaignUrl}?rq=${token}`;
}

export function requestMessage(opts: { businessName: string; name: string; url: string }) {
  const hello = opts.name && opts.name !== "there" ? `Hi ${opts.name.split(" ")[0]}` : "Hi";
  return `${hello}, thank you for choosing ${opts.businessName}! Could you take 30 seconds to share your experience? It really helps us. ${opts.url}`;
}

export const whatsappLink = (phone: string, text: string) => `https://wa.me/${phone}?text=${encodeURIComponent(text)}`;
export const smsLink = (phone: string, text: string) => `sms:+${phone}?&body=${encodeURIComponent(text)}`;
