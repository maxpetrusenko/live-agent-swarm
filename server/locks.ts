import type { LockSnapshot } from "./types.js";

interface Waiter {
  agentId: string;
  resolve: () => void;
  enqueuedAt: number;
}

interface LockEntry {
  ownerAgentId: string;
  acquiredAt: number;
  waiters: Waiter[];
}

export class LockManager {
  private locks = new Map<string, LockEntry>();
  private onChange?: (snapshot: LockSnapshot[], event: {
    type: "lock_acquired" | "lock_waiting" | "lock_released";
    resource: string;
    agentId: string;
    waitMs?: number;
  }) => void;

  constructor(
    onChange?: (snapshot: LockSnapshot[], event: {
      type: "lock_acquired" | "lock_waiting" | "lock_released";
      resource: string;
      agentId: string;
      waitMs?: number;
    }) => void
  ) {
    this.onChange = onChange;
  }

  async acquire(resource: string, agentId: string): Promise<number> {
    const existing = this.locks.get(resource);
    if (!existing) {
      this.locks.set(resource, {
        ownerAgentId: agentId,
        acquiredAt: Date.now(),
        waiters: []
      });
      this.emit("lock_acquired", resource, agentId, 0);
      return 0;
    }

    if (existing.ownerAgentId === agentId) {
      return 0;
    }

    const startWait = Date.now();
    this.emit("lock_waiting", resource, agentId);

    await new Promise<void>((resolve) => {
      existing.waiters.push({ agentId, resolve, enqueuedAt: startWait });
    });

    const waited = Date.now() - startWait;
    this.emit("lock_acquired", resource, agentId, waited);
    return waited;
  }

  release(resource: string, agentId: string): void {
    const entry = this.locks.get(resource);
    if (!entry || entry.ownerAgentId !== agentId) return;

    const next = entry.waiters.shift();
    if (next) {
      entry.ownerAgentId = next.agentId;
      entry.acquiredAt = Date.now();
      this.emit("lock_released", resource, agentId);
      next.resolve();
    } else {
      this.locks.delete(resource);
      this.emit("lock_released", resource, agentId);
    }
  }

  releaseAllForAgent(agentId: string): void {
    for (const [resource, entry] of [...this.locks.entries()]) {
      if (entry.ownerAgentId === agentId) {
        this.release(resource, agentId);
      } else {
        entry.waiters = entry.waiters.filter((w) => w.agentId !== agentId);
      }
    }
  }

  ownerOf(resource: string): string | null {
    return this.locks.get(resource)?.ownerAgentId ?? null;
  }

  reset(): void {
    for (const entry of this.locks.values()) {
      for (const w of entry.waiters) {
        w.resolve();
      }
    }
    this.locks.clear();
  }

  snapshot(): LockSnapshot[] {
    return [...this.locks.entries()].map(([resource, entry]) => ({
      resource,
      ownerAgentId: entry.ownerAgentId,
      acquiredAt: entry.acquiredAt,
      waiters: entry.waiters.map((w) => w.agentId)
    }));
  }

  private emit(
    type: "lock_acquired" | "lock_waiting" | "lock_released",
    resource: string,
    agentId: string,
    waitMs?: number
  ) {
    this.onChange?.(this.snapshot(), { type, resource, agentId, waitMs });
  }
}
