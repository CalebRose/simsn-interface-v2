import { FC, ReactNode } from "react";

// The pieces every section of a baseball player view is built from, in the
// sport kit's colours.

/** A titled block of a player view. */
export const PlayerPanel: FC<{
  title?: ReactNode;
  /** On the title line, to the right: "Precise", a count. */
  aside?: ReactNode;
  /** A quieter block: cross-role ratings, a note. */
  quiet?: boolean;
  children: ReactNode;
}> = ({ title, aside, quiet = false, children }) => (
  <section
    className={`rounded-xl p-3 text-left ${
      quiet
        ? "border border-dashed border-(--sport-divider)"
        : "bg-(--sport-surface-2)/50"
    }`}
  >
    {(title || aside) && (
      <div className="mb-2 flex flex-wrap items-baseline justify-between gap-2">
        {title && <h3 className="text-sm font-semibold text-(--text-primary)">{title}</h3>}
        {aside && <span className="text-xs text-(--text-muted)">{aside}</span>}
      </div>
    )}
    {children}
  </section>
);

/** A small heading over a group of rows inside a panel. */
export const PlayerGroupTitle: FC<{ children: ReactNode }> = ({ children }) => (
  <div className="mb-1 text-xs font-semibold uppercase tracking-wide text-(--text-muted)">
    {children}
  </div>
);

/** What a section says when it has nothing, or could not load. */
export const PlayerNote: FC<{ children: ReactNode; tone?: "muted" | "error" }> = ({
  children,
  tone = "muted",
}) => (
  <p
    className={`text-left text-xs ${tone === "error" ? "text-(--accent-error)" : "text-(--text-muted)"}`}
  >
    {children}
  </p>
);

/** "Estimated" or "Precise": how sure the viewer's scouts are. */
export const PrecisionNote: FC<{ precise: boolean }> = ({ precise }) =>
  precise ? (
    <span className="font-semibold text-(--accent-success)">Precise</span>
  ) : (
    <span>Estimated: scout him for precise values</span>
  );

/** A pitch's own block inside a panel. */
export const PitchBlock: FC<{
  name: string;
  overall?: ReactNode;
  children: ReactNode;
}> = ({ name, overall, children }) => (
  <div className="rounded-lg bg-(--sport-surface) p-2">
    <div className="mb-1 flex items-center justify-between gap-2 text-xs">
      <span className="font-semibold">{name}</span>
      {overall}
    </div>
    <div className="space-y-0.5">{children}</div>
  </div>
);
