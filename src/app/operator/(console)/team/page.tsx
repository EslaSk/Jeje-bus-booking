import type { Metadata } from "next";
import { Suspense } from "react";
import { AddTeamMemberForm, TeamMemberActions } from "@/components/operator/team-forms";
import { ListSkeleton, PageHeader } from "@/components/operator/ui";
import { requireOwner } from "@/lib/operator/auth";
import { createClient } from "@/lib/supabase/server";
import { formatShortDate } from "@/lib/time";

export const metadata: Metadata = { title: "Team" };

export default function TeamPage() {
  return (
    <div className="space-y-6">
      <PageHeader
        title="Team"
        description="Owners see everything, including money, promo codes, and settings. Staff run trips, routes, vehicles, drivers, and bookings, without money figures."
      />
      <Suspense fallback={<ListSkeleton rows={3} />}>
        <Team />
      </Suspense>
    </div>
  );
}

type Member = { user_id: string; full_name: string; role: "owner" | "staff"; created_at: string };

async function Team() {
  const me = await requireOwner("/operator/team");
  const supabase = await createClient();
  const { data, error } = await supabase.from("operators").select("user_id, full_name, role, created_at").order("created_at").returns<Member[]>();
  if (error) throw new Error(`Could not load the team: ${error.message}`);

  return (
    <>
      <ul className="divide-y divide-white/5 rounded-2xl border border-white/10" aria-label="Team members" data-testid="team-list">
        {(data ?? []).map((m) => (
          <li key={m.user_id} className="flex flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="font-medium">
                {m.full_name}
                {m.user_id === me.userId && <span className="ml-2 text-xs text-mist-500">(you)</span>}
              </p>
              <p className="text-xs text-mist-400">
                <span className={m.role === "owner" ? "text-accent" : undefined}>{m.role === "owner" ? "Owner" : "Staff"}</span> · since{" "}
                {formatShortDate(m.created_at)}
              </p>
            </div>
            {m.user_id !== me.userId && <TeamMemberActions userId={m.user_id} role={m.role} name={m.full_name} />}
          </li>
        ))}
      </ul>
      <section aria-labelledby="add-member" className="card space-y-4 p-5 sm:p-6">
        <h2 id="add-member" className="font-display text-lg font-semibold">
          Add a team member
        </h2>
        <AddTeamMemberForm />
      </section>
    </>
  );
}
