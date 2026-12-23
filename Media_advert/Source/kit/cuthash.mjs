/**
 * The part of a spec that changes the picture.
 *
 * `published`, `posterAt` and `route` are filing metadata: moving a video into a
 * different folder or picking a different poster frame does not make the render
 * stale. Everything else here can change a cut, so it is hashed and compared
 * against the stamp written at publish time.
 */
import { createHash } from "node:crypto";

export function cutHash(spec) {
  const cut = {
    slug: spec.slug,
    title: spec.title,
    mode: spec.mode,
    demo: spec.demo,
    sampleChip: spec.sampleChip,
    nav: spec.nav,
    claim: spec.claim,
    caption: spec.caption,
    scenes: spec.scenes,
  };
  return createHash("sha256").update(JSON.stringify(cut)).digest("hex").slice(0, 12);
}
