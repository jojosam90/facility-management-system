import { Lightbulb } from "lucide-react";

export type Insight = {
  icon: React.ComponentType<{ className?: string }>;
  /** Categorical colour for the icon tile (identity only, not status). */
  tone: string;
  title: string;
  text: string;
};

/** Short, plain-language takeaways for management, shown as one strip. */
export function Insights({ items, title = "Management insights" }: { items: Insight[]; title?: string }) {
  const [first, ...rest] = title.split(" ");
  return (
    <section aria-label={title} className="flex shrink-0 flex-col gap-2 rounded-2xl border border-line bg-surface px-4 py-3 md:px-5 3xl:flex-row 3xl:items-center 3xl:gap-5">
      <h2 className="flex shrink-0 items-center gap-2 text-base font-semibold">
        <Lightbulb className="size-[18px] shrink-0 text-brand" />
        <span className="3xl:leading-tight">
          {first} <br className="hidden 3xl:inline" />
          {rest.join(" ")}
        </span>
      </h2>
      <ul className="grid min-w-0 flex-1 gap-x-5 gap-y-2.5 md:grid-cols-2 3xl:grid-cols-4">
        {items.map((i) => (
          <li key={i.title} className="flex min-w-0 gap-2.5" title={`${i.title}. ${i.text}`}>
            <span className="mt-0.5 grid size-7 shrink-0 place-items-center rounded-lg" style={{ background: `color-mix(in srgb, ${i.tone} 14%, transparent)`, color: i.tone }}>
              <i.icon className="size-4" />
            </span>
            <div className="min-w-0 text-sm leading-snug">
              <p className="font-semibold">{i.title}</p>
              <p className="text-ink-2">{i.text}</p>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
