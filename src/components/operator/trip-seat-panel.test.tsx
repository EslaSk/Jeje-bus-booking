import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import type { TripBooking } from "@/lib/operator/data";
import { parseLayout } from "@/lib/seats";
import { COMFORT_LAYOUT } from "@/test/layouts";
import { TripSeatPanel } from "./trip-seat-panel";

const booking = (over: Partial<TripBooking>): TripBooking => ({
  bookingId: "b1",
  referenceCode: "JJ-ABCDEF",
  status: "paid",
  passengerName: "Adaeze Okafor",
  phone: "+2348031234567",
  email: "ada@example.com",
  expiresAt: null,
  paidAt: "2026-12-21T09:00:00Z",
  paymentMethod: "card",
  amountPaidNgn: 24000,
  createdAt: "2026-12-21T08:56:00Z",
  tickets: [{ seatNumber: "2A", ticketNumber: "TKT-ABCDEF" }],
  ...over,
});

function setup() {
  render(
    <TripSeatPanel
      layout={parseLayout(COMFORT_LAYOUT)}
      hasToilet={false}
      occupied={[
        { seatNumber: "2A", status: "taken" },
        { seatNumber: "3A", status: "held" },
      ]}
      bookings={[
        booking({}),
        booking({
          bookingId: "b2",
          referenceCode: "JJ-HHHHHH",
          status: "held",
          passengerName: null,
          phone: null,
          expiresAt: "2026-12-21T10:10:00Z",
          tickets: [{ seatNumber: "3A", ticketNumber: "TKT-HHHHHH" }],
        }),
      ]}
      vehicleName="Comfort ride"
      formattedPrice="₦12,000"
    />,
  );
}

describe("TripSeatPanel (operator seat status)", () => {
  it("counts seats by status from the layout", () => {
    setup();
    const legend = screen.getByRole("list", { name: "Seat status" });
    expect(legend).toHaveTextContent("Available (5)");
    expect(legend).toHaveTextContent("Held (unpaid) (1)");
    expect(legend).toHaveTextContent("Sold (1)");
  });

  it("lets every seat be pressed, including sold and held ones", () => {
    setup();
    expect(screen.getByRole("button", { name: "Seat 2A, taken" })).not.toHaveAttribute("aria-disabled");
    expect(screen.getByRole("button", { name: /Seat 3A, held/ })).not.toHaveAttribute("aria-disabled");
  });

  it("shows who holds the pressed seat", async () => {
    setup();
    const user = userEvent.setup();
    const sold = screen.getByRole("button", { name: "Seat 2A, taken" });
    await user.click(sold);
    expect(sold).toHaveAttribute("aria-pressed", "true");
    const details = screen.getByRole("region", { name: "Seat details" });
    expect(details).toHaveTextContent("Adaeze Okafor");
    expect(details).toHaveTextContent("+234 803 123 4567");
    expect(details).toHaveTextContent("TKT-ABCDEF");

    await user.click(screen.getByRole("button", { name: /Seat 3A, held/ }));
    expect(details).toHaveTextContent("Held");
    expect(details).toHaveTextContent("Not entered yet");
    expect(details).toHaveTextContent("Hold ends11:10");

    await user.click(screen.getByRole("button", { name: /Seat 1A, available/ }));
    expect(details).toHaveTextContent("Seat 1A is available.");
  });
});
