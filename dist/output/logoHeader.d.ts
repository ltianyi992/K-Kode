export interface LogoHeaderState {
    cwd: string;
    model: string;
    productVersion: string;
    projectName: string;
}
export declare function renderLogoHeader(state: LogoHeaderState): string;
