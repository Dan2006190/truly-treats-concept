import { seed, type State } from './domain.ts';

export const storageKey = 'truly-treats-demo.v1';
export interface Repository {
  read(): State;
  save(state: State): void;
  reset(): void;
}
export function localRepository(storage: Storage): Repository {
  return {
    read() {
      const raw = storage.getItem(storageKey);
      if (!raw) return seed();
      const state = JSON.parse(raw) as State;
      if (state.version !== 1 || !Array.isArray(state.orders) || !Array.isArray(state.positions)) throw new Error('Local data is invalid. Reset the demo.');
      return state;
    },
    save(state) { storage.setItem(storageKey, JSON.stringify(state)); },
    reset() { storage.removeItem(storageKey); }
  };
}
export function mutate<T>(repository: Repository, update: (state: State) => T): T {
  const next = structuredClone(repository.read());
  const result = update(next);
  repository.save(next);
  return result;
}
