export interface ToolActivitySummary {
    totalCalls: number;
    parts: string[];
}
export declare function summarizeToolActivity(counts: Record<string, number>): ToolActivitySummary | null;
