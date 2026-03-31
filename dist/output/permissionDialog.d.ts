export interface PermissionOption {
    label: string;
}
export interface PermissionDialogContent {
    sectionTitle: string;
    title: string;
    description?: string;
    bodyLines?: string[];
    preview?: string;
    question: string;
    options: PermissionOption[];
    footer?: string;
    selectedIndex?: number;
}
export declare function renderPermissionDialog(content: PermissionDialogContent): string;
export declare function countRenderedLines(text: string): number;
