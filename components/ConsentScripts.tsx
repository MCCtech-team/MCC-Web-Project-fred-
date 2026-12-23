"use client";

import { useEffect } from "react";
import { consentAllowsTracking, subscribeConsent } from "@/lib/consent";
import { THIRD_PARTY_SCRIPTS, appendThirdPartyScripts } from "@/lib/consentScripts";

/**
 * The only place a third-party script enters the page.
 *
 * Mounted once, in the root layout. It checks the stored choice on mount and
 * subscribes to the consent event, so accepting loads the scripts immediately
 * without a reload and without polling the server or the database.
 *
 * If consent is withdrawn, loaded scripts cannot be unloaded by removing a tag;
 * the choice is stored and the next page load starts clean.
 */
export function ConsentScripts() {
  useEffect(() => {
    const sync = () => {
      if (consentAllowsTracking()) appendThirdPartyScripts(THIRD_PARTY_SCRIPTS);
    };

    sync();
    return subscribeConsent(sync);
  }, []);

  return null;
}
