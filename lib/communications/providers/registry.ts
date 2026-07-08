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
