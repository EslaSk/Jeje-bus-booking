import type { LegalSection } from "@/lib/legal";

/** Renders the Terms or the Privacy Policy. Used on their pages and inside the sign-up pop-up. */
export function LegalDocument({ sections, headingLevel = 2 }: { sections: LegalSection[]; headingLevel?: 2 | 3 }) {
  const H = headingLevel === 2 ? "h2" : "h3";
  return (
    <div className="space-y-6">
      {sections.map((s) => (
        <section key={s.id} id={s.id} aria-labelledby={`${s.id}-h`} className="scroll-mt-24 space-y-2">
          <H id={`${s.id}-h`} className="font-display text-lg font-semibold text-mist-100">
            {s.title}
          </H>
          {s.paragraphs.map((p) => (
            <p key={p} className="text-sm leading-relaxed text-mist-300">
              {p}
            </p>
          ))}
          {s.list && (
            <ul className="list-disc space-y-1 pl-5 text-sm leading-relaxed text-mist-300">
              {s.list.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          )}
        </section>
      ))}
    </div>
  );
}
