import { seed,            } from './domain.js';

export const storageKey = 'truly-treats-demo.v1';
                             
                
                           
                
 
export function localRepository(storage         )             {
  return {
    read() {
      const raw = storage.getItem(storageKey);
      if (!raw) return seed();
      const state = JSON.parse(raw)         ;
      if (state.version !== 1 || !Array.isArray(state.orders) || !Array.isArray(state.positions)) throw new Error('Local data is invalid. Reset the demo.');
      return state;
    },
    save(state) { storage.setItem(storageKey, JSON.stringify(state)); },
    reset() { storage.removeItem(storageKey); }
  };
}
export function mutate   (repository            , update                     )    {
  const next = structuredClone(repository.read());
  const result = update(next);
  repository.save(next);
  return result;
}
