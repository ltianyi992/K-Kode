import { LlmProvider, ProviderTurnRequest, ProviderTurnResponse } from "./provider.js";
export declare class MockProvider implements LlmProvider {
    readonly name = "mock";
    completeTurn(request: ProviderTurnRequest): Promise<ProviderTurnResponse>;
}
