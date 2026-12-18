import { FC } from "react";
import { formatMoney } from "../../../../../_utility/baseballMoney";
import type {
  IFAAuctionDetail,
  IFAAuctionOffer,
} from "../../../../../models/baseball/baseballIFAModels";
import { SportChip } from "../../../../Common/SportKit";
import { SportFact } from "../../../../Common/SportTable";
import { PlayerNote, PlayerPanel } from "../sections/playerPanels";
import { LineColumn, LineTable } from "../sections/PlayerStatTables";

const OFFER_COLUMNS: LineColumn<IFAAuctionOffer>[] = [
  {
    label: "Club",
    text: true,
    value: (offer) => (
      <span className="font-semibold">
        {offer.org_abbrev}
        {offer.is_mine && <span className="ml-1 font-normal text-(--accent-primary)">(yours)</span>}
      </span>
    ),
  },
  { label: "Status", text: true, value: (offer) => <span className="capitalize">{offer.status}</span> },
  { label: "Made", text: true, value: (offer) => `Week ${offer.submitted_week}` },
  {
    label: "Bonus",
    title: "A club sees only its own offer",
    value: (offer) =>
      offer.is_mine && offer.bonus != null ? (
        formatMoney(offer.bonus)
      ) : (
        <span className="text-(--text-muted)">Hidden</span>
      ),
  },
];

/** An international prospect's auction: where it stands and who has bid. */
export const AuctionTab: FC<{ detail: IFAAuctionDetail }> = ({ detail }) => (
  <div className="flex flex-col gap-3">
    <PlayerPanel title="Auction" aside={<SportChip>{detail.phase}</SportChip>}>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <SportFact label="Slot value">{formatMoney(detail.slot_value)}</SportFact>
        <SportFact label="Opened">Week {detail.entered_week}</SportFact>
        <SportFact label="Offers">{detail.offers.length}</SportFact>
        <SportFact label="Winner">{detail.winning_offer_id ? "Decided" : "Not yet"}</SportFact>
      </div>
    </PlayerPanel>
    <PlayerPanel title="Offers">
      {detail.offers.length === 0 ? (
        <PlayerNote>No offers yet.</PlayerNote>
      ) : (
        <LineTable
          caption="Offers"
          columns={OFFER_COLUMNS}
          rows={detail.offers}
          rowKey={(offer) => offer.offer_id}
        />
      )}
    </PlayerPanel>
    <PlayerPanel title="Contract terms">
      <PlayerNote>
        Fixed for every international signing: five years at $40,000 a year, assigned to the
        low minors.
      </PlayerNote>
    </PlayerPanel>
  </div>
);
