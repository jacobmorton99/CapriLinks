import "server-only";

import type { CommunicationChannel, CommunicationProviderAdapter } from "./contracts";
import { ProviderDispatchError } from "./contracts";
import { TelnyxSmsProvider } from "./telnyx";
import { TwilioSmsProvider } from "./twilio";

export function resolveCommunicationProvider(
  providerKey: string,
  channel: CommunicationChannel,
  accountReference: string
): CommunicationProviderAdapter {
  let provider: CommunicationProviderAdapter;

  if (providerKey === "twilio" && channel === "sms") {
    provider = TwilioSmsProvider.fromEnvironment();
  } else if (providerKey === "telnyx" && channel === "sms") {
    // Telnyx is inactive/future-provider infrastructure as of 2026-07-27
    // (docs/caprilinks-phase0-reconciliation-2026-07.md §4.1) — not part of the
    // active launch architecture. This branch stays functional only so an
    // already-provisioned telnyx-keyed endpoint doesn't dispatch-crash and so
    // the adapter remains available as a rollback path; do not provision new
    // telnyx endpoints or route new product logic through this branch.
    provider = TelnyxSmsProvider.fromEnvironment();
  } else {
    throw new ProviderDispatchError(
      `No communication provider adapter is registered for ${providerKey}/${channel}`,
      "permanent",
      "adapter_not_registered"
    );
  }

  if (!provider.channels.includes(channel)) {
    throw new ProviderDispatchError("Provider adapter does not support the endpoint channel", "permanent", "unsupported_channel");
  }
  if (provider.accountReference !== accountReference) {
    throw new ProviderDispatchError("Provider endpoint account does not match configured credentials", "permanent", "account_mismatch");
  }
  return provider;
}
