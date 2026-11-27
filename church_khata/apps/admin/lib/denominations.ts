export const DENOMINATION_OPTIONS = [
  "Catholic",
  "Baptist",
  "Presbyterian",
  "Methodist",
  "Pentecostal / Assemblies of God",
  "Anglican / Episcopal",
  "Lutheran",
  "Seventh-day Adventist",
  "Evangelical / Brethren",
  "Independent / Non-denominational",
] as const;

export const OTHER_DENOMINATION = "Other";

/**
 * The value that gets stored for a tenant: the picked option, or whatever the
 * admin typed when they chose "Other".
 */
export function resolveDenomination(choice: string, customValue: string): string {
  if (choice === OTHER_DENOMINATION) return customValue.trim();
  return choice.trim();
}
