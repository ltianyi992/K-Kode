import { RuntimeConfig, SessionTranscript, StreamCallbacks } from "../core/types.js";
import { LlmProvider } from "../providers/provider.js";
import { FileSessionStore } from "./sessionStore.js";
import { ToolDefinition } from "../tools/types.js";
import { EditFileArgs, ListDirectoryArgs, ReadFileArgs, ReplaceInFileArgs, RunShellArgs, SearchWorkspaceArgs } from "../tools/builtin.js";
type BuiltinTool = ToolDefinition<ListDirectoryArgs> | ToolDefinition<ReadFileArgs> | ToolDefinition<SearchWorkspaceArgs> | ToolDefinition<EditFileArgs> | ToolDefinition<ReplaceInFileArgs> | ToolDefinition<RunShellArgs>;
export declare class AgentRuntime {
    private readonly config;
    private readonly provider;
    private readonly store;
    private readonly tools;
    constructor(config: RuntimeConfig, provider: LlmProvider, store: FileSessionStore, tools: BuiltinTool[]);
    createSession(cwd: string): Promise<SessionTranscript>;
    streamUserTurn(sessionId: string, userInput: string, callbacks?: StreamCallbacks): Promise<SessionTranscript>;
    private executeTool;
}
export {};
