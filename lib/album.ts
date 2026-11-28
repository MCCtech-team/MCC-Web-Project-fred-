/**
 * The church album.
 *
 * Every photograph was posted by the church on its own public Instagram
 * (@mcc_mosaic) and is republished here with the church's agreement. The list
 * is intentionally small and grows as the church shares more; a full export
 * will replace these two with the wider collection.
 */

export type AlbumPhoto = {
  src: string;
  thumb: string;
  /** What is visible, for someone who cannot see the image. */
  alt: string;
  /** One short line under the photograph. */
  caption: string;
  event: string;
  /** ISO date of the post. */
  date: string;
  width: number;
  height: number;
};

export const albumPhotos: AlbumPhoto[] = [
  {
    src: "/album/prayer-stand.webp",
    thumb: "/album/prayer-stand-thumb.webp",
    alt: "A woman stands with her eyes closed in prayer during a Sunday service, with other members standing behind her.",
    caption: "Standing in prayer during the Sunday service.",
    event: "Sunday service",
    date: "2026-11-22",
    width: 1280,
    height: 1600
  },
  {
    src: "/album/prayer-together.webp",
    thumb: "/album/prayer-together-thumb.webp",
    alt: "Two women pray together during a Sunday service, one resting a hand on the other's arm, with other members behind them.",
    caption: "Praying together after the message.",
    event: "Sunday service",
    date: "2026-10-12",
    width: 1200,
    height: 1600
  }
];

export function albumGroups(photos: AlbumPhoto[] = albumPhotos): { event: string; photos: AlbumPhoto[] }[] {
  const groups: { event: string; photos: AlbumPhoto[] }[] = [];
  for (const photo of photos) {
    const group = groups.find((entry) => entry.event === photo.event);
    if (group) group.photos.push(photo);
    else groups.push({ event: photo.event, photos: [photo] });
  }
  return groups;
}
