import { ToolResult } from "../core/types.js";
export interface ToolSchema {
    [key: string]: unknown;
    type: "object";
    properties: Record<string, unknown>;
    required?: string[];
    additionalProperties?: boolean;
}
export interface ToolDefinition<TArgs = unknown> {
    name: string;
    description: string;
    inputSchema: ToolSchema;
    execute(args: TArgs): Promise<ToolResult>;
}
