"use client";

import { useId, useMemo, useRef, useState } from "react";
import {
  listSeats,
  nextSeat,
  seatLabel,
  seatState,
  type Direction,
  type OccupiedStatus,
  type SeatLayout,
} from "@/lib/seats";
import { BusShell } from "./bus-shell";
import { busGeometry, toPercentBox } from "./geometry";
import { SeatShape } from "./seat-shape";

const KEY_DIRECTIONS: Record<string, Direction> = {
  ArrowUp: "up",
  ArrowDown: "down",
  ArrowLeft: "left",
  ArrowRight: "right",
};

type Props = {
  layout: SeatLayout;
  hasToilet: boolean;
  occupied: ReadonlyMap<string, OccupiedStatus>;
  selected: readonly string[];
  formattedPrice: string;
  vehicleName: string;
  onSeatPress: (seatNumber: string) => void;
};

/**
 * Top-down vehicle with one button per seat. The same component draws every
 * vehicle type from its layout. Keyboard: Tab enters the map on one seat, arrow
 * keys move between seats (skipping the aisle), Home/End jump to the first and
 * last seat, Enter or Space selects.
 */
export function SeatMap({ layout, hasToilet, occupied, selected, formattedPrice, vehicleName, onSeatPress }: Props) {
  const geometry = useMemo(() => busGeometry(layout), [layout]);
  const seats = useMemo(() => listSeats(layout), [layout]);
  const selectedSet = useMemo(() => new Set(selected), [selected]);
  const buttons = useRef(new Map<string, HTMLButtonElement>());
  const instructionsId = useId();

  const firstOpen = seats.find((s) => !occupied.has(s.seatNumber))?.seatNumber ?? seats[0]?.seatNumber;
  const [focusSeat, setFocusSeat] = useState<string | undefined>(undefined);
  const activeSeat = focusSeat && seats.some((s) => s.seatNumber === focusSeat) ? focusSeat : firstOpen;

  function moveFocus(target: string) {
    setFocusSeat(target);
    const el = buttons.current.get(target);
    el?.focus();
    el?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }

  function onKeyDown(e: React.KeyboardEvent, current: string) {
    const direction = KEY_DIRECTIONS[e.key];
    if (direction) {
      e.preventDefault();
      moveFocus(nextSeat(seats, current, direction));
    } else if (e.key === "Home") {
      e.preventDefault();
      moveFocus(seats[0].seatNumber);
    } else if (e.key === "End") {
      e.preventDefault();
      moveFocus(seats[seats.length - 1].seatNumber);
    }
  }

  return (
    <div
      className="relative mx-auto w-full"
      style={{ maxWidth: Math.round(geometry.width * (layout.columns <= 3 ? 1.3 : 1.05)), aspectRatio: `${geometry.width} / ${geometry.height}` }}
    >
      <BusShell layout={layout} geometry={geometry} hasToilet={hasToilet} />

      <p id={instructionsId} className="sr-only">
        Use the arrow keys to move between seats and Enter or Space to select or deselect a seat. The front of the{" "}
        {vehicleName.toLowerCase()} is at the top.
      </p>
      <div role="group" aria-label={`Seats on this ${vehicleName.toLowerCase()}`} aria-describedby={instructionsId}>
        {seats.map((seat) => {
          const state = seatState(seat.seatNumber, occupied, selectedSet);
          const unavailable = state === "held" || state === "taken";
          return (
            <button
              key={seat.seatNumber}
              ref={(el) => {
                if (el) buttons.current.set(seat.seatNumber, el);
                else buttons.current.delete(seat.seatNumber);
              }}
              type="button"
              data-seat={seat.seatNumber}
              data-state={state}
              tabIndex={seat.seatNumber === activeSeat ? 0 : -1}
              aria-pressed={state === "selected"}
              aria-disabled={unavailable || undefined}
              aria-label={seatLabel(seat.seatNumber, state, formattedPrice)}
              onClick={() => {
                setFocusSeat(seat.seatNumber);
                onSeatPress(seat.seatNumber);
              }}
              onFocus={() => setFocusSeat(seat.seatNumber)}
              onKeyDown={(e) => onKeyDown(e, seat.seatNumber)}
              className={`seat-button absolute rounded-xl ${state === "taken" ? "seat-taken-hatch" : ""}`}
              style={toPercentBox(geometry.seatRect(seat.rowIndex, seat.col), geometry)}
            >
              <svg viewBox="0 0 52 58" className="size-full" aria-hidden="true">
                <SeatShape variant={state} label={seat.seatNumber} />
              </svg>
            </button>
          );
        })}
      </div>
    </div>
  );
}
