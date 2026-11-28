import { PublicShell } from "@/components/PublicLayout";
import { AlbumGallery } from "@/components/AlbumGallery";
import { albumPhotos } from "@/lib/album";

export const dynamic = "force-static";

export default function AlbumPage() {
  return (
    <PublicShell>
      <section className="bg-moss px-4 pb-14 pt-24 text-white md:px-6 md:pt-28">
        <div className="mx-auto max-w-7xl">
          <a
            href="/about"
            className="focus-ring inline-flex min-h-11 items-center gap-2 font-sans-ui text-sm font-semibold text-white/75 transition-colors duration-200 hover:text-white"
          >
            <span aria-hidden="true">←</span> About
          </a>
          <p className="font-sans-ui mt-8 text-xs font-black uppercase tracking-[0.16em] text-brass">Church life</p>
          <h1 className="mt-4 max-w-3xl text-4xl font-black leading-[1.02] tracking-[-0.03em] md:text-6xl">
            Photographs from our gatherings.
          </h1>
          <p className="font-sans-ui mt-4 max-w-2xl text-lg leading-8 text-white/80">
            Services, prayer, and the moments around them. Tap a photograph to see it larger.
          </p>
        </div>
      </section>

      <div className="bg-ivory py-14">
        <AlbumGallery photos={albumPhotos} />
      </div>

      <section className="border-t border-moss/15 bg-ivory px-4 py-10 md:px-6">
        <div className="mx-auto max-w-3xl">
          <p className="font-sans-ui leading-7 text-stone">
            These are the photographs the church has shared so far. More will be added as the collection grows. If you
            have pictures from a church event, send them to <a className="font-semibold text-moss underline" href="mailto:info@mosaiclive.org">info@mosaiclive.org</a>.
          </p>
        </div>
      </section>
    </PublicShell>
  );
}
