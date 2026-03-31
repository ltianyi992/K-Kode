import { ConversationMessage, ConversationToolCall, RuntimeConfig } from "../core/types.js";
import { LlmProvider, ProviderToolDefinition, ProviderTurnRequest, ProviderTurnResponse } from "./provider.js";

interface MoonshotToolCall {
  id: string;
  type: "function";
  function: {
    name: string;
    arguments: string;
  };
}

interface MoonshotMessage {
  role: string;
  content: string | null;
  name?: string;
  tool_call_id?: string;
  tool_calls?: MoonshotToolCall[];
  reasoning_content?: string;
}

interface MoonshotResponseShape {
  error?: {
    message?: string;
  };
  choices?: Array<{
    message?: MoonshotMessage;
  }>;
}

function toMoonshotMessage(message: ConversationMessage): MoonshotMessage {
  switch (message.role) {
    case "system":
      return {
        role: "system",
        content: message.content,
      };
    case "user":
      return {
        role: "user",
        content: message.content,
        ...(message.name ? { name: message.name } : {}),
      };
    case "assistant":
      return {
        role: "assistant",
        content: message.content || null,
        ...(message.name ? { name: message.name } : {}),
        ...(message.reasoningContent
          ? {
              reasoning_content: message.reasoningContent,
            }
          : {}),
        ...(message.toolCalls
          ? {
              tool_calls: message.toolCalls.map(toolCall => ({
                id: toolCall.id,
                type: "function",
                function: {
                  name: toolCall.name,
                  arguments: toolCall.arguments,
                },
              })),
            }
          : {}),
      };
    case "tool":
      return {
        role: "tool",
        content: message.content,
        tool_call_id: message.toolCallId || "local-tool",
        ...(message.name ? { name: message.name } : {}),
      };
    default: {
      const exhaustive: never = message.role;
      throw new Error(`Unsupported conversation role: ${exhaustive}`);
    }
  }
}

function mapMessages(messages: ConversationMessage[]): MoonshotMessage[] {
  return messages.map(toMoonshotMessage);
}

function mapTools(tools: ProviderToolDefinition[] | undefined) {
  if (!tools || tools.length === 0) {
    return undefined;
  }

  return tools.map(tool => ({
    type: "function",
    function: {
      name: tool.name,
      description: tool.description,
      parameters: tool.inputSchema,
    },
  }));
}

function mapToolCalls(toolCalls: MoonshotToolCall[] | undefined): ConversationToolCall[] {
  if (!toolCalls || toolCalls.length === 0) {
    return [];
  }

  return toolCalls.map(toolCall => ({
    id: toolCall.id,
    name: toolCall.function.name,
    arguments: toolCall.function.arguments,
  }));
}

export class MoonshotProvider implements LlmProvider {
  public readonly name = "moonshot";
  private readonly apiKey: string;
  private readonly baseUrl: string;

  public constructor(config: RuntimeConfig) {
    this.apiKey = config.apiKey;
    this.baseUrl = config.apiBaseUrl.replace(/\/+$/, "");
  }

  public async completeTurn(request: ProviderTurnRequest): Promise<ProviderTurnResponse> {
    const response = await fetch(`${this.baseUrl}/chat/completions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${this.apiKey}`,
      },
      body: JSON.stringify({
        model: request.model,
        messages: mapMessages(request.messages),
        tools: mapTools(request.tools),
        tool_choice: request.tools && request.tools.length > 0 ? "auto" : undefined,
        temperature: 1,
      }),
    });

    const payload = (await response.json()) as MoonshotResponseShape;
    if (!response.ok) {
      throw new Error(payload.error?.message || `Moonshot request failed with status ${response.status}`);
    }

    const message = payload.choices?.[0]?.message;
    return {
      text: typeof message?.content === "string" ? message.content : "",
      toolCalls: mapToolCalls(message?.tool_calls),
      reasoningContent: message?.reasoning_content,
    };
  }
}
