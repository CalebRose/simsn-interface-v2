import { FC, useState } from "react";
import {
  BaseballDraftPick,
  DraftProspect,
  DraftStateWithAutomation,
} from "../../../../models/baseball/baseballDraftModels";
import { SportButton, SportChip } from "../../../Common/SportKit";

/** What every section of the draft page is told about the draft. */
export interface DraftRoomView {
  leagueYearId: number;
  /** The user's club, or null for someone without one. */
  orgId: number | null;
  state: DraftStateWithAutomation | null;
  /** Every pick of the draft, made or not. */
  picks: BaseballDraftPick[];
  currentOverall: number;
  /** The club's abbreviation for an organisation id. */
  abbrev: (orgId: number | null | undefined) => string;
  /** Whether the user's club is on the clock right now. */
  myTurn: boolean;
  /** Draft a player with the pick on the clock. Resolves when it is done. */
  draft: (playerId: number, name: string) => Promise<void>;
}

export const prospectName = (prospect: DraftProspect): string =>
  `${prospect.first_name} ${prospect.last_name}`;

/** A club's abbreviation, marked when it is the user's own. */
export const ClubTag: FC<{ abbrev: string; mine?: boolean }> = ({ abbrev, mine = false }) => (
  <span className={mine ? "font-bold text-(--accent-primary)" : "font-semibold"}>
    {abbrev}
    {mine && <span className="sr-only"> (your club)</span>}
  </span>
);

export const AutopilotChip: FC = () => (
  <span title="This club's picks are made for it at once">
    <SportChip>Auto</SportChip>
  </span>
);

interface DraftButtonProps {
  playerId: number;
  name: string;
  room: DraftRoomView;
  size?: "xs" | "sm";
}

/**
 * Drafts a player with the pick on the clock, after a second press: a pick
 * cannot be taken back. Shows nothing unless the user's club is up.
 */
export const DraftButton: FC<DraftButtonProps> = ({ playerId, name, room, size = "xs" }) => {
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  if (!room.myTurn) return null;
  if (!asking) {
    return (
      <SportButton size={size} variant="primary" onClick={() => setAsking(true)}>
        Draft
      </SportButton>
    );
  }
  return (
    <span className="inline-flex items-center gap-1">
      <SportButton
        size={size}
        variant="success"
        disabled={busy}
        aria-label={`Confirm: draft ${name}`}
        onClick={async () => {
          setBusy(true);
          await room.draft(playerId, name);
          setBusy(false);
          setAsking(false);
        }}
      >
        {busy ? "Drafting…" : "Confirm"}
      </SportButton>
      <SportButton size={size} variant="secondary" disabled={busy} onClick={() => setAsking(false)}>
        Cancel
      </SportButton>
    </span>
  );
};

/** "R3 · #72": where a pick falls. */
export const pickPlace = (pick: BaseballDraftPick): string =>
  `R${pick.round} · #${pick.overall_pick}`;
