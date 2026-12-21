import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { parseLayout } from "@/lib/seats";
import { MINIBUS_LAYOUT } from "@/test/layouts";
import { SeatPicker } from "./seat-picker";

const push = vi.fn();
const refresh = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ push, refresh }) }));

const holdSeats = vi.fn();
vi.mock("@/app/book/actions", () => ({ holdSeats: (...args: unknown[]) => holdSeats(...args) }));

const TRIP = "0b7d4c35-9a52-4f8e-8d4b-7c106f1c2a9e";

function renderPicker(ownHold: { reference: string; seats: string[] } | null = null) {
  return render(
    <SeatPicker
      tripId={TRIP}
      ownHold={ownHold}
      layout={parseLayout(MINIBUS_LAYOUT)}
      hasToilet={false}
      occupied={[{ seatNumber: "1A", status: "taken" }]}
      pricePerSeatNgn={8000}
      vehicleName="Standard minibus"
    />,
  );
}

/** The desktop summary panel (the phone bar has its own Continue button). */
const panel = () => within(screen.getByTestId("seat-total").closest("div.hidden") as HTMLElement);

beforeEach(() => {
  push.mockReset();
  refresh.mockReset();
  holdSeats.mockReset();
});

describe("SeatPicker holding seats", () => {
  it("keeps Continue disabled until a seat is chosen", () => {
    renderPicker();
    expect(panel().getByRole("button", { name: /continue/i })).toBeDisabled();
  });

  it("holds the chosen seats and opens the booking page", async () => {
    holdSeats.mockResolvedValue({ ok: true, reference: "JJ-4KQ9TX" });
    const user = userEvent.setup();
    renderPicker();

    await user.click(screen.getByRole("button", { name: /^Seat 1B, available/ }));
    await user.click(screen.getByRole("button", { name: /^Seat 2A, available/ }));
    await user.click(panel().getByRole("button", { name: /continue/i }));

    expect(holdSeats).toHaveBeenCalledWith(TRIP, ["1B", "2A"]);
    expect(push).toHaveBeenCalledWith("/book/JJ-4KQ9TX");
  });

  it("says which seat was just taken, drops it, and refreshes the map", async () => {
    holdSeats.mockResolvedValue({ ok: false, error: { kind: "seat_taken", seats: ["1B"] } });
    const user = userEvent.setup();
    renderPicker();

    await user.click(screen.getByRole("button", { name: /^Seat 1B, available/ }));
    await user.click(screen.getByRole("button", { name: /^Seat 2A, available/ }));
    await user.click(panel().getByRole("button", { name: /continue/i }));

    expect(await screen.findByTestId("hold-error")).toHaveTextContent("Seat 1B was just taken. Please choose another seat.");
    expect(refresh).toHaveBeenCalled();
    expect(push).not.toHaveBeenCalled();
    expect(panel().getByRole("list", { name: "Selected seats" })).toHaveTextContent("2A");
    expect(panel().getByRole("list", { name: "Selected seats" })).not.toHaveTextContent("1B");
  });

  it("starts from this device's existing hold and reuses it when nothing changed", async () => {
    const user = userEvent.setup();
    renderPicker({ reference: "JJ-ABCDEF", seats: ["3A", "3B"] });

    expect(screen.getByRole("button", { name: /^Seat 3A, selected/ })).toHaveAttribute("aria-pressed", "true");
    await user.click(panel().getByRole("button", { name: /continue/i }));

    expect(holdSeats).not.toHaveBeenCalled();
    expect(push).toHaveBeenCalledWith("/book/JJ-ABCDEF");
  });

  it("makes a new hold when the passenger changes an existing selection", async () => {
    holdSeats.mockResolvedValue({ ok: true, reference: "JJ-NEWREF" });
    const user = userEvent.setup();
    renderPicker({ reference: "JJ-ABCDEF", seats: ["3A", "3B"] });

    await user.click(screen.getByRole("button", { name: /^Seat 3B, selected/ }));
    await user.click(panel().getByRole("button", { name: /continue/i }));

    expect(holdSeats).toHaveBeenCalledWith(TRIP, ["3A"]);
    expect(push).toHaveBeenCalledWith("/book/JJ-NEWREF");
  });
});
