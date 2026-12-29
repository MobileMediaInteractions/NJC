/** Link-preview fetchers and crawlers. They are welcome to read, but they are not players. */
export const isLikelyBot = (agent: string | null) => !agent || /bot|crawl|spider|slurp|preview|facebookexternalhit|embedly|whatsapp|headless|lighthouse|curl|wget|python|node-fetch/i.test(agent);
