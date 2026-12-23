/**
 * Every third-party analytics tag, tracking pixel or script is named here and
 * nowhere else.
 *
 * The list is empty today: the site loads none. That is the point of the file.
 * An entry is only ever added here, and `ConsentScripts` runs this list only
 * after the visitor has accepted, so a script cannot be introduced by dropping
 * a tag into a page and hoping nobody notices.
 *
 * Anything added here must also be allowed by the Content-Security-Policy in
 * middleware.ts, or the browser will block it regardless.
 */

export type ThirdPartyScript = {
  /** Stable name, used to make loading idempotent. */
  id: string;
  src: string;
  async?: boolean;
};

export const THIRD_PARTY_SCRIPTS: readonly ThirdPartyScript[] = [];

/** Appends each script once. Runs only after consent; see components/ConsentScripts.tsx. */
export function appendThirdPartyScripts(
  scripts: readonly ThirdPartyScript[],
  doc: Document = document
): void {
  for (const script of scripts) {
    const id = `consent-script-${script.id}`;
    if (doc.getElementById(id)) continue;

    const element = doc.createElement("script");
    element.id = id;
    element.src = script.src;
    element.async = script.async ?? true;
    doc.head.appendChild(element);
  }
}
