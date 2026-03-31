function compactPath(path, maxLength = 48) {
    if (path.length <= maxLength) {
        return path;
    }
    const keep = maxLength - 3;
    return `...${path.slice(path.length - keep)}`;
}
function compactPhase(phase) {
    if (!phase) {
        return "idle";
    }
    const normalized = phase.replace(/\s+/g, " ").trim();
    if (normalized.length <= 28) {
        return normalized;
    }
    return `${normalized.slice(0, 25)}...`;
}
export function renderStatusLine(state) {
    const sessionShort = state.sessionId.slice(0, 8);
    const location = compactPath(state.cwd);
    const phase = compactPhase(state.phase);
    return `status  ${state.projectName} | ${state.model} | msgs ${state.messageCount} | session ${sessionShort} | ${location} | ${phase}`;
}
