export type ConversationRole = "system" | "user" | "assistant" | "tool";
export interface ConversationToolCall {
    id: string;
    name: string;
    arguments: string;
}
export interface ConversationMessage {
    id: string;
    role: ConversationRole;
    content: string;
    createdAt: string;
    name?: string;
    toolCallId?: string;
    toolCalls?: ConversationToolCall[];
    reasoningContent?: string;
}
export interface SessionTranscript {
    id: string;
    cwd: string;
    model: string;
    createdAt: string;
    updatedAt: string;
    messages: ConversationMessage[];
}
export interface RuntimeConfig {
    appName: string;
    provider: "moonshot" | "mock";
    apiKey: string;
    apiBaseUrl: string;
    defaultModel: string;
    sessionDirName: string;
    shell: string;
    autoApprove: boolean;
    systemPromptOverride?: string;
}
export interface StreamCallbacks {
    onTextChunk?: (chunk: string) => void;
    onStatus?: (status: string) => void;
    onToolCall?: (toolName: string, argsJson: string) => void;
    onToolResult?: (toolName: string, output: string, ok: boolean) => void;
}
export interface ToolResult {
    ok: boolean;
    output: string;
}
