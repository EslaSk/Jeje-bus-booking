import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { DailyBarChart } from "./daily-bar-chart";

const points = [
  { day: "2026-12-21", value: 4 },
  { day: "2026-12-22", value: 0 },
  { day: "2026-12-23", value: 9 },
];

describe("DailyBarChart", () => {
  it("draws one hit target per day, labelled for screen readers", () => {
    render(<DailyBarChart title="Seats sold" kind="count" points={points} />);
    const bars = screen.getAllByRole("button");
    expect(bars).toHaveLength(3);
    expect(bars[2]).toHaveAccessibleName("Wednesday, 23 December: 9");
    expect(screen.getByText("Total 13")).toBeInTheDocument();
  });

  it("shows a tooltip on hover and keyboard focus", async () => {
    const user = userEvent.setup();
    render(<DailyBarChart title="Revenue" kind="naira" points={points.map((p) => ({ ...p, value: p.value * 5000 }))} />);
    await user.hover(screen.getAllByRole("button")[0]);
    expect(screen.getByRole("tooltip")).toHaveTextContent("₦20,000");
    await user.unhover(screen.getAllByRole("button")[0]);
    expect(screen.queryByRole("tooltip")).not.toBeInTheDocument();
    await user.tab();
    expect(screen.getByRole("tooltip")).toHaveTextContent("Monday, 21 December");
  });

  it("has the same numbers as a table", () => {
    render(<DailyBarChart title="Seats sold" kind="count" points={points} />);
    const rows = within(screen.getByRole("table", { hidden: true })).getAllByRole("row", { hidden: true });
    expect(rows).toHaveLength(4);
    expect(rows[3]).toHaveTextContent("9");
  });
});
