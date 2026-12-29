/** Parts of NJC+ an invited tester can be given. Safe to import in the browser. */
export const njcPlusInvitedBetaFeatures = [
  "njc_plus_video",
  "njc_plus_audio",
  "njc_plus_podcasts",
  "njc_plus_live",
  "njc_plus_search",
  "njc_plus_comments",
] as const;
export type NjcPlusInvitedBetaFeature = (typeof njcPlusInvitedBetaFeatures)[number];

export const njcPlusFeatureNames: Record<NjcPlusInvitedBetaFeature, string> = {
  njc_plus_video: "Films and shows",
  njc_plus_audio: "Audio",
  njc_plus_podcasts: "Podcasts",
  njc_plus_live: "Live",
  njc_plus_search: "Search",
  njc_plus_comments: "Comments",
};
