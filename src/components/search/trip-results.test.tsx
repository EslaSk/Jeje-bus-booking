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

  it("puts sold-out trips last with no booking link", () => {
    render(<TripResults trips={trips} />);
    const last = screen.getAllByRole("article")[2];
    expect(within(last).getAllByText("Sold out").length).toBeGreaterThan(0);
    expect(within(last).queryByRole("link")).not.toBeInTheDocument();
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

  it("links each bookable trip to its seat page with a descriptive label", () => {
    render(<TripResults trips={trips} />);
    expect(
      screen.getByRole("link", { name: "Choose seats on the 07:00 Standard minibus to Ibadan" }),
    ).toHaveAttribute("href", "/trips/minibus-early");
  });
});
