const TEAM_LOGO_RULES: { match: RegExp; src: string }[] = [
  { match: /\bahmedabad\b|\baatmiya\b/i, src: "/Team%20Logo/Ahmedabad.png" },
  { match: /\bandheri\b|\bactive\b/i, src: "/Team%20Logo/Andheri.png" },
  { match: /\bbhavnagar\b|\brising\b/i, src: "/Team%20Logo/Bhavnagar.png" },
  { match: /\bpune\b|\bspirit\b/i, src: "/Team%20Logo/Pune.png" },
  { match: /\bsandhurst\b|\bsandurst\b|\bstrikers\b/i, src: "/Team%20Logo/Sandurst.png" },
  { match: /\bsurat\b|\bsparkling\b/i, src: "/Team%20Logo/Surat.png" },
  { match: /\bvadodara\b|\bvictorious\b/i, src: "/Team%20Logo/Vadodara.png" },
  {
    match: /\bvvn\b|\bvidyanagar\b|\bvidhyanagar\b|\bvalorious\b/i,
    src: "/Team%20Logo/Vallabh%20Vidhyanagar.png",
  },
];

export function getTeamLogoSrc(teamName: string): string | null {
  const name = teamName.trim();
  if (!name) return null;
  for (const rule of TEAM_LOGO_RULES) {
    if (rule.match.test(name)) {
      return rule.src;
    }
  }
  return null;
}
