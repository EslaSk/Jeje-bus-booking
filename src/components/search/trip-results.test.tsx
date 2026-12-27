import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import type { TripListing } from "@/lib/types";
import { TripResults } from "./trip-results";

vi.mock("next/link", () => ({
  default: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));

function trip(overrides: Partial<TripListing>): TripListing {
  return {
    tripId: "t1",
    departureAt: "2026-12-22T06:00:00Z", // 07:00 Lagos
    pricePerSeatNgn: 5000,
    routeId: "r",
    origin: "Lagos",
    originTerminal: "Ojota Terminal",
    destination: "Ibadan",
    destinationTerminal: "Iwo Road Terminal",
    distanceKm: 128,
    vehicleTypeSlug: "minibus",
    vehicleTypeName: "Standard minibus",
    amenities: [],
    hasToilet: false,
    seatCount: 18,
    seatsLeft: 10,
    ...overrides,
  };
}

const trips = [
  trip({ tripId: "minibus-early" }),
  trip({
    tripId: "comfort",
    departureAt: "2026-12-22T08:00:00Z",
    pricePerSeatNgn: 12000,
    vehicleTypeSlug: "comfort",
    vehicleTypeName: "Comfort ride",
    seatCount: 7,
    seatsLeft: 2,
  }),
  trip({ tripId: "sold-out", departureAt: "2026-12-22T13:00:00Z", seatsLeft: 0 }),
];

describe("TripResults", () => {
  it("lists every trip with price in naira and a seats-left label", () => {
    render(<TripResults trips={trips} />);
    const cards = screen.getAllByRole("article");
    expect(cards).toHaveLength(3);
    expect(within(cards[0]).getByText("07:00")).toBeInTheDocument();
    expect(within(cards[0]).getByText("₦5,000")).toBeInTheDocument();
    expect(within(cards[0]).getByText("10 of 18 seats left")).toBeInTheDocument();
    expect(within(cards[1]).getByText("Only 2 seats left")).toBeInTheDocument();
  });

  it("puts sold-out trips last, with a waitlist link instead of seats", () => {
    render(<TripResults trips={trips} />);
    const last = screen.getAllByRole("article")[2];
    expect(within(last).getAllByText("Sold out").length).toBeGreaterThan(0);
    const links = within(last).getAllByRole("link");
    expect(links).toHaveLength(1);
    expect(links[0]).toHaveAttribute("href", expect.stringMatching(/\/trips\/[^/]+\/waitlist$/));
    expect(links[0]).toHaveAccessibleName(/Join the waitlist/);
  });

  it("filters by vehicle type with a pressed chip, and clears", async () => {
    const user = userEvent.setup();
    render(<TripResults trips={trips} />);

    const chip = screen.getByRole("button", { name: "Comfort ride" });
    await user.click(chip);
    expect(chip).toHaveAttribute("aria-pressed", "true");
    expect(screen.getAllByRole("article")).toHaveLength(1);
    expect(screen.getByText("Showing 1 of 3 trips")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Clear filters" }));
    expect(screen.getAllByRole("article")).toHaveLength(3);
  });

  const allTypes = [
    { slug: "minibus", name: "Standard minibus" },
    { slug: "comfort", name: "Comfort ride" },
    { slug: "coach", name: "Long-distance coach" },
  ];

  it("shows every vehicle type as a chip when given the full list, even with one type running", () => {
    const coachOnly = [trip({ tripId: "c1", vehicleTypeSlug: "coach", vehicleTypeName: "Long-distance coach" })];
    render(<TripResults trips={coachOnly} vehicleTypes={allTypes} />);
    for (const t of allTypes) expect(screen.getByRole("button", { name: t.name })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Comfort ride" })).toHaveAttribute("title", "None on this route today");
  });

  it("starts filtered to the vehicle chosen before searching", () => {
    render(<TripResults trips={trips} vehicleTypes={allTypes} initialVehicle="comfort" />);
    expect(screen.getByRole("button", { name: "Comfort ride" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getAllByRole("article")).toHaveLength(1);
  });

  it("ignores an unknown initial vehicle", () => {
    render(<TripResults trips={trips} vehicleTypes={allTypes} initialVehicle="hovercraft" />);
    expect(screen.getAllByRole("article")).toHaveLength(3);
  });

  it("explains when the chosen vehicle doesn't run here and links to routes that have it", () => {
    render(
      <TripResults
        trips={trips}
        vehicleTypes={allTypes}
        initialVehicle="coach"
        date="2026-12-24"
        routesByVehicle={{
          coach: [
            { origin: "Abuja", destination: "Lagos" },
            { origin: "Lagos", destination: "Ibadan" },
          ],
        }}
      />,
    );
    expect(screen.queryAllByRole("article")).toHaveLength(0);
    expect(screen.getByText("No Long-distance coach trips from Lagos to Ibadan on this day.")).toBeInTheDocument();
    const link = screen.getByRole("link", { name: /Abuja → Lagos/ });
    expect(link).toHaveAttribute("href", "/search?from=Abuja&to=Lagos&date=2026-12-24&vehicle=coach");
    // the current route is not suggested to itself
    expect(screen.queryByRole("link", { name: /Lagos → Ibadan/ })).not.toBeInTheDocument();
  });

  it("links each bookable trip to its seat page with a descriptive label", () => {
    render(<TripResults trips={trips} />);
    expect(
      screen.getByRole("link", { name: "Choose seats on the 07:00 Standard minibus to Ibadan" }),
    ).toHaveAttribute("href", "/trips/minibus-early");
  });
});
