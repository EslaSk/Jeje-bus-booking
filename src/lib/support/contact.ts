/**
 * Customer care contact details, in one place.
 *
 * PLACEHOLDERS: these are not real lines. Before launch the owner replaces
 * them with Jeje's own phone number, WhatsApp Business number, and inbox.
 * +234 800 000 0000 is not a working number, and example.com never receives mail.
 */
export const SUPPORT_CONTACT = {
  /** Shown to people; tel: links use the digits. */
  phoneDisplay: "+234 800 000 0000",
  phoneE164: "+2348000000000",
  /** WhatsApp number in international format without "+", for wa.me links. */
  whatsappNumber: "2348000000000",
  email: "care@jeje.example.com",
  hours: "Every day, 6:00 to 22:00 (Lagos time)",
  /** Clearly marked in the UI until real details are set. */
  isPlaceholder: true,
} as const;

export function whatsappHref(message?: string): string {
  const base = `https://wa.me/${SUPPORT_CONTACT.whatsappNumber}`;
  return message ? `${base}?text=${encodeURIComponent(message)}` : base;
}

export const telHref = () => `tel:${SUPPORT_CONTACT.phoneE164}`;
export const mailHref = (subject?: string) =>
  `mailto:${SUPPORT_CONTACT.email}${subject ? `?subject=${encodeURIComponent(subject)}` : ""}`;
