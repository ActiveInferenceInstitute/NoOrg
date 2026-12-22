import { mkdir, mkdtemp, rm, utimes, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { MemoryStateStore } from '../../src/state/state-store';
import { FileStateStore } from '../../src/state/state-store';

describe('MemoryStateStore', () => {
  it('returns defensive copies', async () => {
    const state = new MemoryStateStore();
    await state.set('value', { nested: { count: 1 } });
    const snapshot = state.get<{ nested: { count: number } }>('value');
    expect(snapshot).toEqual({ nested: { count: 1 } });
    snapshot!.nested.count = 99;
    expect(state.get<{ nested: { count: number } }>('value')!.nested.count).toBe(1);
  });

  it('updates values through a single typed operation', async () => {
    const state = new MemoryStateStore();
    await state.set('count', 1);
    await expect(state.update<number>('count', current => (current ?? 0) + 1)).resolves.toBe(2);
    expect(state.get<number>('count')).toBe(2);
  });

  it('serializes concurrent updates without losing increments', async () => {
    const state = new MemoryStateStore();
    await state.set('count', 0);
    await Promise.all(
      Array.from({ length: 100 }, () =>
        state.update<number>('count', current => (current ?? 0) + 1)
      )
    );

    expect(state.get<number>('count')).toBe(100);
    expect(state.revision()).toBe(101);
  });

  it('persists a versioned state envelope atomically', async () => {
    const directory = await mkdtemp(join(tmpdir(), 'noorg-state-'));
    const filePath = join(directory, 'state.json');
    const first = new FileStateStore(filePath);
    await first.load();
    await first.set('count', 7);
    await first.close();
    const second = new FileStateStore(filePath);
    await second.load();
    expect(second.get<number>('count')).toBe(7);
    await second.close();
    await rm(directory, { recursive: true, force: true });
  });

  it('migrates the previous envelope and protects the single-writer boundary', async () => {
    const directory = await mkdtemp(join(tmpdir(), 'noorg-lock-'));
    const filePath = join(directory, 'state.json');
    await writeFile(filePath, JSON.stringify({ schemaVersion: 1, state: { count: 3 } }));
    const first = new FileStateStore(filePath);
    await first.load();
    expect(first.revision()).toBe(0);
    const second = new FileStateStore(filePath);
    await expect(second.load()).rejects.toThrow('already in use');
    await first.close();
    await second.load();
    expect(second.get<number>('count')).toBe(3);
    await second.close();
    await rm(directory, { recursive: true, force: true });
  });

  it('rejects corrupt state instead of silently resetting it', async () => {
    const directory = await mkdtemp(join(tmpdir(), 'noorg-corrupt-'));
    const filePath = join(directory, 'state.json');
    await writeFile(filePath, '{not-json');
    const state = new FileStateStore(filePath);
    await expect(state.load()).rejects.toThrow('Unable to load state');
    await rm(directory, { recursive: true, force: true });
  });

  it('reclaims an old lock with a dead owner', async () => {
    const directory = await mkdtemp(join(tmpdir(), 'noorg-stale-lock-'));
    const filePath = join(directory, 'state.json');
    const lockPath = `${filePath}.lock`;
    await mkdir(lockPath);
    await writeFile(
      join(lockPath, 'owner'),
      JSON.stringify({ pid: 99999999, createdAt: Date.now() - 60_000, token: 'stale' })
    );
    const state = new FileStateStore(filePath);
    await state.load();
    expect(state.isOpen()).toBe(true);
    await state.close();
    await rm(directory, { recursive: true, force: true });
  });

  it('reclaims an old lock whose pid was reused by this process', async () => {
    const directory = await mkdtemp(join(tmpdir(), 'noorg-reused-pid-'));
    const filePath = join(directory, 'state.json');
    const lockPath = `${filePath}.lock`;
    await mkdir(lockPath);
    await writeFile(
      join(lockPath, 'owner'),
      JSON.stringify({ pid: process.pid, createdAt: Date.now() - 60_000, token: 'foreign' })
    );
    const state = new FileStateStore(filePath);
    await state.load();
    expect(state.isOpen()).toBe(true);
    await state.close();
    await rm(directory, { recursive: true, force: true });
  });

  it('rejects a fresh lock even when its pid matches this process', async () => {
    const directory = await mkdtemp(join(tmpdir(), 'noorg-fresh-pid-'));
    const filePath = join(directory, 'state.json');
    const lockPath = `${filePath}.lock`;
    await mkdir(lockPath);
    await writeFile(
      join(lockPath, 'owner'),
      JSON.stringify({ pid: process.pid, createdAt: Date.now(), token: 'foreign' })
    );
    const state = new FileStateStore(filePath);
    await expect(state.load()).rejects.toMatchObject({ code: 'STATE_LOCKED' });
    await rm(directory, { recursive: true, force: true });
  });

  it('rejects a structurally invalid current envelope and enforces closed memory state', async () => {
    const directory = await mkdtemp(join(tmpdir(), 'noorg-invalid-envelope-'));
    const filePath = join(directory, 'state.json');
    await writeFile(filePath, JSON.stringify({ schemaVersion: 2, revision: -1, state: {} }));
    const state = new FileStateStore(filePath);
    await expect(state.load()).rejects.toThrow('invalid schema');
    await state.close();

    const memory = new MemoryStateStore();
    await memory.close();
    await expect(memory.load()).rejects.toThrow('closed');
    await expect(memory.set('value', 1)).rejects.toThrow('closed');
    await rm(directory, { recursive: true, force: true });
  });

  it('reclaims a lock whose owner marker is a non-JSON numeric pid', async () => {
    const directory = await mkdtemp(join(tmpdir(), 'noorg-numeric-lock-'));
    const filePath = join(directory, 'state.json');
    const lockPath = `${filePath}.lock`;
    await mkdir(lockPath);
    await writeFile(join(lockPath, 'owner'), '99999999');
    const old = new Date(Date.now() - 120_000);
    await utimes(lockPath, old, old);
    const state = new FileStateStore(filePath);
    await state.load();
    expect(state.isOpen()).toBe(true);
    await state.close();
    await rm(directory, { recursive: true, force: true });
  });

  it('updates file-backed values through the typed operation', async () => {
    const directory = await mkdtemp(join(tmpdir(), 'noorg-file-update-'));
    const filePath = join(directory, 'state.json');
    const state = new FileStateStore(filePath);
    await state.load();
    await state.set('count', 1);
    await expect(state.update<number>('count', current => (current ?? 0) + 3)).resolves.toBe(4);
    expect(state.get<number>('count')).toBe(4);
    await state.close();

    const reopened = new FileStateStore(filePath);
    await reopened.load();
    expect(reopened.get<number>('count')).toBe(4);
    await reopened.close();
    await rm(directory, { recursive: true, force: true });
  });
});
