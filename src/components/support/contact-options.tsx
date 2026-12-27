import Link from "next/link";
import { ChatIcon, MailIcon, PhoneIcon } from "@/components/icons";
import { MESSAGES } from "@/lib/auth/paths";
import { mailHref, SUPPORT_CONTACT, telHref, whatsappHref } from "@/lib/support/contact";

/** WhatsApp, phone, email, and in-account messages. Details come from lib/support/contact.ts. */
export function ContactOptions({ whatsappText, compact = false }: { whatsappText?: string; compact?: boolean }) {
  const items = [
    {
      href: whatsappHref(whatsappText),
      label: "WhatsApp",
      detail: SUPPORT_CONTACT.phoneDisplay,
      icon: <ChatIcon className="size-5" />,
      external: true,
      testId: "whatsapp-link",
    },
    { href: telHref(), label: "Call us", detail: SUPPORT_CONTACT.phoneDisplay, icon: <PhoneIcon className="size-5" />, external: false },
    { href: mailHref(), label: "Email", detail: SUPPORT_CONTACT.email, icon: <MailIcon className="size-5" />, external: false },
  ];
  return (
    <div className="space-y-3">
      <ul className={`grid gap-3 ${compact ? "sm:grid-cols-3" : "sm:grid-cols-2 lg:grid-cols-4"}`}>
        {items.map((i) => (
          <li key={i.label}>
            <a
              href={i.href}
              {...(i.external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
              data-testid={i.testId}
              className="card flex h-full items-center gap-3 p-4 transition-colors hover:border-accent/40"
            >
              <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-accent/10 text-accent">{i.icon}</span>
              <span className="min-w-0">
                <span className="block font-medium">{i.label}</span>
                <span className="block truncate text-xs text-mist-400">{i.detail}</span>
              </span>
            </a>
          </li>
        ))}
        {!compact && (
          <li>
            <Link href={MESSAGES} className="card flex h-full items-center gap-3 p-4 transition-colors hover:border-accent/40">
              <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-accent/10 text-accent">
                <ChatIcon className="size-5" />
              </span>
              <span>
                <span className="block font-medium">Message us</span>
                <span className="block text-xs text-mist-400">From your account, replies by email</span>
              </span>
            </Link>
          </li>
        )}
      </ul>
      <p className="text-xs text-mist-500">
        {SUPPORT_CONTACT.hours}.
        {SUPPORT_CONTACT.isPlaceholder && " Demo: these phone, WhatsApp, and email details are placeholders, not real lines."}
      </p>
    </div>
  );
}
