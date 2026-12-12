import { MatchResultsPlayer } from "../../../models/basketballModels";

// End-of-game exhaustion. Games played before it was recorded have no value.
// The percentage stays visible, so color is never the only signal.
const formatExhaustion = (exhaustion?: number | null): string =>
  exhaustion === undefined || exhaustion === null
    ? "—"
    : `${Math.round(Number(exhaustion))}%`;

// Four bands: 0-25 green, 26-50 yellow, 51-75 orange, 76+ red.
const getExhaustionColor = (exhaustion?: number | null): string | undefined => {
  if (exhaustion === undefined || exhaustion === null) return undefined;
  const value = Math.round(Number(exhaustion));
  if (value > 75) return "#ef4444";
  if (value > 50) return "#fb923c";
  if (value > 25) return "#facc15";
  return "#4ade80";
};

export const getBasketballResultsColumns = () => {
  return [
    { header: "Player", accessor: "LastName" },
    { header: "Min", accessor: "Minutes" },
    { header: "Exh", accessor: "Exhaustion" },
    { header: "FGM", accessor: "FGM" },
    { header: "FGA", accessor: "FGA" },
    { header: "FG%", accessor: "FGPercentage" },
    { header: "3PM", accessor: "ThreePM" },
    { header: "3PA", accessor: "ThreePA" },
    { header: "3P%", accessor: "ThreePAPercentage" },
    { header: "FTM", accessor: "FTM" },
    { header: "FTA", accessor: "FTA" },
    { header: "FT%", accessor: "FTPercentage" },
    { header: "Points", accessor: "Points" },
    { header: "Off. Reb.", accessor: "OffensiveRebounds" },
    { header: "Def. Reb.", accessor: "DefensiveRebounds" },
    { header: "Tot. Reb.", accessor: "TotalRebounds" },
    { header: "Assists", accessor: "Assists" },
    { header: "Steals", accessor: "Steals" },
    { header: "Blocks", accessor: "Blocks" },
    { header: "TO", accessor: "Turnovers" },
    { header: "Fouls", accessor: "Fouls" },
  ];
};

export const GetBasketballResultsValues = (item: MatchResultsPlayer) => {
  return [
    {
      label: "Player",
      value: `${item.Position} ${item.FirstName} ${item.LastName}`,
    },
    { label: "Min", value: item.Minutes },
    {
      label: "Exh",
      value: formatExhaustion(item.Exhaustion),
      color: getExhaustionColor(item.Exhaustion),
      title: "End-of-game exhaustion",
    },
    { label: "FGM", value: item.FGM },
    { label: "FGA", value: item.FGA },
    { label: "FG%", value: item.FGPercent.toFixed(2) },
    { label: "3PM", value: item.ThreePointsMade },
    { label: "3PA", value: item.ThreePointAttempts },
    { label: "3P%", value: item.ThreePointPercent.toFixed(2) },
    { label: "FTM", value: item.FTM },
    { label: "FTA", value: item.FTA },
    { label: "FT%", value: item.FTPercent.toFixed(2) },
    { label: "Points", value: item.Points },
    { label: "Offensive Rebounds", value: item.OffRebounds },
    { label: "Defensive Rebounds", value: item.DefRebounds },
    { label: "Total Rebounds", value: item.TotalRebounds },
    { label: "Assists", value: item.Assists },
    { label: "Steals", value: item.Steals },
    { label: "Blocks", value: item.Blocks },
    { label: "Turnovers", value: item.Turnovers },
    { label: "Fouls", value: item.Fouls },
  ];
};
