import NextImage, { type ImageProps } from "next/image";

const optimized = [/^\//, /^https:\/\/[^/]+\.public\.blob\.vercel-storage\.com\//, /^https:\/\/images\.unsplash\.com\//];
const assetOrigin = process.env.NEXT_PUBLIC_ASSET_ORIGIN;

/** Artwork may be hosted anywhere the desk links to, so unknown hosts skip resizing instead of failing the page. */
export default function PlusImage({ src, alt, ...props }: ImageProps) {
  const known = typeof src !== "string" || optimized.some((pattern) => pattern.test(src)) || Boolean(assetOrigin && src.startsWith(`${assetOrigin}/assets/`));
  return <NextImage src={src} alt={alt} unoptimized={!known} {...props} />;
}
