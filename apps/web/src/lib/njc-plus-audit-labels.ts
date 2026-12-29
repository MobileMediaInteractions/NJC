const labels: Record<string, string> = {
  "content.created": "Created a title", "content.updated": "Saved a title", "content.published": "Published a title", "content.archived": "Archived a title", "content.schedule_held": "Held a scheduled title",
  "homepage.arranged": "Arranged the home page", "homepage_module.saved": "Changed the home page", "flags.updated": "Changed release controls",
};

/** "beta_key.redeemed" reads as "Beta key redeemed" when there is no better wording. */
export function auditLabel(action: string) {
  if (labels[action]) return labels[action];
  const words = action.replaceAll(/[._]/g, " ").trim();
  return words.charAt(0).toUpperCase() + words.slice(1);
}
