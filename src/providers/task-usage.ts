import type { UsageMetadata } from '../domain/types';

const zeroUsage: UsageMetadata = {
  promptTokens: 0,
  completionTokens: 0,
  totalTokens: 0,
  costUsd: 0,
};

/** Keep per-task receipts separate even when provider calls overlap. */
export class TaskUsage {
  private readonly totals = new Map<string, UsageMetadata>();

  public get(taskId: string): UsageMetadata {
    return { ...(this.totals.get(taskId) ?? zeroUsage) };
  }

  public add(taskId: string, usage: UsageMetadata): void {
    const previous = this.totals.get(taskId) ?? zeroUsage;
    this.totals.set(taskId, {
      promptTokens: previous.promptTokens + usage.promptTokens,
      completionTokens: previous.completionTokens + usage.completionTokens,
      totalTokens: previous.totalTokens + usage.totalTokens,
      costUsd: previous.costUsd + usage.costUsd,
    });
  }
}
