import { CHARTER_TERMS } from "./charter/charters";
import { PROHIBITED } from "./express/parcels";
import { MAX_DISCOUNT_PERCENT } from "./loyalty";
import { formatNaira } from "./money";
import { CONCIERGE_PRICE_NGN, PARCEL_MAX_DECLARED_NGN } from "./pricing";
import { REFUND_TIERS } from "./refunds";
import { SUPPORT_CONTACT } from "./support/contact";

/**
 * Terms and Conditions and Privacy Policy text. Rules quoted here come from
 * the same constants the app enforces, so the documents can't drift from the
 * product. TEMPLATE: this is a portfolio project. A Nigerian lawyer should
 * review both documents before Jeje takes real customers or real money.
 */

/** Bump when either document changes in a way passengers must agree to again. */
export const TERMS_VERSION = "2026-12-28";
export const TERMS_EFFECTIVE = "28 December 2026";

export type LegalSection = { id: string; title: string; paragraphs: string[]; list?: string[] };

const refundList = REFUND_TIERS.map((t) => `${t.label}: ${t.percent}% of what you paid`);

export const TERMS: LegalSection[] = [
  {
    id: "about",
    title: "1. About these terms",
    paragraphs: [
      "These terms are the agreement between you and Jeje for using this website and our services: bus seats, Jeje Charter, Jeje Prestige, Jeje Concierge, Jeje Express parcels and Jeje Business.",
      "Jeje is currently a portfolio demonstration. Payments are simulated and no money is taken. Never enter real card details.",
      "By creating an account or booking, you agree to these terms and to our Privacy Policy. Nothing in these terms takes away rights you have under Nigerian law, including the Federal Competition and Consumer Protection Act 2018.",
    ],
  },
  {
    id: "account",
    title: "2. Your account",
    paragraphs: [
      "You must be at least 18 to create an account. You can book for other passengers if you have their permission to share their details with us.",
      "Give accurate details, including the NIN or passport number you will show at boarding. Keep your password private; you are responsible for bookings made from your account.",
      "You can delete your account at any time from your account page. We may suspend an account used for fraud, abuse of staff or passengers, or to break these terms.",
    ],
  },
  {
    id: "booking",
    title: "3. Booking seats",
    paragraphs: [
      "When you choose seats we hold them for 10 minutes while you pay. If the hold runs out, the seats go back on sale.",
      "A booking is confirmed only when payment succeeds and you receive your boarding passes. Each seat has its own ticket number and QR code.",
      "Arrive at the terminal at least 30 minutes before departure with the ID you registered. We may refuse boarding if the ID does not match the ticket, or if you arrive after the bus has left.",
    ],
  },
  {
    id: "prices",
    title: "4. Prices and payment",
    paragraphs: [
      "Prices are in Nigerian naira and include all charges shown at checkout. The price you pay is the price on the payment page when you pay.",
      `Loyalty discounts and promo codes together never take more than ${MAX_DISCOUNT_PERCENT}% off a booking. Promo codes have their own dates and limits, and can't be exchanged for cash.`,
    ],
  },
  {
    id: "cancellations",
    title: "5. Cancellations and refunds",
    paragraphs: ["You can cancel some or all seats from your account up to departure. The refund depends on how long before departure you cancel:"],
    list: refundList,
  },
  {
    id: "changes",
    title: "6. Delays and changes by Jeje",
    paragraphs: [
      "Road, weather and security conditions in Nigeria can delay trips. We post delays on your booking page and email you.",
      "If we cancel a departure, you can choose a full refund or a seat on another departure on the same route at no extra cost.",
    ],
  },
  {
    id: "conduct",
    title: "7. Luggage and conduct",
    paragraphs: [
      "Each passenger may bring one bag in the hold and one small bag on board. Ask at the terminal before bringing anything large, fragile or alive.",
      "No smoking, alcohol, weapons, or anything dangerous or illegal. Follow the driver's safety instructions and wear a seat belt where fitted. We may remove anyone who endangers or harasses others.",
    ],
  },
  {
    id: "express",
    title: "8. Jeje Express parcels",
    paragraphs: [
      "You confirm that what you send matches your description and is packed safely. We don't carry:",
    ],
    list: [
      ...PROHIBITED,
      `Parcels are covered only up to the declared value you paid cover for, and never more than ${formatNaira(PARCEL_MAX_DECLARED_NGN)}. Parcels not collected within 7 days of arrival may be returned or disposed of.`,
    ],
  },
  {
    id: "charter",
    title: "9. Jeje Charter and Prestige",
    paragraphs: ["When you hire a whole vehicle:"],
    list: [...CHARTER_TERMS, "Door-to-door service covers one pickup and one drop-off address per leg."],
  },
  {
    id: "memberships",
    title: "10. Jeje Concierge and Jeje Business",
    paragraphs: [
      `Jeje Concierge costs ${formatNaira(CONCIERGE_PRICE_NGN)} for one year from the day it starts and is not refundable once it starts. Its benefits apply only to the member's own bookings.`,
      "Jeje Business accounts are run by the company's travel admins. Trips you mark as work trips are shown to them; your other trips are not. When you leave a company, past work trips stay on its report.",
    ],
  },
  {
    id: "reviews",
    title: "11. Reviews",
    paragraphs: [
      "Reviews must be about your own trip and be honest. Don't include personal details, hate, threats or advertising. We may hide reviews that break these rules, and we may reply publicly. We never edit your words.",
    ],
  },
  {
    id: "safety",
    title: "12. Safety features",
    paragraphs: [
      "Live tracking and the help button are there to help, but they depend on phone signal and are not an emergency service. In an emergency, call 112 first.",
    ],
  },
  {
    id: "liability",
    title: "13. Our responsibility to you",
    paragraphs: [
      "We carry passengers and parcels with reasonable care and skill. We are not responsible for losses we could not reasonably foresee or prevent, or for valuables left unattended.",
      "Nothing in these terms limits our responsibility for death or personal injury caused by our negligence, or for anything else that can't be limited under Nigerian law.",
    ],
  },
  {
    id: "law",
    title: "14. Changes and governing law",
    paragraphs: [
      "We may update these terms. We'll show the date at the top, and ask you to agree again if the change is significant. Bookings already made keep the terms in force when you booked.",
      "These terms are governed by the laws of the Federal Republic of Nigeria. We'll try to resolve any complaint through customer care first.",
    ],
  },
  {
    id: "contact",
    title: "15. Contact",
    paragraphs: [`Customer care: ${SUPPORT_CONTACT.email}, ${SUPPORT_CONTACT.phoneDisplay}. ${SUPPORT_CONTACT.hours}.`],
  },
];

export const PRIVACY: LegalSection[] = [
  {
    id: "who",
    title: "1. Who we are",
    paragraphs: [
      "Jeje is the data controller for the personal data described here. We follow the Nigeria Data Protection Act 2023. This policy explains what we collect, why, and your rights.",
    ],
  },
  {
    id: "collect",
    title: "2. What we collect",
    paragraphs: ["We collect only what we need to run your trips:"],
    list: [
      "Account details: your name, email, phone number, nationality and password (stored securely by our login provider; we never see it).",
      "Identity number: your NIN, or your passport number and issuing country. We check its format only, never show it in full, and never print it on tickets or emails.",
      "Bookings: trips, seats, the passengers you book for, and the result of each payment. We never store card numbers, expiry dates or CVV codes.",
      "Parcels and charters: sender and receiver names and phone numbers, addresses you give for pickup and drop-off, and notes for the driver.",
      "Location: only if you choose to share it when you press the help button. Crew phones report the bus's position during a trip.",
      "Messages to customer care, ratings and reviews, and, if you use Jeje Business, your company membership and work trips.",
      "A small number of cookies: to keep you signed in, remember your language, and remember that you've seen the intro. We don't use advertising cookies.",
    ],
  },
  {
    id: "why",
    title: "3. Why we use it",
    paragraphs: [
      "To provide what you booked (contract), to check identity at boarding and keep passengers safe (legitimate interest and legal obligation), to send booking emails and trip updates, to give loyalty and referral rewards, and to answer your messages.",
      "We don't sell your data, and we don't use it for advertising.",
    ],
  },
  {
    id: "share",
    title: "4. Who we share it with",
    paragraphs: ["We share data only as needed to run the service:"],
    list: [
      "Our service providers: Supabase (database and login), Vercel (website hosting) and Resend (email). They process data only on our instructions.",
      "Drivers and terminal staff: the passenger names and seats on their trip.",
      "People you choose: family who open a trip link you share, and your company's travel admins for trips you mark as work trips.",
      "Authorities, when the law requires it, for example the police or the FRSC.",
    ],
  },
  {
    id: "transfers",
    title: "5. Where it is stored",
    paragraphs: [
      "Our providers may store data outside Nigeria. When they do, we rely on safeguards allowed under the NDPA, such as contractual protections.",
    ],
  },
  {
    id: "keep",
    title: "6. How long we keep it",
    paragraphs: [
      "We keep your account while it is open. When you delete it, we remove your profile and identity number; booking records we must keep for accounting and safety are kept without your account attached.",
      "Live bus positions and share links are kept only as long as needed for the trip and its follow-up.",
    ],
  },
  {
    id: "rights",
    title: "7. Your rights",
    paragraphs: [
      "You can ask to see, correct, download or delete your data, object to how we use it, or withdraw consent you gave (for example to a public review). Most of this you can do from your account; for anything else, contact customer care.",
      "If you're unhappy with our answer, you can complain to the Nigeria Data Protection Commission (NDPC).",
    ],
  },
  {
    id: "security",
    title: "8. Security",
    paragraphs: [
      "Data is encrypted in transit, and database rules make sure each passenger can read only their own bookings. Staff see only what their role needs.",
    ],
  },
  {
    id: "children",
    title: "9. Children",
    paragraphs: ["Accounts are for adults. A parent or guardian can book for a child and is responsible for the child's details."],
  },
  {
    id: "changes",
    title: "10. Changes and contact",
    paragraphs: [
      "We'll show the date of any change at the top of this page, and ask you to agree again if it is significant.",
      `Questions about your data: ${SUPPORT_CONTACT.email}.`,
    ],
  },
];
