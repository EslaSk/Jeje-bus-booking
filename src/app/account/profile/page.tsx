import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { AuthShell } from "@/components/auth/auth-shell";
import { ProfileForm } from "@/components/auth/profile-form";
import { getPassengerSession } from "@/lib/auth/passenger";
import { PROFILE, safeNext, SIGN_IN, withNext } from "@/lib/auth/paths";
import { maskId } from "@/lib/identity";
import { TERMS_VERSION } from "@/lib/legal";
import { normalizeReferralCode } from "@/lib/referral";

export const metadata: Metadata = { title: "Your details", robots: { index: false } };

export default function ProfilePage(props: PageProps<"/account/profile">) {
  return (
    <Suspense fallback={<AuthShell title="Your details">{<div className="skeleton h-96" />}</AuthShell>}>
      <ProfileBody searchParams={props.searchParams} />
    </Suspense>
  );
}

async function ProfileBody({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const params = await searchParams;
  const next = typeof params.next === "string" ? safeNext(params.next) : undefined;
  const session = await getPassengerSession();
  if (session.status === "signed-out") redirect(withNext(SIGN_IN, withNext(PROFILE, next)));

  if (session.status === "no-profile") {
    return (
      <AuthShell
        eyebrow="One last step"
        title="Finish your account"
        intro={
          next?.startsWith("/trips/")
            ? "Add your phone and ID, then we'll take you straight back to your seats."
            : "Add your phone and ID so you can book."
        }
      >
        <ProfileForm
          mode="create"
          next={next}
          askTerms={session.termsVersion !== TERMS_VERSION}
          initial={{
            fullName: session.suggestedName,
            referralCode: normalizeReferralCode(params.ref) ?? normalizeReferralCode(session.suggestedReferral) ?? "",
          }}
        />
      </AuthShell>
    );
  }

  const p = session.profile;
  return (
    <AuthShell title="Your details" intro={p.email}>
      <ProfileForm
        mode="edit"
        initial={{ fullName: p.fullName, phone: p.phone }}
        identityOnFile={`${p.idType === "nin" ? "NIN" : `Passport (${p.passportCountry})`} ${maskId(p.idNumber)}`}
      />
    </AuthShell>
  );
}
