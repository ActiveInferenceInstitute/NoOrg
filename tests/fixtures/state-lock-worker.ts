import { on, once } from 'node:events';
import { z } from 'zod';
import { AnalysisAgent } from '../../src/agents/builtin-analysis';
import { SystemClock } from '../../src/domain/clock';
import { NoOrgError } from '../../src/domain/errors';
import type { AgentResult, TaskRecord } from '../../src/domain/types';
import { MemoryLogger } from '../../src/logging/logger';
import { DeterministicProvider } from '../../src/providers/provider';
import {
  FileStateStore,
  nodeStateStoreIO,
  type FileStateStoreIO,
} from '../../src/state/state-store';
import { TaskRepository } from '../../src/tasks/task-repository';

async function localAnalysis(
  store: FileStateStore,
  clock: SystemClock,
  claim: TaskRecord
): Promise<AgentResult> {
  const agent = new AnalysisAgent();
  const provider = new DeterministicProvider();
  try {
    await agent.initialize({
      state: store,
      clock,
      provider,
      logger: new MemoryLogger(),
      configuration: {},
    });
    return await agent.execute(claim, new AbortController().signal);
  } finally {
    await agent.shutdown();
    await provider.close();
  }
}

async function main(): Promise<void> {
  const file = z.string().min(1).parse(process.argv[2]);
  const mode = z
    .enum(['pause-stale-read', 'writer', 'task-before-commit', 'task-after-commit', 'task-resume'])
    .parse(process.argv[3]);
  const send = process.send?.bind(process);
  if (send === undefined) throw new Error('Lock worker requires its parent IPC channel');
  const pause = async (type: 'observed' | 'task-boundary'): Promise<void> => {
    const resumed = once(process, 'message', { signal: AbortSignal.timeout(5000) });
    send({ type });
    const [message] = await resumed;
    z.object({ type: z.literal('resume') }).parse(message);
  };
  let observed = false;
  let committing = false;
  // Preserve native readFile overloads: the barrier forwards arguments/results unchanged.
  const readOwnedFile = (async (...args: Parameters<typeof nodeStateStoreIO.readFile>) => {
    const contents = await nodeStateStoreIO.readFile(...args);
    if (mode === 'pause-stale-read' && !observed && String(args[0]) === `${file}.lock/owner`) {
      observed = true;
      await pause('observed');
    }
    return contents;
  }) as typeof nodeStateStoreIO.readFile;
  const io: FileStateStoreIO = {
    ...nodeStateStoreIO,
    readFile: readOwnedFile,
    rename: async (from, to) => {
      if (committing && mode === 'task-before-commit') await pause('task-boundary');
      await nodeStateStoreIO.rename(from, to);
    },
    rmdir: async (path, options) => {
      // Guard release follows result rename and parent-directory fsync, before acknowledgement.
      if (committing && mode === 'task-after-commit' && String(path) === `${file}.lock.guard`)
        await pause('task-boundary');
      await nodeStateStoreIO.rmdir(path, options);
    },
  };
  const store = new FileStateStore(file, io);
  try {
    try {
      await store.load();
    } catch (error) {
      if (!(error instanceof NoOrgError)) throw error;
      send({ type: 'rejected', code: error.code });
      return;
    }
    if (mode === 'pause-stale-read') {
      send({ type: 'unexpected-acquisition' });
      return;
    }
    if (mode === 'writer') {
      await store.set('writer', 'A');
      const messages = on(process, 'message', { signal: AbortSignal.timeout(10_000) });
      send({ type: 'owned', pid: process.pid, revision: store.revision() });
      for await (const [message] of messages) {
        const command = z.object({ type: z.enum(['flush', 'close']) }).parse(message);
        if (command.type === 'close') break;
        await store.flush();
        send({ type: 'flushed', revision: store.revision(), value: store.get('writer') });
      }
      return;
    }

    const clock = new SystemClock();
    const repository = new TaskRepository(store, clock);
    await repository.load();
    if (mode === 'task-resume') {
      const recovered = await repository.recoverInterruptedTasks();
      const [task] = repository.list();
      if (task?.status === 'queued') {
        const claim = await repository.start(task.id, 'analysis');
        await repository.complete(claim, await localAnalysis(store, clock, claim));
      } else if (task?.status !== 'completed') {
        throw new Error('Expected a recoverable or completed task');
      }
      const closed = once(process, 'message', { signal: AbortSignal.timeout(5000) });
      send({ type: 'task-settled', value: recovered });
      const [message] = await closed;
      z.object({ type: z.literal('close') }).parse(message);
      return;
    }

    const task = await repository.create({
      name: 'Interrupted result',
      description: 'Analyze text locally across a worker interruption',
      input: 'Durable local result.',
      agentId: 'analysis',
      maxAttempts: 2,
    });
    const claim = await repository.start(task.id, 'analysis');
    const result = await localAnalysis(store, clock, claim);
    committing = true;
    try {
      await repository.complete(claim, result);
    } finally {
      committing = false;
    }
  } finally {
    await store.close();
    if (process.connected && process.disconnect !== undefined) process.disconnect();
  }
}

void main().catch(error => {
  process.stderr.write(String(error) + '\n');
  process.exitCode = 1;
  if (process.connected && process.disconnect !== undefined) process.disconnect();
});
