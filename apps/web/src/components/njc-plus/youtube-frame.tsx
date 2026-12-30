/** Loaded only after someone presses play, from YouTube's no-cookie address. YouTube needs to know which site is asking. */
export function YoutubeFrame({ id, title }: { id: string; title: string }) {
  return <iframe className="plus-youtube" src={`https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0&playsinline=1`} title={title} allow="autoplay; encrypted-media; fullscreen; picture-in-picture" allowFullScreen referrerPolicy="strict-origin-when-cross-origin" />;
}
