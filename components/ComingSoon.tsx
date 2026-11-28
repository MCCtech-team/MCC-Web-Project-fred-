import { Sparkles } from "lucide-react";

/**
 * The deliberate empty state.
 *
 * The church asked to keep every section visible and mark the ones without
 * content yet, rather than hiding them or showing a broken panel. One
 * component keeps that label identical everywhere it appears.
 */
export function ComingSoon({ title, text }: { title: string; text?: string }) {
  return (
    <article className="surface-panel rounded-[1.6rem] p-5 md:p-6">
      <span className="font-sans-ui inline-flex items-center gap-2 rounded-full bg-brass/15 px-3 py-1 text-xs font-black uppercase tracking-[0.16em] text-cedar">
        <Sparkles size={14} aria-hidden="true" />
        Coming soon
      </span>
      <h2 className="mt-4 text-2xl font-black">{title}</h2>
      {text ? <p className="font-sans-ui mt-2 leading-7 text-stone">{text}</p> : null}
    </article>
  );
}
