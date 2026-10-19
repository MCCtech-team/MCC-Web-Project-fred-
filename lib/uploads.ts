/**
 * Upload inspection.
 *
 * `file.type` is whatever the browser (or an attacker with curl) says it is.
 * The media route used to trust that string plus the byte count, so an HTML or
 * SVG document could be uploaded as `image/png`, stored in a public bucket and
 * served from the church's own origin. Type is now read from the file itself.
 *
 * Images also have identifying metadata removed before storage: phone photos
 * commonly carry GPS coordinates and a device serial, and an event flyer does
 * not need either.
 */

export type DetectedUpload = { mime: string; ext: string };

const ascii = (bytes: Uint8Array, start: number, length: number) =>
  String.fromCharCode(...bytes.slice(start, start + length));

function startsWith(bytes: Uint8Array, signature: number[], offset = 0) {
  if (bytes.length < offset + signature.length) return false;
  return signature.every((value, index) => bytes[offset + index] === value);
}

/** Extension from the client's filename, lowercased and bounded. */
function extensionOf(name: string) {
  const match = /\.([a-z0-9]{1,5})$/i.exec(name || "");
  return match ? match[1].toLowerCase() : "";
}

const zipMimes: Record<string, DetectedUpload> = {
  docx: { mime: "application/vnd.openxmlformats-officedocument.wordprocessingml.document", ext: "docx" },
  xlsx: { mime: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", ext: "xlsx" }
};

const oleMimes: Record<string, DetectedUpload> = {
  doc: { mime: "application/msword", ext: "doc" },
  xls: { mime: "application/vnd.ms-excel", ext: "xls" }
};

/**
 * Identify a file from its leading bytes.
 *
 * Returns null when the bytes match nothing permitted -- including SVG, HTML
 * and every other text/XML format -- so the caller rejects rather than storing
 * something the serving origin will execute or render.
 */
export function detectUpload(bytes: Uint8Array, filename: string, declaredMime: string): DetectedUpload | null {
  if (startsWith(bytes, [0xff, 0xd8, 0xff])) return { mime: "image/jpeg", ext: "jpg" };
  if (startsWith(bytes, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return { mime: "image/png", ext: "png" };
  if (startsWith(bytes, [0x52, 0x49, 0x46, 0x46]) && ascii(bytes, 8, 4) === "WEBP") return { mime: "image/webp", ext: "webp" };
  if (ascii(bytes, 0, 5) === "%PDF-") return { mime: "application/pdf", ext: "pdf" };

  // ZIP container: docx and xlsx share the signature, so the filename decides
  // which of the two permitted types it is. An ordinary .zip is not allowed.
  if (startsWith(bytes, [0x50, 0x4b, 0x03, 0x04]) || startsWith(bytes, [0x50, 0x4b, 0x05, 0x06])) {
    return zipMimes[extensionOf(filename)] || null;
  }

  // Legacy OLE container: .doc and .xls.
  if (startsWith(bytes, [0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1])) {
    return oleMimes[extensionOf(filename)] || null;
  }

  // CSV is the one text format accepted. It must decode as text, contain no
  // NUL byte, and not begin with markup -- a ".csv" that starts with "<" is an
  // HTML or SVG document wearing a different extension.
  if (declaredMime === "text/csv" || extensionOf(filename) === "csv") {
    const head = bytes.slice(0, 4096);
    if (head.includes(0)) return null;
    let text = "";
    try {
      text = new TextDecoder("utf-8", { fatal: true }).decode(head).trimStart().toLowerCase();
    } catch {
      return null;
    }
    if (!text) return null;
    if (text.startsWith("<") || text.startsWith("<?xml") || text.includes("<script")) return null;
    return { mime: "text/csv", ext: "csv" };
  }

  return null;
}

/** JPEG markers that carry EXIF, Photoshop data or a free-text comment. */
const jpegDropMarkers = new Set([0xe1, 0xed, 0xfe]);

/** PNG ancillary chunks that carry text or EXIF. */
const pngDropChunks = new Set(["tEXt", "zTXt", "iTXt", "eXIf", "tIME"]);

function crc32(bytes: Uint8Array): number {
  let crc = 0xffffffff;
  for (const byte of bytes) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit++) {
      crc = (crc >>> 1) ^ (0xedb88320 & -(crc & 1));
    }
  }
  return (crc ^ 0xffffffff) >>> 0;
}

/** RIFF/WEBP chunks that carry EXIF or XMP metadata. */
const webpDropChunks = new Set(["EXIF", "XMP "]);

/**
 * WebP is a RIFF container: a 12-byte header, then `fourcc + size + data`
 * chunks padded to an even length. Drop the metadata chunks and rewrite the
 * container length so decoders still accept the file.
 */
function stripWebp(bytes: Uint8Array): Uint8Array {
  if (bytes.length < 12 || ascii(bytes, 0, 4) !== "RIFF" || ascii(bytes, 8, 4) !== "WEBP") return bytes;

  const out: number[] = Array.from(bytes.slice(0, 12));
  let offset = 12;
  while (offset + 8 <= bytes.length) {
    const type = ascii(bytes, offset, 4);
    const size = (bytes[offset + 4] | (bytes[offset + 5] << 8) | (bytes[offset + 6] << 16) | (bytes[offset + 7] << 24)) >>> 0;
    const end = offset + 8 + size + (size % 2);
    if (end > bytes.length) {
      out.push(...bytes.slice(offset));
      break;
    }
    if (!webpDropChunks.has(type)) out.push(...bytes.slice(offset, end));
    offset = end;
  }

  const riffSize = out.length - 8;
  out[4] = riffSize & 0xff;
  out[5] = (riffSize >>> 8) & 0xff;
  out[6] = (riffSize >>> 16) & 0xff;
  out[7] = (riffSize >>> 24) & 0xff;
  return Uint8Array.from(out);
}

/**
 * Remove identifying metadata from JPEG, PNG and WebP.
 *
 * JPEG: drop APP1 (EXIF/XMP), APP13 (Photoshop/IPTC) and COM. APP0 (JFIF) and
 * APP2 (ICC colour profile) stay, so the image still renders identically.
 * PNG: drop tEXt, zTXt, iTXt, eXIf and tIME chunks, recomputing each CRC.
 * WebP: drop the EXIF and XMP RIFF chunks and correct the container length.
 *
 * Other types are returned unchanged.
 */
export function stripImageMetadata(bytes: Uint8Array, mime: string): Uint8Array {
  if (mime === "image/webp") return stripWebp(bytes);
  if (mime !== "image/jpeg" && mime !== "image/png") return bytes;

  if (mime === "image/png") {
    if (bytes.length < 8) return bytes;
    const chunks: number[] = Array.from(bytes.slice(0, 8));
    let offset = 8;
    while (offset + 12 <= bytes.length) {
      const length = ((bytes[offset] << 24) | (bytes[offset + 1] << 16) | (bytes[offset + 2] << 8) | bytes[offset + 3]) >>> 0;
      const end = offset + 12 + length;
      if (end > bytes.length) break;
      const type = ascii(bytes, offset + 4, 4);
      if (!pngDropChunks.has(type)) {
        chunks.push(...bytes.slice(offset, offset + 8 + length));
        const crc = crc32(bytes.slice(offset + 4, offset + 8 + length));
        chunks.push((crc >>> 24) & 0xff, (crc >>> 16) & 0xff, (crc >>> 8) & 0xff, crc & 0xff);
      }
      offset = end;
      if (type === "IEND") break;
    }
    return Uint8Array.from(chunks);
  }

  const out: number[] = [0xff, 0xd8];
  let offset = 2;
  while (offset + 1 < bytes.length) {
    if (bytes[offset] !== 0xff) break;
    const marker = bytes[offset + 1];

    // Standalone markers: RST0-RST7, SOI, EOI, TEM.
    if (marker === 0xd8 || marker === 0x01 || (marker >= 0xd0 && marker <= 0xd9)) {
      out.push(0xff, marker);
      offset += 2;
      continue;
    }

    // Start of scan: everything from here on is entropy-coded image data.
    if (marker === 0xda) {
      out.push(...bytes.slice(offset));
      break;
    }

    if (offset + 3 >= bytes.length) break;
    const length = (bytes[offset + 2] << 8) | bytes[offset + 3];
    if (length < 2) break;
    const end = offset + 2 + length;
    if (end > bytes.length) break;
    if (!jpegDropMarkers.has(marker)) out.push(...bytes.slice(offset, end));
    offset = end;
  }

  return Uint8Array.from(out);
}
