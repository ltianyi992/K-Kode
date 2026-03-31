import { ConversationMessage, ConversationToolCall } from "../core/types.js";
import { ToolSchema } from "../tools/types.js";
export interface ProviderToolDefinition {
    name: string;
    description: string;
    inputSchema: ToolSchema;
}
export interface ProviderTurnRequest {
    model: string;
    messages: ConversationMessage[];
    tools?: ProviderToolDefinition[];
}
export interface ProviderTurnResponse {
    text: string;
    toolCalls: ConversationToolCall[];
    reasoningContent?: string;
}
export interface LlmProvider {
    readonly name: string;
    completeTurn(request: ProviderTurnRequest): Promise<ProviderTurnResponse>;
}
