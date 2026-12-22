import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { SearchForm } from "@/components/search/search-form";
import { HOME_VEHICLE_FIELD_ID } from "@/lib/vehicle-choice";
import { RideChoiceButton } from "./ride-choice-button";

vi.mock("next/form", () => ({
  default: ({ children, action, ...rest }: { children: React.ReactNode; action: string }) => (
    <form action={action} {...rest}>
      {children}
    </form>
  ),
}));

const vehicleTypes = [
  { slug: "minibus", name: "Standard minibus" },
  { slug: "comfort", name: "Comfort ride" },
  { slug: "coach", name: "Long-distance coach" },
];

function renderHome() {
  window.matchMedia = vi.fn().mockReturnValue({ matches: true }) as unknown as typeof window.matchMedia;
  Element.prototype.scrollIntoView = vi.fn();
  render(
    <>
      <SearchForm
        routes={[{ origin: "Lagos", destination: "Ibadan" }]}
        today="2026-12-22"
        maxDate="2027-02-20"
        vehicleTypes={vehicleTypes}
        vehicleFieldId={HOME_VEHICLE_FIELD_ID}
        defaults={{ from: "Lagos", to: "Ibadan", date: "2026-12-22" }}
      />
      {vehicleTypes.map((v) => (
        <RideChoiceButton key={v.slug} slug={v.slug} name={v.name} />
      ))}
    </>,
  );
  return { vehicleField: screen.getByLabelText("Vehicle") as HTMLSelectElement };
}

describe("choosing a ride on the home page", () => {
  it("sets the search form's vehicle, presses that card, and focuses the field", async () => {
    const user = userEvent.setup();
    const { vehicleField } = renderHome();
    expect(vehicleField.value).toBe("");

    await user.click(screen.getByRole("button", { name: "Choose Comfort ride" }));
    expect(vehicleField.value).toBe("comfort");
    expect(screen.getByRole("button", { name: "Choose Comfort ride" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("button", { name: "Choose Long-distance coach" })).toHaveAttribute("aria-pressed", "false");
    expect(vehicleField).toHaveFocus();
  });

  it("clears the choice when the same card is chosen again", async () => {
    const user = userEvent.setup();
    const { vehicleField } = renderHome();
    const card = screen.getByRole("button", { name: "Choose Standard minibus" });
    await user.click(card);
    await user.click(card);
    expect(vehicleField.value).toBe("");
    expect(card).toHaveAttribute("aria-pressed", "false");
  });

  it("presses the matching card when the vehicle is picked in the form", async () => {
    const user = userEvent.setup();
    const { vehicleField } = renderHome();
    await user.selectOptions(vehicleField, "coach");
    expect(screen.getByRole("button", { name: "Choose Long-distance coach" })).toHaveAttribute("aria-pressed", "true");
  });

  it("submits the vehicle with the search", () => {
    const { vehicleField } = renderHome();
    expect(vehicleField).toHaveAttribute("name", "vehicle");
    expect(vehicleField.closest("form")).toHaveAttribute("action", "/search");
  });
});
