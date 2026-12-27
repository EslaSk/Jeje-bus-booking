import { formatShortDate, formatTime } from "@/lib/time";
import type { SupportMessage } from "@/lib/support/data";

/** A conversation, oldest first. `perspective` decides which side is "you". */
export function ThreadMessages({ messages, perspective }: { messages: SupportMessage[]; perspective: "passenger" | "operator" }) {
  return (
    <ol className="space-y-3" aria-label="Messages" data-testid="support-messages">
      {messages.map((m) => {
        const mine = perspective === "operator" ? m.fromOperator : !m.fromOperator;
        const who = m.fromOperator ? (perspective === "operator" ? "Jeje (you)" : "Jeje customer care") : perspective === "operator" ? "Passenger" : "You";
        return (
          <li key={m.id} className={`flex ${mine ? "justify-end" : "justify-start"}`}>
            <div
              className={`max-w-[85%] rounded-2xl border px-4 py-3 text-sm sm:max-w-[70%] ${
                mine ? "border-accent/30 bg-accent/10" : "border-white/10 bg-white/[0.03]"
              }`}
            >
              <p className="mb-1 text-xs text-mist-400">
                <span className="font-medium text-mist-300">{who}</span> · {formatTime(m.createdAt)} {formatShortDate(m.createdAt)}
              </p>
              <p className="whitespace-pre-line text-mist-100">{m.body}</p>
            </div>
          </li>
        );
      })}
    </ol>
  );
}

export function StatusPill({ status, label }: { status: "open" | "answered" | "closed"; label: string }) {
  const tone =
    status === "answered" ? "border-accent/40 text-accent" : status === "open" ? "border-held/50 text-held" : "border-white/10 text-mist-400";
  return <span className={`rounded-full border px-2.5 py-0.5 text-xs font-medium ${tone}`}>{label}</span>;
}
