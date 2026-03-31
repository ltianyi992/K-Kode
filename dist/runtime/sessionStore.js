import { mkdir, readFile, readdir, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { randomUUID } from "node:crypto";
function nowIso() {
    return new Date().toISOString();
}
function makeMessage(message) {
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
    sessionsDir;
    constructor(baseDir, sessionDirName) {
        this.sessionsDir = resolve(baseDir, sessionDirName);
    }
    async ensureReady() {
        await mkdir(this.sessionsDir, { recursive: true });
    }
    async createSession(cwd, model) {
        await this.ensureReady();
        const timestamp = nowIso();
        const session = {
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
    async load(sessionId) {
        const path = this.getPath(sessionId);
        const raw = await readFile(path, "utf8");
        return JSON.parse(raw);
    }
    async save(session) {
        await this.ensureReady();
        session.updatedAt = nowIso();
        await writeFile(this.getPath(session.id), `${JSON.stringify(session, null, 2)}\n`, "utf8");
    }
    async appendMessage(sessionId, message) {
        const session = await this.load(sessionId);
        session.messages.push(makeMessage(message));
        await this.save(session);
        return session;
    }
    async listRecent() {
        await this.ensureReady();
        const entries = await readdir(this.sessionsDir, { withFileTypes: true });
        const sessions = [];
        for (const entry of entries) {
            if (!entry.isFile() || !entry.name.endsWith(".json")) {
                continue;
            }
            const raw = await readFile(join(this.sessionsDir, entry.name), "utf8");
            sessions.push(JSON.parse(raw));
        }
        return sessions.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
    }
    async loadMostRecent() {
        const sessions = await this.listRecent();
        return sessions[0] ?? null;
    }
    async listRecentForCwd(cwd) {
        const sessions = await this.listRecent();
        const resolvedCwd = resolve(cwd);
        return sessions.filter(session => resolve(session.cwd) === resolvedCwd);
    }
    async loadMostRecentForCwd(cwd) {
        const sessions = await this.listRecentForCwd(cwd);
        return sessions[0] ?? null;
    }
    getPath(sessionId) {
        return join(this.sessionsDir, `${sessionId}.json`);
    }
}
