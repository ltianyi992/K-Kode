export interface StatusLineState {
  projectName: string;
  model: string;
  sessionId: string;
  cwd: string;
  messageCount: number;
  phase?: string;
}

function compactPath(path: string, maxLength = 48): string {
  if (path.length <= maxLength) {
    return path;
  }

  const keep = maxLength - 3;
  return `...${path.slice(path.length - keep)}`;
}

function compactPhase(phase: string | undefined): string {
  if (!phase) {
    return "idle";
  }

  const normalized = phase.replace(/\s+/g, " ").trim();
  if (normalized.length <= 28) {
    return normalized;
  }

  return `${normalized.slice(0, 25)}...`;
}

export function renderStatusLine(state: StatusLineState): string {
  const sessionShort = state.sessionId.slice(0, 8);
  const location = compactPath(state.cwd);
  const phase = compactPhase(state.phase);
  return `status  ${state.projectName} | ${state.model} | msgs ${state.messageCount} | session ${sessionShort} | ${location} | ${phase}`;
}
