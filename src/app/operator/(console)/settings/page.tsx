import type { Metadata } from "next";
import { Suspense } from "react";
import { saveSettings } from "@/app/operator/actions";
import { SettingsForm } from "@/components/operator/settings-form";
import { Notice, PageHeader } from "@/components/operator/ui";
import { requireOwner } from "@/lib/operator/auth";
import { getScheduleLimits } from "@/lib/operator/data";

export const metadata: Metadata = { title: "Settings" };

export default function SettingsPage(props: PageProps<"/operator/settings">) {
  return (
    <div className="space-y-6">
      <PageHeader
        title="Schedule rules"
        description="Limits every trip save is checked against. The defaults follow FRSC guidance for commercial drivers."
      />
      <div className="card p-5 sm:p-6">
        <Suspense fallback={<div className="skeleton h-80" />}>
          <Settings searchParams={props.searchParams} />
        </Suspense>
      </div>
    </div>
  );
}

async function Settings({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireOwner("/operator/settings");
  const [limits, params] = await Promise.all([getScheduleLimits(), searchParams]);
  return (
    <div className="space-y-4">
      {params.saved === "1" && <Notice>Rules saved. New and edited trips use them from now on.</Notice>}
      <SettingsForm action={saveSettings} limits={limits} />
    </div>
  );
}
