"use client";

import { useCallback, useState } from "react";
import { ArrowRightIcon, CheckIcon } from "@/components/icons";
import { useVehicleChoiceListener } from "@/lib/use-vehicle-choice";
import { announceVehicleChoice, HOME_VEHICLE_FIELD_ID } from "@/lib/vehicle-choice";

/**
 * Toggle on a home page ride card. Choosing a ride sets the search form's vehicle
 * field and brings it into view; choosing it again clears the choice. The button's
 * ::after covers the whole card, so the card itself is clickable.
 */
export function RideChoiceButton({ slug, name }: { slug: string; name: string }) {
  const [chosen, setChosen] = useState("");
  const onChoice = useCallback((next: string) => setChosen(next), []);
  useVehicleChoiceListener(onChoice);
  const selected = chosen === slug;

  function choose() {
    announceVehicleChoice(selected ? "" : slug);
    if (selected) return;
    const field = document.getElementById(HOME_VEHICLE_FIELD_ID);
    if (!field) return;
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    field.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "center" });
    field.focus({ preventScroll: true });
  }

  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={choose}
      className={`inline-flex items-center gap-2 rounded-full border px-4 py-2 text-sm font-medium transition duration-200 after:absolute after:inset-0 after:rounded-[inherit] after:content-[''] ${
        selected
          ? "border-accent/70 bg-accent text-on-accent shadow-glow-sm"
          : "border-accent/40 bg-accent/10 text-accent hover:bg-accent/20"
      }`}
    >
      {selected ? <CheckIcon className="size-4" /> : <ArrowRightIcon className="size-4" />}
      Choose {name}
    </button>
  );
}
