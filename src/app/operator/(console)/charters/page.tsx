import type { Metadata } from "next";
import { io } from "next/cache";
import { Suspense } from "react";
import { CharterCrewForm, CharterStatusButton } from "@/components/charter/charter-crew-form";
import { EmptyState, ListSkeleton, PageHeader } from "@/components/operator/ui";
import { CHARTER_STATUS_LABELS } from "@/lib/charter/charters";
import { listChartersForOperator, type Charter } from "@/lib/charter/data";
import { formatNaira } from "@/lib/money";
import { requireOperator } from "@/lib/operator/auth";
import { listDrivers, listVehicles, type OperatorDriver, type OperatorVehicle } from "@/lib/operator/data";
import { formatNigerianPhone } from "@/lib/passenger";
import { formatShortDate, formatTime } from "@/lib/time";

export const metadata: Metadata = { title: "Charters" };

export default function ChartersPage() {
  return (
    <div className="space-y-6">
      <PageHeader title="Charters" description="Whole-vehicle hires. Assign a vehicle and a driver to each paid charter; the customer is emailed their name and plate." />
      <Suspense fallback={<ListSkeleton rows={5} />}>
        <Charters />
      </Suspense>
    </div>
  );
}

async function Charters() {
  const operator = await requireOperator("/operator/charters");
  await io();
  const now = currentTime();
  const since = new Date(now - 7 * 86_400_000).toISOString();
  const [charters, vehicles, drivers] = await Promise.all([listChartersForOperator(since), listVehicles(), listDrivers()]);
  const waiting = charters.filter((c) => c.status === "paid");
  const rest = charters.filter((c) => c.status !== "paid");
  const props = { vehicles, drivers: drivers.filter((d) => d.active), showMoney: operator.role === "owner", now };

  return (
    <>
      <section aria-labelledby="waiting-title" className="space-y-3">
        <h2 id="waiting-title" className="font-display text-lg font-semibold">
          Needs a crew ({waiting.length})
        </h2>
        {waiting.length ? <CharterList charters={waiting} {...props} /> : <EmptyState title="All crewed">Every paid charter has a vehicle and a driver.</EmptyState>}
      </section>
      <section aria-labelledby="rest-title" className="space-y-3">
        <h2 id="rest-title" className="font-display text-lg font-semibold">
          Confirmed and recent ({rest.length})
        </h2>
        {rest.length ? <CharterList charters={rest} {...props} /> : <p className="text-sm text-mist-400">Nothing here yet.</p>}
      </section>
    </>
  );
}

/** Read once per request, after io(). */
const currentTime = () => Date.now();

function CharterList({
  charters,
  vehicles,
  drivers,
  showMoney,
  now,
}: {
  charters: Charter[];
  vehicles: OperatorVehicle[];
  drivers: OperatorDriver[];
  showMoney: boolean;
  now: number;
}) {
  return (
    <ul className="space-y-2.5" data-testid="charter-list">
      {charters.map((c) => {
        const open = c.status === "paid" || c.status === "confirmed";
        return (
          <li key={c.id} className="card space-y-3 p-4" data-testid="charter-row">
            <div className="flex flex-wrap items-start justify-between gap-3 text-sm">
              <div className="min-w-0">
                <p className="flex flex-wrap items-center gap-2">
                  <span className="font-mono font-semibold">{c.code}</span>
                  <span className="rounded-full border border-white/10 px-2 py-0.5 text-xs text-mist-300">{CHARTER_STATUS_LABELS[c.status]}</span>
                </p>
                <p className="mt-1 text-mist-300">
                  {c.vehicleType.name} · {c.origin} → {c.destination}
                  {c.returnAt ? " and back" : ""} · {c.passengerCount} people{showMoney ? ` · ${formatNaira(c.priceNgn)}` : ""}
                </p>
                <p className="text-xs text-mist-400">
                  Pickup {formatShortDate(c.pickupAt)} {formatTime(c.pickupAt)} at {c.pickupPoint}
                  {c.doorToDoor ? ` · door-to-door, drop-off at ${c.dropoffPoint}` : ""}
                  {c.returnAt ? ` · return ${formatShortDate(c.returnAt)} ${formatTime(c.returnAt)}` : ""}
                </p>
                <p className="text-xs text-mist-400">
                  Contact {c.contactName}, {formatNigerianPhone(c.contactPhone)}
                  {c.notes ? ` · "${c.notes}"` : ""}
                </p>
              </div>
              <div className="flex gap-2">
                {c.status === "confirmed" && Date.parse(c.pickupAt) <= now && <CharterStatusButton charterId={c.id} status="completed" label="Mark completed" />}
                {open && <CharterStatusButton charterId={c.id} status="cancelled" label="Cancel" />}
              </div>
            </div>
            {open && (
              <CharterCrewForm
                key={`${c.vehicleId}-${c.driverId}`}
                charterId={c.id}
                code={c.code}
                vehicles={vehicles.filter((v) => v.vehicleType.id === c.vehicleType.id).map((v) => ({ id: v.id, label: `${v.name} (${v.plateNumber})` }))}
                drivers={drivers.map((d) => ({ id: d.id, label: `${d.fullName}, ${d.yearsDriving} yrs` }))}
                current={{ vehicleId: c.vehicleId, driverId: c.driverId }}
              />
            )}
          </li>
        );
      })}
    </ul>
  );
}
