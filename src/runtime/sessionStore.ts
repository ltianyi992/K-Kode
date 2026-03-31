import { mkdir, readFile, readdir, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { randomUUID } from "node:crypto";
import { ConversationMessage, SessionTranscript } from "../core/types.js";

function nowIso(): string {
  return new Date().toISOString();
}

function makeMessage(message: Pick<ConversationMessage, "role" | "content" | "name" | "toolCallId" | "toolCalls" | "reasoningContent">): ConversationMessage {
  return {
    id: randomUUID(),
    role: message.role,
    content: message.content,
    createdAt: nowIso(),
    ...(message.name ? { name: message.name } : {}),
    ...(message.toolCallId ? { toolCallId: message.toolCallId } : {}),
    ...(message.toolCalls ? { toolCalls: message.toolCalls } : {}),
    ...(message.reasoningContent ? { reasoningContent: message.reasoningContent } : {}),
  };
}

export class FileSessionStore {
  private readonly sessionsDir: string;

  public constructor(baseDir: string, sessionDirName: string) {
    this.sessionsDir = resolve(baseDir, sessionDirName);
  }

  public async ensureReady(): Promise<void> {
    await mkdir(this.sessionsDir, { recursive: true });
  }

  public async createSession(cwd: string, model: string): Promise<SessionTranscript> {
    await this.ensureReady();

    const timestamp = nowIso();
    const session: SessionTranscript = {
      id: randomUUID(),
      cwd,
      model,
      createdAt: timestamp,
      updatedAt: timestamp,
      messages: [],
    };

    await this.save(session);
    return session;
  }

  public async load(sessionId: string): Promise<SessionTranscript> {
    const path = this.getPath(sessionId);
    const raw = await readFile(path, "utf8");
    return JSON.parse(raw) as SessionTranscript;
  }

  public async save(session: SessionTranscript): Promise<void> {
    await this.ensureReady();
    session.updatedAt = nowIso();
    await writeFile(this.getPath(session.id), `${JSON.stringify(session, null, 2)}\n`, "utf8");
  }

  public async appendMessage(
    sessionId: string,
    message: Pick<ConversationMessage, "role" | "content" | "name" | "toolCallId" | "toolCalls" | "reasoningContent">,
  ): Promise<SessionTranscript> {
    const session = await this.load(sessionId);
    session.messages.push(makeMessage(message));
    await this.save(session);
    return session;
  }

  public async listRecent(): Promise<SessionTranscript[]> {
    await this.ensureReady();
    const entries = await readdir(this.sessionsDir, { withFileTypes: true });
    const sessions: SessionTranscript[] = [];

    for (const entry of entries) {
      if (!entry.isFile() || !entry.name.endsWith(".json")) {
        continue;
      }
      const raw = await readFile(join(this.sessionsDir, entry.name), "utf8");
      sessions.push(JSON.parse(raw) as SessionTranscript);
    }

    return sessions.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }

  public async loadMostRecent(): Promise<SessionTranscript | null> {
    const sessions = await this.listRecent();
    return sessions[0] ?? null;
  }

  public async listRecentForCwd(cwd: string): Promise<SessionTranscript[]> {
    const sessions = await this.listRecent();
    const resolvedCwd = resolve(cwd);
    return sessions.filter(session => resolve(session.cwd) === resolvedCwd);
  }

  public async loadMostRecentForCwd(cwd: string): Promise<SessionTranscript | null> {
    const sessions = await this.listRecentForCwd(cwd);
    return sessions[0] ?? null;
  }

  private getPath(sessionId: string): string {
    return join(this.sessionsDir, `${sessionId}.json`);
  }
}
