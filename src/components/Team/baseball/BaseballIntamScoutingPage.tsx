import { BaseballIFAPage } from "./BaseballIFAPage";

interface BaseballIntamScoutingPageProps {
  league: string;
}

/**
 * International amateur scouting. The players scouted here are the ones
 * signed on the IFA page, so this is that page opened on its prospects:
 * one list, one shortlist, and scouting in the player window.
 */
export const BaseballIntamScoutingPage = ({
  league,
}: BaseballIntamScoutingPageProps) => (
  <BaseballIFAPage league={league} initialSection="prospects" />
);
