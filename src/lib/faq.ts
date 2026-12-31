import { CHARTER_MAX_DAYS_AHEAD, CHARTER_NOTICE_HOURS } from "./charter/charters";
import { PROHIBITED } from "./express/parcels";
import { LOYALTY_LEVELS, NAIRA_PER_POINT } from "./loyalty";
import { formatNaira } from "./money";
import {
  CHARTER_MAX_NIGHTS,
  CONCIERGE_PRESTIGE_PERCENT,
  CONCIERGE_PRICE_NGN,
  MAX_COMBINED_DISCOUNT_PERCENT,
  PARCEL_BANDS,
  PARCEL_FRAGILE_NGN,
  PARCEL_MAX_DECLARED_NGN,
  PRESTIGE_DOOR_TO_DOOR_NGN,
} from "./pricing";
import { REFUND_TIERS } from "./refunds";

/**
 * Frequently asked questions, in one place: the FAQ page, the Help page and
 * the search-engine markup all read this list. Answers are plain text so they
 * can be searched; numbers come from the same constants the app uses, so an
 * answer never drifts from the rule.
 */

export type FaqItem = { id: string; q: string; a: string; link?: { href: string; label: string } };
export type FaqSection = { id: string; title: string; items: FaqItem[] };

const silver = LOYALTY_LEVELS.find((l) => l.level === "silver")!;
const refunds = REFUND_TIERS.map((t) => `${t.percent}% back ${t.label.charAt(0).toLowerCase()}${t.label.slice(1)}`).join("; ");
const bands = Object.values(PARCEL_BANDS)
  .map((b) => `${b.label} (up to ${b.maxKg} kg, ${b.dimensions.replace("up to ", "")})`)
  .join(", ");

export const FAQ_SECTIONS: FaqSection[] = [
  {
    id: "booking",
    title: "Booking and seats",
    items: [
      {
        id: "how-to-book",
        q: "How do I book a seat?",
        a: "Search your route and date, pick a departure, choose your seats on the seat map, add each passenger's details and pay. Each seat gets its own boarding pass with a QR code, sent to your email and kept in your account.",
        link: { href: "/search", label: "Search trips" },
      },
      {
        id: "seat-hold",
        q: "How long are my seats held while I pay?",
        a: "10 minutes. The timer shows on the payment page. If it runs out, the seats go back on sale and no money is taken. Start again to pick seats.",
      },
      {
        id: "vehicles",
        q: "What's the difference between the minibus, Comfort and the coach?",
        a: "The Standard minibus is an 18-seater Toyota Hiace, the best value on most routes. Comfort is a Toyota Sienna with 7 passenger seats and more legroom. The Long-distance coach has 50 seats for the longest routes. Each has its own seat map, and the price shows on every seat.",
      },
      {
        id: "sold-out",
        q: "My trip is sold out. What can I do?",
        a: "Join the waitlist from the trip. If seats come free, because someone cancels or a hold runs out, we email you straight away. Seats go to whoever books first, so be quick.",
      },
      {
        id: "account-needed",
        q: "Do I need an account to book?",
        a: "Yes, a free Jeje account. It keeps your tickets, lets you cancel for a refund, earns loyalty points and remembers your saved passengers.",
        link: { href: "/register", label: "Create an account" },
      },
      {
        id: "find-booking",
        q: "How do I find my booking on another phone?",
        a: "Use Find my booking with your reference (it starts with JJ-) and the email or phone you booked with. Or sign in to your account.",
        link: { href: "/bookings", label: "Find my booking" },
      },
    ],
  },
  {
    id: "travel",
    title: "On the day",
    items: [
      {
        id: "boarding",
        q: "How do I board?",
        a: "Arrive at the terminal 30 minutes before departure. Show the QR code on your boarding pass, on your phone or printed, and the ID you registered with: your NIN slip, or your passport if you are not Nigerian. Each seat has its own pass.",
      },
      {
        id: "luggage",
        q: "What can I bring?",
        a: "One bag in the hold and a small bag on your lap or under the seat. Ask at the terminal before bringing anything large, fragile or alive. Never carry anything dangerous or illegal.",
      },
      {
        id: "delays",
        q: "My trip is delayed. Where do I check?",
        a: "Updates from the terminal show on your boarding pass page and in your account, and we email you when a departure is delayed. Once you're on the way, your booking page shows where the bus is.",
      },
      {
        id: "share-trip",
        q: "Can my family follow my trip?",
        a: "Yes. On your booking page, choose Share my trip and send the link on WhatsApp. Anyone with the link sees where the bus is until shortly after you arrive, without an account. You can stop the link at any time.",
      },
      {
        id: "emergency",
        q: "What if something goes wrong on the road?",
        a: "If you're in danger, call 112 (the national emergency number) first. The help button on your booking page also alerts the Jeje control room with your trip and, if you allow it, your location.",
      },
      {
        id: "lost-property",
        q: "I left something on the bus.",
        a: "Report it from the Help page with your trip, your seat and what the item looks like. Crews hand found items to the arrival terminal, and we keep them for 30 days.",
        link: { href: "/help", label: "Report lost property" },
      },
    ],
  },
  {
    id: "payments",
    title: "Payments, changes and refunds",
    items: [
      {
        id: "payment-real",
        q: "Is my payment real?",
        a: "No. Jeje is a portfolio demo: card, bank transfer, OPay and crypto checkouts are simulated, and no money is taken. Never enter real card details.",
      },
      {
        id: "refunds",
        q: "Can I cancel? How much do I get back?",
        a: `Yes, from your account, up to departure: ${refunds}. You can cancel some seats and keep the rest.`,
        link: { href: "/account", label: "Your account" },
      },
      {
        id: "change-trip",
        q: "Can I change my seat or trip?",
        a: "Cancel the seats you don't need (the refund rules apply) and book the new ones. For anything else, send us a message.",
      },
      {
        id: "loyalty",
        q: "How do loyalty discounts work?",
        a: `Every paid trip earns points (1 point per ${formatNaira(NAIRA_PER_POINT)}). After ${silver.minTrips} trips you reach Silver (${silver.percent}% off), then Gold and Platinum as you earn points in your loyalty year. Loyalty and promo codes together never take more than ${MAX_COMBINED_DISCOUNT_PERCENT}% off.`,
      },
      {
        id: "referrals",
        q: "What do I get for inviting friends?",
        a: "Share your referral code from your account. When a friend signs up with it and takes their first trip, you get a free upgrade to a Comfort seat at the minibus fare on a later trip.",
      },
    ],
  },
  {
    id: "express",
    title: "Jeje Express parcels",
    items: [
      {
        id: "parcel-how",
        q: "How does Jeje Express work?",
        a: "Book a parcel on a scheduled bus and pay online. Drop it at the origin terminal before departure. We email you when it arrives, and the receiver collects it with the collection code and a photo ID. We keep parcels for 7 days.",
        link: { href: "/express", label: "Send a parcel" },
      },
      {
        id: "parcel-sizes",
        q: "What sizes can I send?",
        a: `${bands}. Fragile handling costs ${formatNaira(PARCEL_FRAGILE_NGN)} more. You can add cover for a declared value up to ${formatNaira(PARCEL_MAX_DECLARED_NGN)}.`,
      },
      {
        id: "parcel-banned",
        q: "What won't you carry?",
        a: `${PROHIBITED.join("; ")}.`,
      },
      {
        id: "parcel-track",
        q: "How do I track a parcel?",
        a: "Enter the parcel code (it starts with EX-) on the tracking page. Sender and receiver see each step, from dropped off to collected.",
        link: { href: "/express/track", label: "Track a parcel" },
      },
    ],
  },
  {
    id: "charter",
    title: "Charter and Prestige",
    items: [
      {
        id: "charter-how",
        q: "Can I hire a whole bus?",
        a: `Yes. Choose a minibus, Comfort, coach or the Prestige V-Class with a driver, one way or return, with up to ${CHARTER_MAX_NIGHTS} nights away. Book at least ${CHARTER_NOTICE_HOURS} hours and at most ${CHARTER_MAX_DAYS_AHEAD} days ahead. The price covers fuel, tolls and the driver, and the way back on a return trip is 10% off.`,
        link: { href: "/charter", label: "Hire a bus" },
      },
      {
        id: "prestige",
        q: "What is Jeje Prestige?",
        a: `A Mercedes-Benz V-Class with 6 leather captain's chairs, hired as a whole vehicle. It comes with drinks, snacks, a welcome pack and meet & greet. Add door-to-door pickup and drop-off for ${formatNaira(PRESTIGE_DOOR_TO_DOOR_NGN)} a leg.`,
        link: { href: "/prestige", label: "About Prestige" },
      },
      {
        id: "concierge",
        q: "What is Jeje Concierge?",
        a: `A yearly membership for ${formatNaira(CONCIERGE_PRICE_NGN)}: ${CONCIERGE_PRESTIGE_PERCENT}% off every Prestige hire, a named concierge on WhatsApp, first pick of the V-Class fleet at busy times, and lounge access with a guest.`,
        link: { href: "/prestige/concierge", label: "Jeje Concierge" },
      },
    ],
  },
  {
    id: "business",
    title: "Jeje Business",
    items: [
      {
        id: "business-what",
        q: "Can my company manage staff travel?",
        a: "Yes. Set up a free company account, invite staff with a link, and they mark trips as work trips. Travel admins see a monthly report of every work trip with what it cost after refunds, and can download it as CSV. Prices are the same as for everyone.",
        link: { href: "/business", label: "Jeje Business" },
      },
      {
        id: "business-privacy",
        q: "Will my company see my personal trips?",
        a: "No. Only trips you mark as work trips go on the company report. Personal trips stay private, and if you leave the company you keep your own account.",
      },
    ],
  },
  {
    id: "account",
    title: "Your account and reviews",
    items: [
      {
        id: "reviews",
        q: "How do reviews work?",
        a: "After you arrive, rate your trip from your booking page. Your rating counts towards the average, but your words only show on the reviews page if you tick Show publicly, and then only with your first name and initial. We hide reviews that are abusive or share personal details.",
        link: { href: "/reviews", label: "Read reviews" },
      },
      {
        id: "language",
        q: "Can I use Jeje in my language?",
        a: "Choose English, Pidgin, Yoruba, Hausa or Igbo at the bottom of any page. The main pages are translated, and more are on the way.",
      },
      {
        id: "my-data",
        q: "What do you do with my ID number?",
        a: "We check its format only and never show it in full, and it never appears on tickets or emails. You can delete your account from your account page.",
      },
    ],
  },
];

export const ALL_FAQ: FaqItem[] = FAQ_SECTIONS.flatMap((s) => s.items);

/** The questions the Help page shows first. */
export const TOP_FAQ_IDS = ["boarding", "refunds", "payment-real", "seat-hold", "delays", "luggage"] as const;
export const TOP_FAQ: FaqItem[] = TOP_FAQ_IDS.map((id) => ALL_FAQ.find((f) => f.id === id)!);

const fold = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9₦%]+/g, " ")
    .trim();

/** Every word of the query must appear in the question or the answer, matched from the start of a word. */
export function searchFaq(query: string, sections: FaqSection[] = FAQ_SECTIONS): FaqSection[] {
  const words = fold(query).split(" ").filter(Boolean);
  if (!words.length) return sections;
  return sections
    .map((s) => ({
      ...s,
      items: s.items.filter((item) => {
        const hay = ` ${fold(`${item.q} ${item.a} ${s.title}`)}`;
        return words.every((w) => hay.includes(` ${w}`));
      }),
    }))
    .filter((s) => s.items.length > 0);
}

/** schema.org FAQPage markup for search engines. */
export function faqJsonLd(items: FaqItem[] = ALL_FAQ) {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: items.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
  };
}
