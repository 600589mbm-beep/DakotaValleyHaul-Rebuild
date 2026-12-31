// Smaller WebP versions of the supplied job photos. Pages keep the original
// file as `src` (it is what the image sitemap lists); browsers pick from these.
import { getImage } from 'astro:assets';

const assets = import.meta.glob('../assets/job-photos/*.jpg', { eager: true, import: 'default' });

export async function photoSrcset(photo, widths) {
  const asset = assets[`../assets/job-photos/${photo.id}.jpg`];
  if (!asset) throw new Error(`Add ${photo.id}.jpg to src/assets/job-photos/`);
  const sizes = [...new Set(widths.map((width) => Math.min(width, asset.width)))];
  const image = await getImage({ src: asset, width: sizes.at(-1), widths: sizes, format: 'webp' });
  return image.srcSet.attribute;
}
