/**
 * Prestige lounges, one per city we serve. PLACEHOLDERS: the addresses are
 * illustrative until the owner confirms real premises.
 */
export type Lounge = { city: string; name: string; area: string; hours: string };

export const PRESTIGE_LOUNGES: Lounge[] = [
  { city: "Abuja", name: "Prestige Lounge Maitama", area: "Maitama, beside the Utako terminal shuttle", hours: "05:00 to 22:00" },
  { city: "Lagos", name: "Prestige Lounge Ikeja GRA", area: "Ikeja GRA, 10 minutes from Ojota", hours: "05:00 to 22:00" },
  { city: "Ibadan", name: "Prestige Lounge Jericho", area: "Jericho GRA", hours: "06:00 to 21:00" },
  { city: "Kano", name: "Prestige Lounge Nassarawa", area: "Nassarawa GRA", hours: "06:00 to 21:00" },
  { city: "Enugu", name: "Prestige Lounge Independence Layout", area: "Independence Layout", hours: "06:00 to 21:00" },
  { city: "Port Harcourt", name: "Prestige Lounge Old GRA", area: "Old GRA", hours: "06:00 to 21:00" },
];

export const LOUNGES_ARE_PLACEHOLDERS = true;

export const PRESTIGE_INCLUDED = [
  "Leather recliners with legroom, three rows of 1+1 and a back row of 3",
  "Chilled drinks and Nigerian snacks on board, only on Prestige",
  "A welcome pack: water, hand towel, charger cable and a small chop box",
  "Meet & greet: a host meets you at the lounge or your door and loads your bags",
  "Wi-Fi, USB-C charging and air conditioning",
];
