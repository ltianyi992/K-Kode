import { ToolDefinition } from "./types.js";
import { TerminalPermissionGate } from "../permissions/terminalPermissionGate.js";
interface WorkspaceScoped {
    workspaceRoot: string;
}
export interface ReadFileArgs extends WorkspaceScoped {
    path: string;
}
export interface EditFileArgs extends WorkspaceScoped {
    path: string;
    content: string;
}
export interface ReplaceInFileArgs extends WorkspaceScoped {
    path: string;
    oldText: string;
    newText: string;
    expectedOccurrences?: number;
}
export interface RunShellArgs extends WorkspaceScoped {
    command: string;
    shell: string;
}
export interface SearchWorkspaceArgs extends WorkspaceScoped {
    pattern: string;
}
export interface ListDirectoryArgs extends WorkspaceScoped {
    path?: string;
}
export declare function createBuiltinTools(permissionGate: TerminalPermissionGate): {
    listDirectory: ToolDefinition<ListDirectoryArgs>;
    readFile: ToolDefinition<ReadFileArgs>;
    editFile: ToolDefinition<EditFileArgs>;
    replaceInFile: ToolDefinition<ReplaceInFileArgs>;
    runShell: ToolDefinition<RunShellArgs>;
    searchWorkspace: ToolDefinition<SearchWorkspaceArgs>;
};
export {};
