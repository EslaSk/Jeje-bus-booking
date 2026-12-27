/** English: the source of every key. Other languages must have exactly these keys (checked by TypeScript and a test). */
export const en = {
  "nav.hireBus": "Hire a bus",
  "nav.express": "Jeje Express",
  "nav.findBooking": "Find my booking",
  "nav.liveSeats": "Live seat availability",

  "footer.tagline": "© 2026 Jeje. A portfolio project.",
  "footer.help": "Help and contact",
  "footer.hireBus": "Hire a bus",
  "footer.track": "Track a parcel",
  "footer.operator": "Operator console",
  "footer.demo": "Payments are simulated. No real money is taken. Times shown in Lagos time (WAT).",

  "lang.label": "Language",
  "lang.change": "Change",
  "lang.partial": "Some pages are still in English only.",

  "home.eyebrow": "Intercity travel across Nigeria",
  "home.titleA": "Pick your seat.",
  "home.titleB": "Ride city to city.",
  "home.intro": "Search trips out of Abuja and across the country, choose your exact seat on a live map of the bus, and get a QR ticket for every seat you book.",
  "home.routesEyebrow": "Abuja hub",
  "home.routesTitle": "Popular routes",
  "home.ridesEyebrow": "Fleet",
  "home.ridesTitle": "Choose your ride",

  "search.aria": "Search trips",
  "search.from": "From",
  "search.to": "To",
  "search.leavingFrom": "Leaving from",
  "search.goingTo": "Going to",
  "search.chooseFromFirst": "Choose a departure city first",
  "search.swap": "Swap origin and destination",
  "search.date": "Travel date",
  "search.vehicle": "Vehicle",
  "search.anyVehicle": "Any vehicle",
  "search.find": "Find trips",
  "search.update": "Update",

  "express.title": "Send a parcel on the next bus",
  "express.intro": "Drop it at a Jeje terminal, it rides in the hold of a scheduled bus, and the receiver collects it at the other end with a 4-digit code. Track it the whole way.",
  "charter.title": "Hire the whole vehicle",
  "charter.intro": "A Sienna for the family, a Hiace for the wedding party, or a 50-seat coach for the church or school trip. Your group, your pickup point, a licensed Jeje driver. Instant price, no haggling.",
  "help.title": "Help and contact",
} as const;

export type MessageKey = keyof typeof en;
export type Messages = Record<MessageKey, string>;
