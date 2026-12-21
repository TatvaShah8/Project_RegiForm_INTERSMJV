import type { SportId } from "@/data/new-ui/schedule.js";

const SPORT_ID_TO_SLUG: Record<SportId, string> = {
  cricket: "cricket",
  football: "football",
  volleyball: "volleyball",
  badminton: "badminton",
  tt: "tabletennis",
  pickleball: "pickleball",
  carrom: "carrom",
  chess: "chess",
  throwball: "throwball",
  tug: "tugofwar",
  khokho: "khokho",
};

function slugPart(value: string): string {
  return value.trim().toLowerCase().replace(/[^a-z0-9]/g, "");
}

export function getNewUiMatchHref(match: {
  id: string;
  category: "boys" | "girls";
  sport: SportId;
  a: string;
  b: string;
}): string {
  const sportSlug = SPORT_ID_TO_SLUG[match.sport] ?? slugPart(match.sport);
  const matchSlug = `${slugPart(match.a)}vs${slugPart(match.b)}${slugPart(match.id)}`;
  return `/${match.category}/${sportSlug}/${matchSlug}`;
}
