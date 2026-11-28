/**
 * The church album.
 *
 * Photographs from the church's own collection, shared for the website on
 * 2026-11-29, grouped by gathering. Two earlier photographs came from the
 * church's public Instagram. More can be added by appending to this list.
 *
 * Captions are intentionally absent; each photograph keeps alt text.
 */

export type AlbumPhoto = {
  src: string;
  thumb: string;
  /** What is visible, for someone who cannot see the image. */
  alt: string;
  /** Reserved for a future caption. Not displayed. */
  caption: string;
  event: string;
  /** ISO date when known. Empty here because the collection did not carry dates. */
  date: string;
  width: number;
  height: number;
};

export const albumPhotos: AlbumPhoto[] = [
  {
    "src": "/album/album-021.webp",
    "thumb": "/album/album-021-thumb.webp",
    "alt": "Three men in formal dress in front of the Leaders Dinner backdrop.",
    "caption": "",
    "event": "Mosaic Leaders Dinner",
    "date": "",
    "width": 960,
    "height": 1280
  },
  {
    "src": "/album/album-022.webp",
    "thumb": "/album/album-022-thumb.webp",
    "alt": "Guests posing together at the Leaders Dinner.",
    "caption": "",
    "event": "Mosaic Leaders Dinner",
    "date": "",
    "width": 960,
    "height": 1280
  },
  {
    "src": "/album/album-024.webp",
    "thumb": "/album/album-024-thumb.webp",
    "alt": "A wide group photograph of leaders on the stage at the Leaders Dinner.",
    "caption": "",
    "event": "Mosaic Leaders Dinner",
    "date": "",
    "width": 1280,
    "height": 960
  },
  {
    "src": "/album/album-025.webp",
    "thumb": "/album/album-025-thumb.webp",
    "alt": "Four guests on the red carpet at the Leaders Dinner.",
    "caption": "",
    "event": "Mosaic Leaders Dinner",
    "date": "",
    "width": 960,
    "height": 1280
  },
  {
    "src": "/album/album-026.webp",
    "thumb": "/album/album-026-thumb.webp",
    "alt": "A couple in evening dress at the Leaders Dinner.",
    "caption": "",
    "event": "Mosaic Leaders Dinner",
    "date": "",
    "width": 960,
    "height": 1280
  },
  {
    "src": "/album/album-028.webp",
    "thumb": "/album/album-028-thumb.webp",
    "alt": "A couple posing in front of the Leaders Dinner backdrop.",
    "caption": "",
    "event": "Mosaic Leaders Dinner",
    "date": "",
    "width": 960,
    "height": 1280
  },
  {
    "src": "/album/album-029.webp",
    "thumb": "/album/album-029-thumb.webp",
    "alt": "Three guests at the Leaders Dinner.",
    "caption": "",
    "event": "Mosaic Leaders Dinner",
    "date": "",
    "width": 960,
    "height": 1280
  },
  {
    "src": "/album/album-030.webp",
    "thumb": "/album/album-030-thumb.webp",
    "alt": "A couple in formal dress at the Leaders Dinner.",
    "caption": "",
    "event": "Mosaic Leaders Dinner",
    "date": "",
    "width": 960,
    "height": 1280
  },
  {
    "src": "/album/album-031.webp",
    "thumb": "/album/album-031-thumb.webp",
    "alt": "A couple on the red carpet at the Leaders Dinner.",
    "caption": "",
    "event": "Mosaic Leaders Dinner",
    "date": "",
    "width": 960,
    "height": 1280
  },
  {
    "src": "/album/album-032.webp",
    "thumb": "/album/album-032-thumb.webp",
    "alt": "Three young men at the Leaders Dinner.",
    "caption": "",
    "event": "Mosaic Leaders Dinner",
    "date": "",
    "width": 960,
    "height": 1280
  },
  {
    "src": "/album/album-034.webp",
    "thumb": "/album/album-034-thumb.webp",
    "alt": "A couple posing at the Leaders Dinner.",
    "caption": "",
    "event": "Mosaic Leaders Dinner",
    "date": "",
    "width": 960,
    "height": 1280
  },
  {
    "src": "/album/album-035.webp",
    "thumb": "/album/album-035-thumb.webp",
    "alt": "Three guests on the red carpet at the Leaders Dinner.",
    "caption": "",
    "event": "Mosaic Leaders Dinner",
    "date": "",
    "width": 960,
    "height": 1280
  },
  {
    "src": "/album/album-036.webp",
    "thumb": "/album/album-036-thumb.webp",
    "alt": "A woman in a black dress at the Leaders Dinner backdrop.",
    "caption": "",
    "event": "Mosaic Leaders Dinner",
    "date": "",
    "width": 960,
    "height": 1280
  },
  {
    "src": "/album/album-037.webp",
    "thumb": "/album/album-037-thumb.webp",
    "alt": "Two women at the Leaders Dinner.",
    "caption": "",
    "event": "Mosaic Leaders Dinner",
    "date": "",
    "width": 960,
    "height": 1280
  },
  {
    "src": "/album/album-038.webp",
    "thumb": "/album/album-038-thumb.webp",
    "alt": "A group photograph at the Leaders Dinner.",
    "caption": "",
    "event": "Mosaic Leaders Dinner",
    "date": "",
    "width": 1280,
    "height": 960
  },
  {
    "src": "/album/album-045.webp",
    "thumb": "/album/album-045-thumb.webp",
    "alt": "Guests in national dress at the Mosaic Cultural Day.",
    "caption": "",
    "event": "Mosaic Cultural Day",
    "date": "",
    "width": 960,
    "height": 1280
  },
  {
    "src": "/album/album-046.webp",
    "thumb": "/album/album-046-thumb.webp",
    "alt": "Two members in traditional dress at the Cultural Day.",
    "caption": "",
    "event": "Mosaic Cultural Day",
    "date": "",
    "width": 960,
    "height": 1280
  },
  {
    "src": "/album/album-047.webp",
    "thumb": "/album/album-047-thumb.webp",
    "alt": "A family group seated together at the Cultural Day.",
    "caption": "",
    "event": "Mosaic Cultural Day",
    "date": "",
    "width": 960,
    "height": 1280
  },
  {
    "src": "/album/album-049.webp",
    "thumb": "/album/album-049-thumb.webp",
    "alt": "A member holding the flag of Ghana at the Cultural Day.",
    "caption": "",
    "event": "Mosaic Cultural Day",
    "date": "",
    "width": 960,
    "height": 1280
  },
  {
    "src": "/album/album-051.webp",
    "thumb": "/album/album-051-thumb.webp",
    "alt": "Members in national dress standing together on stage.",
    "caption": "",
    "event": "Mosaic Cultural Day",
    "date": "",
    "width": 1280,
    "height": 960
  },
  {
    "src": "/album/album-052.webp",
    "thumb": "/album/album-052-thumb.webp",
    "alt": "Members in cultural dress celebrating together.",
    "caption": "",
    "event": "Mosaic Cultural Day",
    "date": "",
    "width": 960,
    "height": 1280
  },
  {
    "src": "/album/album-001.webp",
    "thumb": "/album/album-001-thumb.webp",
    "alt": "The congregation gathered for a group photograph in the church hall.",
    "caption": "",
    "event": "Church family",
    "date": "",
    "width": 1600,
    "height": 1286
  },
  {
    "src": "/album/album-003.webp",
    "thumb": "/album/album-003-thumb.webp",
    "alt": "A second group photograph of the congregation, taken from the front.",
    "caption": "",
    "event": "Church family",
    "date": "",
    "width": 1600,
    "height": 1200
  },
  {
    "src": "/album/album-062.webp",
    "thumb": "/album/album-062-thumb.webp",
    "alt": "A large group photograph of the church community.",
    "caption": "",
    "event": "Church family",
    "date": "",
    "width": 1280,
    "height": 960
  },
  {
    "src": "/album/album-063.webp",
    "thumb": "/album/album-063-thumb.webp",
    "alt": "Another group photograph of the congregation.",
    "caption": "",
    "event": "Church family",
    "date": "",
    "width": 1280,
    "height": 960
  },
  {
    "src": "/album/album-073.webp",
    "thumb": "/album/album-073-thumb.webp",
    "alt": "A family sitting together at a church gathering.",
    "caption": "",
    "event": "Church family",
    "date": "",
    "width": 960,
    "height": 1280
  },
  {
    "src": "/album/album-007.webp",
    "thumb": "/album/album-007-thumb.webp",
    "alt": "A pastor speaks from the podium during a church celebration, with a cake on the table.",
    "caption": "",
    "event": "Church celebration",
    "date": "",
    "width": 960,
    "height": 1280
  },
  {
    "src": "/album/album-008.webp",
    "thumb": "/album/album-008-thumb.webp",
    "alt": "Two pastors stand together at the front during a church celebration.",
    "caption": "",
    "event": "Church celebration",
    "date": "",
    "width": 960,
    "height": 1280
  },
  {
    "src": "/album/album-009.webp",
    "thumb": "/album/album-009-thumb.webp",
    "alt": "A pastor prays beside a celebration cake.",
    "caption": "",
    "event": "Church celebration",
    "date": "",
    "width": 960,
    "height": 1280
  },
  {
    "src": "/album/album-010.webp",
    "thumb": "/album/album-010-thumb.webp",
    "alt": "A woman speaks from the Mosaic Christian Community podium.",
    "caption": "",
    "event": "Church celebration",
    "date": "",
    "width": 960,
    "height": 1280
  },
  {
    "src": "/album/prayer-stand.webp",
    "thumb": "/album/prayer-stand-thumb.webp",
    "alt": "A woman stands with her eyes closed in prayer during a Sunday service, with other members standing behind her.",
    "caption": "",
    "event": "Sunday service",
    "date": "",
    "width": 1280,
    "height": 1600
  },
  {
    "src": "/album/prayer-together.webp",
    "thumb": "/album/prayer-together-thumb.webp",
    "alt": "Two women pray together during a Sunday service, one resting a hand on the other's arm, with other members behind them.",
    "caption": "",
    "event": "Sunday service",
    "date": "",
    "width": 1200,
    "height": 1600
  },
  {
    "src": "/album/worship-guitar.webp",
    "thumb": "/album/worship-guitar-thumb.webp",
    "alt": "A guitarist playing during a worship service.",
    "caption": "",
    "event": "Sunday service",
    "date": "",
    "width": 960,
    "height": 1280
  },
  {
    "src": "/album/offering.webp",
    "thumb": "/album/offering-thumb.webp",
    "alt": "Members collecting the offering during a service.",
    "caption": "",
    "event": "Sunday service",
    "date": "",
    "width": 960,
    "height": 1280
  },
  {
    "src": "/album/album-011.webp",
    "thumb": "/album/album-011-thumb.webp",
    "alt": "Members of the congregation seated during a service.",
    "caption": "",
    "event": "Sunday service",
    "date": "",
    "width": 960,
    "height": 1280
  },
  {
    "src": "/album/album-012.webp",
    "thumb": "/album/album-012-thumb.webp",
    "alt": "The congregation listening during a Sunday service.",
    "caption": "",
    "event": "Sunday service",
    "date": "",
    "width": 960,
    "height": 1280
  },
  {
    "src": "/album/album-013.webp",
    "thumb": "/album/album-013-thumb.webp",
    "alt": "A member in a blue vest dancing during worship.",
    "caption": "",
    "event": "Sunday service",
    "date": "",
    "width": 960,
    "height": 1280
  },
  {
    "src": "/album/album-014.webp",
    "thumb": "/album/album-014-thumb.webp",
    "alt": "The worship team leading a song, with a guitarist at the front.",
    "caption": "",
    "event": "Sunday service",
    "date": "",
    "width": 960,
    "height": 1280
  },
  {
    "src": "/album/album-015.webp",
    "thumb": "/album/album-015-thumb.webp",
    "alt": "Two women singing during worship.",
    "caption": "",
    "event": "Sunday service",
    "date": "",
    "width": 960,
    "height": 1280
  },
  {
    "src": "/album/album-016.webp",
    "thumb": "/album/album-016-thumb.webp",
    "alt": "Members collecting the offering during a service.",
    "caption": "",
    "event": "Sunday service",
    "date": "",
    "width": 960,
    "height": 1280
  },
  {
    "src": "/album/album-019.webp",
    "thumb": "/album/album-019-thumb.webp",
    "alt": "A man speaks into a microphone during a service.",
    "caption": "",
    "event": "Sunday service",
    "date": "",
    "width": 960,
    "height": 1280
  },
  {
    "src": "/album/album-039.webp",
    "thumb": "/album/album-039-thumb.webp",
    "alt": "A guitarist playing during worship.",
    "caption": "",
    "event": "Sunday service",
    "date": "",
    "width": 960,
    "height": 1280
  },
  {
    "src": "/album/album-041.webp",
    "thumb": "/album/album-041-thumb.webp",
    "alt": "A man singing into a microphone at the front of the church.",
    "caption": "",
    "event": "Sunday service",
    "date": "",
    "width": 960,
    "height": 1280
  },
  {
    "src": "/album/album-053.webp",
    "thumb": "/album/album-053-thumb.webp",
    "alt": "A member praying during a service.",
    "caption": "",
    "event": "Sunday service",
    "date": "",
    "width": 853,
    "height": 1280
  },
  {
    "src": "/album/album-055.webp",
    "thumb": "/album/album-055-thumb.webp",
    "alt": "The congregation gathered in prayer.",
    "caption": "",
    "event": "Sunday service",
    "date": "",
    "width": 1280,
    "height": 853
  },
  {
    "src": "/album/album-056.webp",
    "thumb": "/album/album-056-thumb.webp",
    "alt": "A guitarist playing during a service.",
    "caption": "",
    "event": "Sunday service",
    "date": "",
    "width": 853,
    "height": 1280
  },
  {
    "src": "/album/album-064.webp",
    "thumb": "/album/album-064-thumb.webp",
    "alt": "Members seated together during a service.",
    "caption": "",
    "event": "Sunday service",
    "date": "",
    "width": 960,
    "height": 1280
  },
  {
    "src": "/album/album-080.webp",
    "thumb": "/album/album-080-thumb.webp",
    "alt": "The congregation standing in prayer along the aisle.",
    "caption": "",
    "event": "Sunday service",
    "date": "",
    "width": 960,
    "height": 1280
  },
  {
    "src": "/album/album-086.webp",
    "thumb": "/album/album-086-thumb.webp",
    "alt": "The congregation standing together during worship.",
    "caption": "",
    "event": "Sunday service",
    "date": "",
    "width": 1280,
    "height": 960
  },
  {
    "src": "/album/album-084.webp",
    "thumb": "/album/album-084-thumb.webp",
    "alt": "A member standing beside the church Christmas tree.",
    "caption": "",
    "event": "Christmas",
    "date": "",
    "width": 960,
    "height": 1280
  }
]

export function albumGroups(photos: AlbumPhoto[] = albumPhotos): { event: string; photos: AlbumPhoto[] }[] {
  const groups: { event: string; photos: AlbumPhoto[] }[] = [];
  for (const photo of photos) {
    const group = groups.find((entry) => entry.event === photo.event);
    if (group) group.photos.push(photo);
    else groups.push({ event: photo.event, photos: [photo] });
  }
  return groups;
}
;
