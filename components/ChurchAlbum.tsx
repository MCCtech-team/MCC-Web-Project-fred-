import { albumPhotos, type AlbumPhoto } from "@/lib/album";
import { PhotoDeck } from "./PhotoDeck";

/**
 * The album section on About.
 *
 * One photograph on display, in a deck that can be swapped in place. The album
 * page stays the second route for anyone who wants the whole set at once.
 */
export function ChurchAlbum({ photos = albumPhotos, limit = photos.length }: { photos?: AlbumPhoto[]; limit?: number }) {
  const items = photos.slice(0, limit);

  return (
    <section className="px-4 py-16 md:px-6">
      <div className="mx-auto grid max-w-7xl gap-12 lg:grid-cols-[minmax(0,26rem)_1fr] lg:items-center lg:gap-16">
        <PhotoDeck photos={items} />

        <div className="max-w-xl">
          <p className="font-sans-ui text-xs font-black uppercase tracking-[0.16em] text-cedar">Church life</p>
          <h2 className="mt-3 text-3xl font-black leading-tight text-ink md:text-4xl">A few moments from our gatherings.</h2>
          <p className="font-sans-ui mt-3 leading-7 text-stone">
            Photographs from services and church events, shared by the church. More are added as they come in.
          </p>
          <a
            href="/about/album"
            className="focus-ring mt-6 inline-flex min-h-11 items-center gap-2 rounded-full bg-moss px-5 font-sans-ui text-sm font-bold text-white transition-colors duration-200 hover:bg-charcoal"
          >
            See the album
          </a>
        </div>
      </div>
    </section>
  );
}
