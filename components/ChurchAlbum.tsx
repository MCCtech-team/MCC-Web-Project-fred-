import { albumPhotos, type AlbumPhoto } from "@/lib/album";

/**
 * The album preview on the About page.
 *
 * A pair of photographs, captioned, with a way into the full album. Two is
 * enough to show what the page is for; the album page carries the rest as the
 * church adds them.
 */
export function ChurchAlbum({ photos = albumPhotos, limit = 2 }: { photos?: AlbumPhoto[]; limit?: number }) {
  const items = photos.slice(0, limit);

  return (
    <section className="px-4 py-16 md:px-6">
      <div className="mx-auto max-w-7xl">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="max-w-xl">
            <p className="font-sans-ui text-xs font-black uppercase tracking-[0.16em] text-cedar">Church life</p>
            <h2 className="mt-3 text-3xl font-black leading-tight text-ink md:text-4xl">A few moments from our gatherings.</h2>
            <p className="font-sans-ui mt-3 leading-7 text-stone">
              Photographs from services and church events, shared by the church. More are added as they come in.
            </p>
          </div>
          <a
            href="/about/album"
            className="focus-ring inline-flex min-h-11 items-center gap-2 rounded-full border border-moss/20 px-5 font-sans-ui text-sm font-bold text-moss transition-colors duration-200 hover:bg-moss hover:text-white"
          >
            See the album
          </a>
        </div>

        <div className="mt-8 grid gap-4 sm:grid-cols-2">
          {items.map((photo) => (
            <figure key={photo.src} className="group">
              <img
                src={photo.thumb}
                alt={photo.alt}
                width={photo.width}
                height={photo.height}
                loading="lazy"
                className="aspect-[4/5] w-full rounded-[1.4rem] object-cover"
              />
              <figcaption className="font-sans-ui mt-3 text-sm leading-6 text-stone">
                <span className="block text-ink">{photo.caption}</span>
                <span className="block text-xs uppercase tracking-[0.12em] text-stone/80">
                  {photo.event} · {photo.date.slice(0, 4)}
                </span>
              </figcaption>
            </figure>
          ))}
        </div>
      </div>
    </section>
  );
}
