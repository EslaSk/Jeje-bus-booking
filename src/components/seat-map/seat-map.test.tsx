import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { describe, expect, it } from "vitest";
import { parseLayout, toggleSeat, type OccupiedStatus } from "@/lib/seats";
import { COACH_LAYOUT, COMFORT_LAYOUT } from "@/test/layouts";
import { SeatMap } from "./seat-map";

const occupied = new Map<string, OccupiedStatus>([
  ["1C", "held"],
  ["1D", "taken"],
]);

function Harness({ layout = COACH_LAYOUT }: { layout?: unknown }) {
  const [selected, setSelected] = useState<string[]>([]);
  return (
    <SeatMap
      layout={parseLayout(layout)}
      hasToilet
      occupied={occupied}
      selected={selected}
      formattedPrice="₦5,000"
      vehicleName="Long-distance coach"
      onSeatPress={(seat) => {
        const r = toggleSeat(selected, seat, occupied);
        if (r.ok) setSelected(r.selected);
      }}
    />
  );
}

describe("SeatMap", () => {
  it("draws one labelled button per seat from the layout", () => {
    render(<Harness />);
    expect(screen.getAllByRole("button")).toHaveLength(50);
    expect(screen.getByRole("button", { name: "Seat 4B, available, ₦5,000" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Seat 1C, held by another passenger" })).toHaveAttribute(
      "aria-disabled",
      "true",
    );
    expect(screen.getByRole("button", { name: "Seat 1D, taken" })).toHaveAttribute("aria-disabled", "true");
  });

  it("draws the Sienna's 7 seats with the same component", () => {
    render(<Harness layout={COMFORT_LAYOUT} />);
    expect(screen.getAllByRole("button")).toHaveLength(7);
  });

  it("selects on tap and deselects on a second tap", async () => {
    const user = userEvent.setup();
    render(<Harness />);
    await user.click(screen.getByRole("button", { name: /^Seat 4B/ }));
    const seat = screen.getByRole("button", { name: "Seat 4B, selected, ₦5,000" });
    expect(seat).toHaveAttribute("aria-pressed", "true");
    await user.click(seat);
    expect(screen.getByRole("button", { name: "Seat 4B, available, ₦5,000" })).toHaveAttribute("aria-pressed", "false");
  });

  it("does not select held or taken seats", async () => {
    const user = userEvent.setup();
    render(<Harness />);
    await user.click(screen.getByRole("button", { name: /^Seat 1D/ }));
    expect(screen.getByRole("button", { name: "Seat 1D, taken" })).toHaveAttribute("aria-pressed", "false");
  });

  it("supports keyboard: one tab stop, arrows to move, Space to select", async () => {
    const user = userEvent.setup();
    render(<Harness />);
    await user.tab();
    expect(screen.getByRole("button", { name: /^Seat 1A/ })).toHaveFocus();
    await user.keyboard("{ArrowRight}{ArrowDown}");
    const target = screen.getByRole("button", { name: /^Seat 2B/ });
    expect(target).toHaveFocus();
    await user.keyboard(" ");
    expect(target).toHaveAttribute("aria-pressed", "true");
    // only the focused seat is in the tab order
    expect(screen.getAllByRole("button").filter((b) => b.tabIndex === 0)).toHaveLength(1);
  });
});
