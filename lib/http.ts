import { NextResponse } from "next/server";

/**
 * Boundary helpers for route handlers.
 *
 * `request.json()` throws on malformed input, and in several handlers that throw
 * happened outside the try/catch and became an unhandled 500. It also had no
 * size limit: a caller could send megabytes of JSON before validation ever saw
 * it. Both are fixed here, in one place.
 */

/** Default cap for JSON endpoints. The largest legitimate payload is a custom form. */
export const MAX_JSON_BYTES = 64 * 1024;

/** Form submissions can legitimately be larger, but not unbounded. */
export const MAX_FORM_BYTES = 256 * 1024;

type JsonReadResult =
  | { ok: true; data: unknown }
  | { ok: false; response: NextResponse };

export async function readJsonBody(request: Request, maxBytes = MAX_JSON_BYTES): Promise<JsonReadResult> {
  const declared = Number(request.headers.get("content-length") || "0");
  if (Number.isFinite(declared) && declared > maxBytes) {
    return {
      ok: false,
      response: NextResponse.json({ ok: false, error: "Request is too large." }, { status: 413 })
    };
  }

  // Content-Length can be absent or wrong, so measure what actually arrives --
  // and stop reading the moment the cap is crossed. `request.text()` would
  // buffer the whole body first, which let a chunked request exhaust memory
  // before the 413 was ever returned.
  let text: string;
  try {
    if (!request.body) {
      text = "";
    } else {
      const reader = request.body.getReader();
      const chunks: Uint8Array[] = [];
      let total = 0;
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        if (!value) continue;
        total += value.byteLength;
        if (total > maxBytes) {
          await reader.cancel();
          return {
            ok: false,
            response: NextResponse.json({ ok: false, error: "Request is too large." }, { status: 413 })
          };
        }
        chunks.push(value);
      }
      const merged = new Uint8Array(total);
      let offset = 0;
      for (const chunk of chunks) {
        merged.set(chunk, offset);
        offset += chunk.byteLength;
      }
      text = new TextDecoder().decode(merged);
    }
  } catch {
    return {
      ok: false,
      response: NextResponse.json({ ok: false, error: "Invalid request." }, { status: 400 })
    };
  }

  try {
    return { ok: true, data: JSON.parse(text || "{}") };
  } catch {
    return {
      ok: false,
      response: NextResponse.json({ ok: false, error: "Invalid request." }, { status: 400 })
    };
  }
}

/**
 * Reject a browser request whose Origin is another site.
 *
 * This is defence in depth, not authentication: a script can forge Origin, but
 * a browser submitting a cross-site form cannot. Requests with no Origin (curl,
 * server-to-server, some privacy tools) are allowed so the public API keeps
 * working; the schema and rate limit remain the real gate.
 */
export function crossOriginResponse(request: Request): NextResponse | null {
  const site = request.headers.get("sec-fetch-site");
  if (site === "cross-site") {
    return NextResponse.json({ ok: false, error: "Request not accepted." }, { status: 403 });
  }

  const origin = request.headers.get("origin");
  if (!origin) return null;

  let expected: string;
  try {
    expected = new URL(request.url).origin;
  } catch {
    return NextResponse.json({ ok: false, error: "Request not accepted." }, { status: 403 });
  }

  if (origin !== expected) {
    return NextResponse.json({ ok: false, error: "Request not accepted." }, { status: 403 });
  }
  return null;
}

/**
 * True when a hidden honeypot field came back filled in.
 *
 * A signal, never a reason to discard a submission. Browser autofill and some
 * password managers populate fields named "website" even when the field is
 * hidden, which is why the trap is now called `mosaic_check` and why the
 * routes flag a hit instead of returning early. A false positive used to throw
 * a real person's form away while telling them it had been saved.
 *
 * The legacy names stay readable for one release so a page cached before the
 * rename still reports the same signal.
 */
export function looksAutomated(body: unknown): boolean {
  if (!body || typeof body !== "object") return false;
  const record = body as Record<string, unknown>;
  const value = record.mosaic_check ?? record.website ?? record.company ?? record._hp;
  return typeof value === "string" && value.trim() !== "";
}

/**
 * Maximum nesting depth of a JSON value, counted to a small ceiling.
 *
 * `z.record(z.any())` accepts any tree. An admin-defined form field is trusted
 * to describe fields, not to define a 10,000-level object that the JSON parser
 * and every later consumer must walk.
 */
export function jsonDepth(value: unknown, depth = 0): number {
  if (depth > 20) return depth;
  if (Array.isArray(value)) {
    return value.reduce((max, item) => Math.max(max, jsonDepth(item, depth + 1)), depth);
  }
  if (value && typeof value === "object") {
    return Object.values(value as Record<string, unknown>).reduce<number>(
      (max, item) => Math.max(max, jsonDepth(item, depth + 1)),
      depth
    );
  }
  return depth;
}

/** Bounded, non-reflective error text. Details go to the server log, never the client. */
export function publicError(context: string) {
  console.error(`[${new Date().toISOString()}] ${context}`);
  return "Something went wrong. Please try again, or contact the church team.";
}
