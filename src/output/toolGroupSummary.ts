type ToolName =
  | "list_directory"
  | "read_file"
  | "search_workspace"
  | "edit_file"
  | "replace_in_file"
  | "run_shell";

export interface ToolActivitySummary {
  totalCalls: number;
  parts: string[];
}

function pluralize(count: number, singular: string, plural: string): string {
  return `${count} ${count === 1 ? singular : plural}`;
}

export function summarizeToolActivity(counts: Record<string, number>): ToolActivitySummary | null {
  const listCount = counts.list_directory ?? 0;
  const readCount = counts.read_file ?? 0;
  const searchCount = counts.search_workspace ?? 0;
  const editCount = (counts.edit_file ?? 0) + (counts.replace_in_file ?? 0);
  const shellCount = counts.run_shell ?? 0;
  const totalCalls = listCount + readCount + searchCount + editCount + shellCount;

  if (totalCalls === 0) {
    return null;
  }

  const parts: string[] = [];
  if (searchCount > 0) {
    parts.push(`searched ${pluralize(searchCount, "pattern", "patterns")}`);
  }
  if (readCount > 0) {
    parts.push(`read ${pluralize(readCount, "file", "files")}`);
  }
  if (listCount > 0) {
    parts.push(`listed ${pluralize(listCount, "directory", "directories")}`);
  }
  if (editCount > 0) {
    parts.push(`edited ${pluralize(editCount, "file", "files")}`);
  }
  if (shellCount > 0) {
    parts.push(`ran ${pluralize(shellCount, "shell command", "shell commands")}`);
  }

  return {
    totalCalls,
    parts,
  };
}
