import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

vi.mock("@/app/bookings/safety-actions", () => ({ raiseAlert: vi.fn(async () => ({ sent: true })) }));

import { EmergencyPanel } from "./emergency-panel";

describe("EmergencyPanel", () => {
  it("shows 112 first, then FRSC and Jeje, then the alert form", async () => {
    render(<EmergencyPanel reference="JJ-4KQ9TX" careTel="tel:+2348000000000" careDisplay="+234 800 000 0000" />);
    const toggle = screen.getByRole("button", { name: "I need help" });
    expect(toggle).toHaveAttribute("aria-expanded", "false");
    await userEvent.click(toggle);
    expect(toggle).toHaveAttribute("aria-expanded", "true");

    const links = within(screen.getByTestId("emergency")).getAllByRole("link");
    expect(links[0]).toHaveAttribute("href", "tel:112");
    expect(links[0]).toHaveTextContent("Call 112 (emergency)");
    expect(links[1]).toHaveAttribute("href", "tel:122");
    expect(links[2]).toHaveAttribute("href", "tel:+2348000000000");
    expect(screen.getByRole("radio", { name: "Emergency" })).toBeChecked();
    expect(screen.getByRole("checkbox", { name: "Send my location" })).toBeChecked();
    expect(screen.getByRole("button", { name: "Send alert to Jeje" })).toBeInTheDocument();
  });
});
