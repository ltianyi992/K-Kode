import { randomUUID } from "node:crypto";
import { ConversationMessage, RuntimeConfig, SessionTranscript, StreamCallbacks } from "../core/types.js";
import { LlmProvider, ProviderToolDefinition } from "../providers/provider.js";
import { FileSessionStore } from "./sessionStore.js";
import { DEFAULT_SYSTEM_PROMPT } from "./systemPrompt.js";
import { ToolDefinition } from "../tools/types.js";
import {
  EditFileArgs,
  ListDirectoryArgs,
  ReadFileArgs,
  ReplaceInFileArgs,
  RunShellArgs,
  SearchWorkspaceArgs,
} from "../tools/builtin.js";

function makeSystemMessage(config: RuntimeConfig): ConversationMessage {
  return {
    id: randomUUID(),
    role: "system",
    content: config.systemPromptOverride || DEFAULT_SYSTEM_PROMPT,
    createdAt: new Date().toISOString(),
  };
}

function buildProviderMessages(config: RuntimeConfig, session: SessionTranscript): ConversationMessage[] {
  return [makeSystemMessage(config), ...session.messages];
}

type BuiltinTool =
  | ToolDefinition<ListDirectoryArgs>
  | ToolDefinition<ReadFileArgs>
  | ToolDefinition<SearchWorkspaceArgs>
  | ToolDefinition<EditFileArgs>
  | ToolDefinition<ReplaceInFileArgs>
  | ToolDefinition<RunShellArgs>;

export class AgentRuntime {
  public constructor(
    private readonly config: RuntimeConfig,
    private readonly provider: LlmProvider,
    private readonly store: FileSessionStore,
    private readonly tools: BuiltinTool[],
  ) {}

  public async createSession(cwd: string): Promise<SessionTranscript> {
    return this.store.createSession(cwd, this.config.defaultModel);
  }

  public async streamUserTurn(
    sessionId: string,
    userInput: string,
    callbacks: StreamCallbacks = {},
  ): Promise<SessionTranscript> {
    let session = await this.store.appendMessage(sessionId, {
      role: "user",
      content: userInput,
    });

    const providerTools = this.tools.map<ProviderToolDefinition>(tool => ({
      name: tool.name,
      description: tool.description,
      inputSchema: tool.inputSchema,
    }));

    for (let step = 0; step < 8; step += 1) {
      const providerMessages = buildProviderMessages(this.config, session);
      callbacks.onStatus?.(step === 0 ? "thinking" : "reviewing tool results");
      const response = await this.provider.completeTurn({
        model: session.model,
        messages: providerMessages,
        tools: providerTools,
      });

      session = await this.store.appendMessage(session.id, {
        role: "assistant",
        content: response.text,
        toolCalls: response.toolCalls.length > 0 ? response.toolCalls : undefined,
        reasoningContent: response.reasoningContent,
      });

      if (response.toolCalls.length === 0) {
        callbacks.onStatus?.("drafting final answer");
        if (response.text) {
          callbacks.onTextChunk?.(response.text);
        }
        return session;
      }

      for (const toolCall of response.toolCalls) {
        callbacks.onStatus?.(`running ${toolCall.name}`);
        callbacks.onToolCall?.(toolCall.name, toolCall.arguments);
        const result = await this.executeTool(session.cwd, toolCall.name, toolCall.arguments);
        callbacks.onToolResult?.(toolCall.name, result.output, result.ok);

        session = await this.store.appendMessage(session.id, {
          role: "tool",
          name: toolCall.name,
          toolCallId: toolCall.id,
          content: result.output,
        });
      }
    }

    session = await this.store.appendMessage(session.id, {
      role: "assistant",
      content: "Stopped after reaching the maximum tool-execution steps for this turn.",
    });
    callbacks.onTextChunk?.("Stopped after reaching the maximum tool-execution steps for this turn.");
    return session;
  }

  private async executeTool(workspaceRoot: string, toolName: string, argsJson: string) {
    const tool = this.tools.find(item => item.name === toolName);
    if (!tool) {
      return {
        ok: false,
        output: `Unknown tool: ${toolName}`,
      };
    }

    let parsedArgs: unknown = {};
    try {
      parsedArgs = argsJson ? JSON.parse(argsJson) : {};
    } catch (error) {
      return {
        ok: false,
        output: `Invalid tool arguments for ${toolName}: ${error instanceof Error ? error.message : String(error)}`,
      };
    }

    const args = {
      workspaceRoot,
      ...(typeof parsedArgs === "object" && parsedArgs !== null ? parsedArgs : {}),
    };

    try {
      return await tool.execute(args as never);
    } catch (error) {
      return {
        ok: false,
        output: error instanceof Error ? error.message : String(error),
      };
    }
  }
}
