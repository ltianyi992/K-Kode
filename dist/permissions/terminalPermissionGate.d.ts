export interface WriteApprovalRequest {
    path: string;
    title?: string;
    description?: string;
    summary?: string;
    preview?: string;
    rememberKey?: string;
    rememberLabel?: string;
}
export interface ShellApprovalRequest {
    command: string;
    title?: string;
    description?: string;
    summary?: string;
    riskLevel?: "low" | "medium" | "high";
    reasons?: string[];
    preview?: string;
    rememberKey?: string;
    rememberLabel?: string;
}
export declare class TerminalPermissionGate {
    private readonly autoApprove;
    private readonly rememberedApprovals;
    constructor(autoApprove?: boolean);
    confirmShell(request: ShellApprovalRequest): Promise<boolean>;
    confirmWrite(request: WriteApprovalRequest): Promise<boolean>;
}
