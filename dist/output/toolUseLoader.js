export function renderToolUseLoader(state) {
    switch (state) {
        case "pending":
            return "[..]";
        case "success":
            return "[ok]";
        case "error":
            return "[!!]";
        default: {
            const exhaustive = state;
            return exhaustive;
        }
    }
}
