import { createContext } from 'react';

export interface CompareContextValue {
  ids: string[];
  addId: (id: string) => void;
  removeId: (id: string) => void;
  setSlot: (index: 0 | 1, id: string) => void;
  clear: () => void;
}

export const CompareContext = createContext<CompareContextValue | null>(null);