export interface ToolCallPresentation {
    heading: string;
    detail?: string;
    description?: string;
    preview?: string;
    activity?: string;
}
export interface ToolResultPresentation {
    heading: string;
    detail?: string;
    summary?: string;
    preview?: string;
    hiddenLineCount?: number;
}
export declare function presentToolCall(toolName: string, argsJson: string): ToolCallPresentation;
export declare function presentToolResult(toolName: string, output: string, ok: boolean): ToolResultPresentation;
