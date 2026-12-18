/**
 * Beside the finder: the program's roster by position and class, where
 * pressing a position searches for recruits who play it, and the searches
 * the program has saved.
 */
import { FC, FormEvent, useState } from "react";
import { KeyedLoad } from "../../../../_hooks/useKeyedLoad";
import { SavedSearch } from "../../../../_utility/baseballRecruitFinder";
import { RosterNeeds } from "../../../../models/baseball/baseballRecruitFinderModels";
import { SportButton, SportPanel } from "../../../Common/SportKit";
import {
  SportEmpty,
  SportLoad,
  sportCell,
  sportHeadClass,
  sportLinkClass,
  sportLinkProps,
  sportNum,
  sportRowClass,
  sportTableClass,
} from "../../../Common/SportTable";

export const RosterNeedsPanel: FC<{
  needs: KeyedLoad<RosterNeeds>;
  /** The position being searched for, to mark its row. */
  activePosition: string | null;
  onPick: (position: string) => void;
}> = ({ needs, activePosition, onPick }) => {
  const data = needs.data;
  return (
    <SportPanel title="Your roster">
      <SportLoad loading={needs.loading && !data} error={data ? null : needs.error} rows={9}>
        {data && (
          <>
            <p className="px-3 pb-2 text-left text-xs text-(--text-muted)">
              {data.players} players, {data.leaving} in their last year, {data.signed}{" "}
              {data.signed === 1 ? "recruit" : "recruits"} signed. Press a position to search
              for it.
            </p>
            <table className={sportTableClass} data-keep-table>
              <thead>
                <tr className={sportHeadClass}>
                  <th scope="col" className={sportCell}>
                    Pos
                  </th>
                  <th scope="col" className={sportNum} title="On the roster now">
                    Now
                  </th>
                  <th scope="col" className={sportNum} title="In their last year of eligibility">
                    Leaving
                  </th>
                  <th scope="col" className={sportNum} title="Back next season">
                    Back
                  </th>
                  <th
                    scope="col"
                    className={`${sportNum} hidden xl:table-cell`}
                    title="Freshmen, sophomores, juniors, seniors, graduates"
                  >
                    Fr/So/Jr/Sr/Gr
                  </th>
                </tr>
              </thead>
              <tbody>
                {data.positions.map((row) => {
                  const searchable = row.position !== "Other";
                  const active =
                    row.position === activePosition || (row.position === "P" && activePosition === "P");
                  return (
                    <tr
                      key={row.position}
                      className={`${sportRowClass} ${active ? "bg-(--accent-primary)/10" : ""}`}
                    >
                      <th scope="row" className={`${sportCell} font-normal`}>
                        {searchable ? (
                          <span
                            {...sportLinkProps(() => onPick(row.position))}
                            className={sportLinkClass}
                            aria-label={`Search for ${row.position === "P" ? "pitchers" : row.position}`}
                          >
                            {row.position}
                          </span>
                        ) : (
                          <span className="text-(--text-muted)">{row.position}</span>
                        )}
                      </th>
                      <td className={sportNum}>{row.total}</td>
                      <td
                        className={`${sportNum} ${row.leaving > 0 ? "font-semibold text-(--accent-warning)" : "text-(--text-muted)"}`}
                      >
                        {row.leaving}
                      </td>
                      <td
                        className={`${sportNum} font-semibold ${row.returning === 0 ? "text-(--accent-error)" : ""}`}
                      >
                        {row.returning}
                      </td>
                      <td className={`${sportNum} hidden text-(--text-muted) xl:table-cell`}>
                        {row.classes.FR}/{row.classes.SO}/{row.classes.JR}/{row.classes.SR}/{row.classes.GR ?? 0}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </>
        )}
      </SportLoad>
    </SportPanel>
  );
};

export const SavedSearchesPanel: FC<{
  searches: SavedSearch[];
  onOpen: (search: SavedSearch) => void;
  onSave: (name: string) => void;
  onRemove: (name: string) => void;
}> = ({ searches, onOpen, onSave, onRemove }) => {
  const [name, setName] = useState("");
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!name.trim()) return;
    onSave(name);
    setName("");
  };
  return (
    <SportPanel title="Saved searches">
      {searches.length === 0 ? (
        <SportEmpty>Set up a search you will want again, name it and save it.</SportEmpty>
      ) : (
        <ul className="flex flex-col">
          {searches.map((search) => (
            <li
              key={search.name}
              className="flex items-center gap-2 border-t border-(--sport-divider) px-3 py-1.5 text-left text-sm first:border-t-0"
            >
              <span
                {...sportLinkProps(() => onOpen(search))}
                className={`min-w-0 flex-1 truncate ${sportLinkClass}`}
              >
                {search.name}
              </span>
              <button
                type="button"
                onClick={() => onRemove(search.name)}
                aria-label={`Delete the saved search ${search.name}`}
                className="rounded-md border-0 bg-transparent px-1.5 text-(--text-muted) hover:border-0 hover:bg-(--accent-error)/20 hover:text-(--accent-error)"
              >
                ×
              </button>
            </li>
          ))}
        </ul>
      )}
      <form
        onSubmit={submit}
        className="flex items-center gap-2 border-t border-(--sport-divider) px-3 py-2"
      >
        <input
          type="text"
          value={name}
          maxLength={40}
          onChange={(event) => setName(event.target.value)}
          aria-label="Name for this search"
          placeholder="Name this search"
          className="h-8 min-w-0 flex-1 rounded-lg border-0 bg-(--sport-surface-2) px-2 text-sm text-(--text-primary)"
        />
        <SportButton size="sm" type="submit" disabled={!name.trim()}>
          Save
        </SportButton>
      </form>
    </SportPanel>
  );
};
