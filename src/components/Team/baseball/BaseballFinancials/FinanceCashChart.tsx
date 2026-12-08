import { FC } from "react";
import {
  CartesianGrid,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { formatMoney, formatMoneyCompact } from "../../../../_utility/baseballMoney";

/** One step along the bottom axis: a week, or a season's end. */
export interface CashPoint {
  label: string;
  cash: number;
  /** The same moment under the coach's own plan, when one is entered. */
  plan?: number;
  /** The same moment if the club kept spending what it pays this season. */
  held?: number;
}

interface FinanceCashChartProps {
  /** What the chart shows, for screen readers. */
  ariaLabel: string;
  points: CashPoint[];
  /** Names the line in the tooltip, and in the legend when there are two. */
  cashLabel: string;
  /** Present only when the plan line is drawn. */
  planLabel?: string;
  /** Present only when the dotted held-payroll line is drawn. */
  heldLabel?: string;
  /** Turns a point's label into the tooltip's heading. */
  heading?: (label: string) => string;
  height?: number;
}

// Recharts writes colours as SVG attributes, which cannot read theme
// variables. CSS wins over those attributes, so the theme is applied here.
const themed = [
  "[&_.recharts-cartesian-grid_line]:stroke-(--sport-divider)",
  "[&_.recharts-cartesian-axis-line]:stroke-(--sport-divider)",
  "[&_.recharts-cartesian-axis-tick-line]:stroke-(--sport-divider)",
  "[&_.recharts-cartesian-axis-tick_text]:fill-(--text-muted)",
  "[&_.recharts-tooltip-cursor]:stroke-(--text-muted)",
  "[&_.recharts-reference-line_line]:stroke-(--text-muted)",
  "[&_.cash-line_.recharts-line-curve]:stroke-(--accent-primary)",
  "[&_.plan-line_.recharts-line-curve]:stroke-(--text-primary)",
  "[&_.held-line_.recharts-line-curve]:stroke-(--accent-warning)",
].join(" ");

const MARKER_LIMIT = 12;
const PLAN_DASH = "6 4";
// Dots, not dashes, so the held-payroll line never reads as the plan.
const HELD_DASH = "1 5";

interface DotProps {
  cx?: number;
  cy?: number;
  index?: number;
}

const marker = (tone: string, radius: number) =>
  function Marker({ cx, cy, index }: DotProps) {
    if (cx == null || cy == null) return <g key={index} />;
    return (
      <circle
        key={index}
        cx={cx}
        cy={cy}
        r={radius}
        strokeWidth={2}
        className={`${tone} stroke-(--sport-surface)`}
      />
    );
  };

const cashDot = marker("fill-(--accent-primary)", 4);
const cashActiveDot = marker("fill-(--accent-primary)", 5);
const planDot = marker("fill-(--text-primary)", 4);
const planActiveDot = marker("fill-(--text-primary)", 5);
const heldDot = marker("fill-(--accent-warning)", 3);
const heldActiveDot = marker("fill-(--accent-warning)", 5);

const LegendKey: FC<{ label: string; tone: string; dash?: string }> = ({
  label,
  tone,
  dash,
}) => (
  <span className="inline-flex items-center gap-1.5">
    <svg width="22" height="8" aria-hidden>
      <line
        x1="1"
        y1="4"
        x2="21"
        y2="4"
        strokeWidth={2}
        strokeLinecap="round"
        strokeDasharray={dash}
        className={tone}
      />
    </svg>
    {label}
  </span>
);

/**
 * Cash over time as a line: week by week through a season, or year end by
 * year end across the outlook. A dashed line shows the coach's own plan
 * against the projection, and a dotted one the club keeping this season's
 * payroll. The figures are also in the tables beside it.
 */
export const FinanceCashChart: FC<FinanceCashChartProps> = ({
  ariaLabel,
  points,
  cashLabel,
  planLabel,
  heldLabel,
  heading = (label) => label,
  height = 240,
}) => {
  const showPlan = planLabel !== undefined;
  const showHeld = heldLabel !== undefined;
  const values = points.flatMap((point) => [
    point.cash,
    ...(showPlan && point.plan !== undefined ? [point.plan] : []),
    ...(showHeld && point.held !== undefined ? [point.held] : []),
  ]);
  const anyExtra = showPlan || showHeld;
  const crossesZero = Math.min(...values) < 0 && Math.max(...values) > 0;
  const markers = points.length <= MARKER_LIMIT;
  const last = points.length - 1;

  return (
    <div className={`px-2 pb-2 ${themed}`}>
      {anyExtra && (
        <div className="flex flex-wrap gap-x-4 gap-y-1 px-1 pb-1 text-xs text-(--text-muted)">
          <LegendKey label={cashLabel} tone="stroke-(--accent-primary)" />
          {showHeld && (
            <LegendKey label={heldLabel} tone="stroke-(--accent-warning)" dash={HELD_DASH} />
          )}
          {showPlan && (
            <LegendKey label={planLabel} tone="stroke-(--text-primary)" dash={PLAN_DASH} />
          )}
        </div>
      )}
      <div role="img" aria-label={ariaLabel} style={{ width: "100%", height }}>
        <ResponsiveContainer>
          <LineChart data={points} margin={{ top: 20, right: 28, bottom: 0, left: 0 }}>
            <CartesianGrid vertical={false} />
            <XAxis
              dataKey="label"
              tick={{ fontSize: 12 }}
              minTickGap={24}
              interval="preserveStartEnd"
            />
            <YAxis
              tick={{ fontSize: 12 }}
              tickFormatter={(value: number) => formatMoneyCompact(value)}
              width={68}
              domain={["auto", "auto"]}
            />
            {crossesZero && <ReferenceLine y={0} />}
            <Tooltip
              cursor={{ strokeWidth: 1 }}
              content={({ active, payload, label }) =>
                active && payload && payload.length > 0 ? (
                  <div className="rounded-md border border-(--sport-divider) bg-(--sport-surface) px-2.5 py-1.5 text-left text-xs shadow-(--sport-shadow)">
                    <div className="mb-0.5 text-(--text-muted)">
                      {heading(String(label))}
                    </div>
                    {payload.map((item) => (
                      <div
                        key={String(item.dataKey)}
                        className="flex items-baseline justify-between gap-4"
                      >
                        <span className="text-(--text-muted)">{item.name}</span>
                        <span
                          className={`font-semibold tabular-nums ${Number(item.value) < 0 ? "text-(--accent-error)" : "text-(--text-primary)"}`}
                        >
                          {formatMoney(Math.round(Number(item.value)))}
                        </span>
                      </div>
                    ))}
                  </div>
                ) : null
              }
            />
            <Line
              className="cash-line"
              dataKey="cash"
              name={cashLabel}
              type="linear"
              strokeWidth={2}
              strokeLinecap="round"
              strokeLinejoin="round"
              isAnimationActive={false}
              dot={markers ? cashDot : false}
              activeDot={cashActiveDot}
              label={({ x, y, index }) =>
                // Only the end of the line carries its figure.
                index === last && x != null && y != null && !anyExtra ? (
                  <text
                    x={Number(x)}
                    y={Number(y) - 10}
                    textAnchor="end"
                    className="fill-(--text-primary) text-xs font-semibold"
                  >
                    {formatMoneyCompact(points[last].cash)}
                  </text>
                ) : (
                  <g />
                )
              }
            />
            {showHeld && (
              <Line
                className="held-line"
                dataKey="held"
                name={heldLabel}
                type="linear"
                strokeWidth={2}
                strokeDasharray={HELD_DASH}
                strokeLinecap="round"
                strokeLinejoin="round"
                isAnimationActive={false}
                dot={markers ? heldDot : false}
                activeDot={heldActiveDot}
              />
            )}
            {showPlan && (
              <Line
                className="plan-line"
                dataKey="plan"
                name={planLabel}
                type="linear"
                strokeWidth={2}
                strokeDasharray={PLAN_DASH}
                strokeLinecap="round"
                strokeLinejoin="round"
                isAnimationActive={false}
                dot={markers ? planDot : false}
                activeDot={planActiveDot}
              />
            )}
          </LineChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
};
