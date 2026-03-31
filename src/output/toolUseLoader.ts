export type ToolUseState = "pending" | "success" | "error";

export function renderToolUseLoader(state: ToolUseState): string {
  switch (state) {
    case "pending":
      return "[..]";
    case "success":
      return "[ok]";
    case "error":
      return "[!!]";
    default: {
      const exhaustive: never = state;
      return exhaustive;
    }
  }
}
