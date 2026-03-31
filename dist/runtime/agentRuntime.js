import { randomUUID } from "node:crypto";
import { DEFAULT_SYSTEM_PROMPT } from "./systemPrompt.js";
function makeSystemMessage(config) {
    return {
        id: randomUUID(),
        role: "system",
        content: config.systemPromptOverride || DEFAULT_SYSTEM_PROMPT,
        createdAt: new Date().toISOString(),
    };
}
function buildProviderMessages(config, session) {
    return [makeSystemMessage(config), ...session.messages];
}
export class AgentRuntime {
    config;
    provider;
    store;
    tools;
    constructor(config, provider, store, tools) {
        this.config = config;
        this.provider = provider;
        this.store = store;
        this.tools = tools;
    }
    async createSession(cwd) {
        return this.store.createSession(cwd, this.config.defaultModel);
    }
    async streamUserTurn(sessionId, userInput, callbacks = {}) {
        let session = await this.store.appendMessage(sessionId, {
            role: "user",
            content: userInput,
        });
        const providerTools = this.tools.map(tool => ({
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
    async executeTool(workspaceRoot, toolName, argsJson) {
        const tool = this.tools.find(item => item.name === toolName);
        if (!tool) {
            return {
                ok: false,
                output: `Unknown tool: ${toolName}`,
            };
        }
        let parsedArgs = {};
        try {
            parsedArgs = argsJson ? JSON.parse(argsJson) : {};
        }
        catch (error) {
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
            return await tool.execute(args);
        }
        catch (error) {
            return {
                ok: false,
                output: error instanceof Error ? error.message : String(error),
            };
        }
    }
}
