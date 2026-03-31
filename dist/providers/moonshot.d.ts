import { RuntimeConfig } from "../core/types.js";
import { LlmProvider, ProviderTurnRequest, ProviderTurnResponse } from "./provider.js";
export declare class MoonshotProvider implements LlmProvider {
    readonly name = "moonshot";
    private readonly apiKey;
    private readonly baseUrl;
    constructor(config: RuntimeConfig);
    completeTurn(request: ProviderTurnRequest): Promise<ProviderTurnResponse>;
}
