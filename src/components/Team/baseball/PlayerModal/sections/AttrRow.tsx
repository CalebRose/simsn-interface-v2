import { FC, memo } from "react";
import { gradeColor, ratingColor } from "../../baseballColorConfig";

interface AttrRowProps {
  attrKey: string;
  label: string;
  letterGrades?: Record<string, string>;
  attributes?: Record<string, number>;
  isHidden?: boolean;
  isFuzzed?: boolean;
  compact?: boolean;
}

/** One rating: its name, then the grade and number the viewer's scouts have. */
export const AttrRow: FC<AttrRowProps> = memo(
  ({ attrKey, label, letterGrades, attributes, isHidden, compact }) => {
    const grade = letterGrades?.[attrKey];
    const numeric = attributes?.[`${attrKey}_display`];
    const unknown = (isHidden && !grade && numeric == null) || (!grade && numeric == null);
    return (
      <div className={`flex justify-between text-xs ${compact ? "" : "py-0.5"}`}>
        <span className="text-(--text-muted)">{label}</span>
        {unknown ? (
          <span className="text-(--text-muted)" aria-label="Not known">
            ?
          </span>
        ) : (
          <span className="flex gap-1.5 tabular-nums">
            {grade && <span className={`font-semibold ${gradeColor(grade)}`}>{grade}</span>}
            {numeric != null && (
              <span className={ratingColor(numeric)}>
                {grade ? `(${numeric.toFixed(0)})` : numeric.toFixed(0)}
              </span>
            )}
          </span>
        )}
      </div>
    );
  },
);
