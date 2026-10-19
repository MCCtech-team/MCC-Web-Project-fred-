import { describe, expect, it } from "vitest";
import { detectUpload, stripImageMetadata } from "@/lib/uploads";

const bytes = (...values: number[]) => Uint8Array.from(values);
const text = (value: string) => new TextEncoder().encode(value);

const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];

/** Build a PNG chunk: length, type, data, CRC. The CRC is not verified here. */
function pngChunk(type: string, data: number[] = []): number[] {
  const length = data.length;
  return [
    (length >>> 24) & 0xff,
    (length >>> 16) & 0xff,
    (length >>> 8) & 0xff,
    length & 0xff,
    ...[...type].map((character) => character.charCodeAt(0)),
    ...data,
    0,
    0,
    0,
    0
  ];
}

function pngWith(...chunks: number[][]): Uint8Array {
  return Uint8Array.from([...PNG_SIGNATURE, ...chunks.flat()]);
}

/** Minimal JPEG: SOI, one segment, SOS, entropy data. */
function jpegWith(marker: number, payload: number[], tail: number[]): Uint8Array {
  const length = payload.length + 2;
  return bytes(
    0xff, 0xd8,
    0xff, marker, (length >> 8) & 0xff, length & 0xff, ...payload,
    ...tail
  );
}

describe("detectUpload", () => {
  it("recognises a real JPEG regardless of the declared type", () => {
    expect(detectUpload(bytes(0xff, 0xd8, 0xff, 0xe0, 0, 1), "whatever.html", "text/html")).toEqual({
      mime: "image/jpeg",
      ext: "jpg"
    });
  });

  it("recognises PNG and WebP from their signatures", () => {
    expect(detectUpload(pngWith(pngChunk("IHDR")), "a.png", "application/octet-stream")).toEqual({
      mime: "image/png",
      ext: "png"
    });
    const webp = bytes(0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x45, 0x42, 0x50);
    expect(detectUpload(webp, "a.webp", "image/webp")?.mime).toBe("image/webp");
  });

  it("recognises PDF", () => {
    expect(detectUpload(text("%PDF-1.7\n"), "a.pdf", "application/pdf")?.mime).toBe("application/pdf");
  });

  it("rejects SVG and HTML wearing an image type", () => {
    // This is the finding: `file.type` said image/png, the bytes said markup,
    // and the public bucket served it from the church's own origin.
    expect(detectUpload(text("<svg xmlns=\"http://www.w3.org/2000/svg\"><script>alert(1)</script></svg>"), "logo.png", "image/png")).toBeNull();
    expect(detectUpload(text("<!doctype html><html></html>"), "photo.jpg", "image/jpeg")).toBeNull();
  });

  it("rejects a plain zip and an unknown container", () => {
    expect(detectUpload(bytes(0x50, 0x4b, 0x03, 0x04, 0, 0), "archive.zip", "application/zip")).toBeNull();
    expect(detectUpload(bytes(0x1f, 0x8b, 0x08), "archive.gz", "application/gzip")).toBeNull();
  });

  it("maps ZIP bytes to docx or xlsx only by extension", () => {
    const zip = bytes(0x50, 0x4b, 0x03, 0x04, 0, 0);
    expect(detectUpload(zip, "minutes.docx", "application/octet-stream")?.ext).toBe("docx");
    expect(detectUpload(zip, "register.xlsx", "application/octet-stream")?.ext).toBe("xlsx");
    expect(detectUpload(zip, "minutes.exe", "application/octet-stream")).toBeNull();
  });

  it("maps OLE bytes to legacy doc or xls", () => {
    const ole = bytes(0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1);
    expect(detectUpload(ole, "old.doc", "application/msword")?.ext).toBe("doc");
    expect(detectUpload(ole, "old.xls", "application/vnd.ms-excel")?.ext).toBe("xls");
    expect(detectUpload(ole, "old.rtf", "application/rtf")).toBeNull();
  });

  it("accepts CSV text, including UTF-8 names", () => {
    expect(detectUpload(text("Name,Phone\n张伟,0431\n"), "members.csv", "text/csv")).toEqual({
      mime: "text/csv",
      ext: "csv"
    });
  });

  it("rejects a file that is called CSV but contains NUL bytes or markup", () => {
    expect(detectUpload(bytes(0x4e, 0x61, 0x6d, 0x65, 0x00, 0x2c), "evil.csv", "text/csv")).toBeNull();
    expect(detectUpload(text("<html><script>alert(1)</script></html>"), "evil.csv", "text/csv")).toBeNull();
    expect(detectUpload(text("<?xml version=\"1.0\"?><x/>"), "evil.csv", "text/csv")).toBeNull();
  });

  it("rejects empty content", () => {
    expect(detectUpload(new Uint8Array(), "nothing.csv", "text/csv")).toBeNull();
  });
});

describe("stripImageMetadata", () => {
  it("drops JPEG APP1, APP13 and COM while keeping the image", () => {
    const exif = [0x45, 0x78, 0x69, 0x66, 0, 0]; // "Exif\0\0"
    const app0 = [0x4a, 0x46, 0x49, 0x46, 0];
    const scan = [0xff, 0xda, 0x00, 0x02, 0x11, 0x22, 0xff, 0xd9];

    const input = bytes(
      0xff, 0xd8,
      0xff, 0xe0, 0x00, app0.length + 2, ...app0,
      0xff, 0xe1, 0x00, exif.length + 2, ...exif,
      0xff, 0xed, 0x00, 0x04, 0x00, 0x00,
      0xff, 0xfe, 0x00, 0x04, 0x41, 0x42,
      ...scan
    );

    const output = stripImageMetadata(input, "image/jpeg");
    const asText = Array.from(output).join(",");

    expect(output[0]).toBe(0xff);
    expect(output[1]).toBe(0xd8);
    // APP0 stays.
    expect(asText).toContain("255,224,0,7,74,70,73,70,0");
    // EXIF, Photoshop and the comment are gone.
    expect(asText).not.toContain("69,120,105,102");
    expect(asText).not.toContain("255,237");
    expect(asText).not.toContain("255,254");
    // The scan survives byte-for-byte.
    expect(Array.from(output.slice(-scan.length))).toEqual(scan);
  });

  it("drops PNG text and EXIF chunks and keeps IHDR and IEND", () => {
    const ihdr = pngChunk("IHDR", [0, 0, 0, 1, 0, 0, 0, 1, 8, 6, 0, 0, 0]);
    const exif = pngChunk("eXIf", [0x4d, 0x4d, 0x00, 0x2a]);
    const textChunk = pngChunk("tEXt", [...text("Comment"), 0, 0x47, 0x50, 0x53]);
    const end = pngChunk("IEND");

    const output = stripImageMetadata(pngWith(ihdr, exif, textChunk, end), "image/png");
    const types: string[] = [];
    for (let offset = 8; offset + 12 <= output.length; ) {
      const length = ((output[offset] << 24) | (output[offset + 1] << 16) | (output[offset + 2] << 8) | output[offset + 3]) >>> 0;
      types.push(String.fromCharCode(...output.slice(offset + 4, offset + 8)));
      offset += 12 + length;
    }

    expect(types).toEqual(["IHDR", "IEND"]);
    expect(Array.from(output.slice(0, 8))).toEqual(PNG_SIGNATURE);
  });

  it("drops WebP EXIF and XMP chunks and rewrites the RIFF length", () => {
    const chunk = (type: string, data: number[]) => {
      const padded = data.length % 2 === 1 ? [...data, 0] : data;
      return [...text(type), padded.length & 0xff, (padded.length >>> 8) & 0xff, (padded.length >>> 16) & 0xff, (padded.length >>> 24) & 0xff, ...padded];
    };
    const payload = [
      ...chunk("VP8X", [0, 0, 0, 0, 0, 0, 0, 0, 0, 0]),
      ...chunk("EXIF", [0x4d, 0x4d, 0x00, 0x2a, 0x01]),
      ...chunk("XMP ", [0x3c, 0x78, 0x3e]),
      ...chunk("VP8 ", [1, 2, 3, 4])
    ];
    const header = [...text("RIFF"), 0, 0, 0, 0, ...text("WEBP")];
    const riffSize = header.length + payload.length - 8;
    header[4] = riffSize & 0xff;
    header[5] = (riffSize >>> 8) & 0xff;
    header[6] = (riffSize >>> 16) & 0xff;
    header[7] = (riffSize >>> 24) & 0xff;

    const output = stripImageMetadata(bytes(...header, ...payload), "image/webp");
    const asText = String.fromCharCode(...output);
    expect(asText).toContain("VP8X");
    expect(asText).toContain("VP8 ");
    expect(asText).not.toContain("EXIF");
    expect(asText).not.toContain("XMP ");
    const outputSize = output[4] | (output[5] << 8) | (output[6] << 16) | (output[7] << 24);
    expect(outputSize).toBe(output.length - 8);
  });

  it("leaves other formats untouched", () => {
    const pdf = text("%PDF-1.7\n");
    expect(stripImageMetadata(pdf, "application/pdf")).toBe(pdf);
  });
});
