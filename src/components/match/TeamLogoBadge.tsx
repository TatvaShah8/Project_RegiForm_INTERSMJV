"use client";

import { getTeamLogoSrc } from "@/lib/team-logos";
import { teamShortCode } from "@/lib/match-scoring";

export function TeamLogoBadge({
  teamName,
  color,
  size = "md",
}: {
  teamName: string;
  color: string;
  size?: "sm" | "md" | "lg";
}) {
  const logoSrc = getTeamLogoSrc(teamName);
  const dimClass =
    size === "sm"
      ? "h-7 w-7 text-[10px]"
      : size === "lg"
        ? "h-12 w-12 md:h-14 md:w-14 text-sm md:text-base"
        : "h-10 w-10 text-xs";

  if (logoSrc) {
    return (
      <img
        src={logoSrc}
        alt={teamName}
        className={`${dimClass} shrink-0 rounded-full border border-white/30 bg-white object-cover shadow-sm`}
      />
    );
  }

  return (
    <span
      className={`inline-flex ${dimClass} shrink-0 items-center justify-center rounded-full border border-white/20 font-bold tracking-wider text-white shadow-sm`}
      style={{ backgroundColor: color }}
    >
      {teamShortCode(teamName)}
    </span>
  );
}
