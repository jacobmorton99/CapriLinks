import "server-only";

import type { AiFrontDeskAnswerRequest, AiFrontDeskAnswerResult, AiFrontDeskProvider } from "./contracts";

// NoopAiFrontDeskProvider: the safe default until a real provider is connected
// (Phase 5.4). Never calls an external API, never requires credentials, and
// always escalates instead of guessing — so it is safe to leave wired up
// permanently as the fallback even after a real provider is registered.
export class NoopAiFrontDeskProvider implements AiFrontDeskProvider {
  readonly name = "noop";

  isConfigured(): boolean {
    return true;
  }

  async answerQuestion(_request: AiFrontDeskAnswerRequest): Promise<AiFrontDeskAnswerResult> {
    return {
      providerName: this.name,
      answer: "I'm not able to answer that yet. I'll make sure a team member follows up with you.",
      confidence: 0,
      sourceGrounded: false,
      escalate: true
    };
  }
}
