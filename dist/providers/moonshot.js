function toMoonshotMessage(message) {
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
            const exhaustive = message.role;
            throw new Error(`Unsupported conversation role: ${exhaustive}`);
        }
    }
}
function mapMessages(messages) {
    return messages.map(toMoonshotMessage);
}
function mapTools(tools) {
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
function mapToolCalls(toolCalls) {
    if (!toolCalls || toolCalls.length === 0) {
        return [];
    }
    return toolCalls.map(toolCall => ({
        id: toolCall.id,
        name: toolCall.function.name,
        arguments: toolCall.function.arguments,
    }));
}
export class MoonshotProvider {
    name = "moonshot";
    apiKey;
    baseUrl;
    constructor(config) {
        this.apiKey = config.apiKey;
        this.baseUrl = config.apiBaseUrl.replace(/\/+$/, "");
    }
    async completeTurn(request) {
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
        const payload = (await response.json());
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
