export interface StatusLineState {
    projectName: string;
    model: string;
    sessionId: string;
    cwd: string;
    messageCount: number;
    phase?: string;
}
export declare function renderStatusLine(state: StatusLineState): string;
