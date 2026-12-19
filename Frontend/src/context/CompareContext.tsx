import {
  useCallback,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import {
  CompareContext,
  type CompareContextValue,
} from './compareContextObject';

export function CompareProvider({ children }: { children: ReactNode }) {
  const [ids, setIds] = useState<string[]>([]);

  const addId = useCallback((id: string) => {
    setIds((prev) => {
      if (prev.includes(id)) return prev;
      if (prev.length < 2) return [...prev, id];
      return [prev[1], id];
    });
  }, []);

  const removeId = useCallback((id: string) => {
    setIds((prev) => prev.filter((item) => item !== id));
  }, []);

  const setSlot = useCallback((index: 0 | 1, id: string) => {
    setIds((prev) => {
      const next = [...prev];
      if (!id) {
        next.splice(index, 1);
        return next;
      }
      if (index === 0) {
        const second = next[1] === id ? undefined : next[1];
        return second ? [id, second] : [id];
      }
      const first = next[0] === id ? undefined : next[0];
      return first ? [first, id] : [id];
    });
  }, []);

  const clear = useCallback(() => {
    setIds([]);
  }, []);

  const value = useMemo<CompareContextValue>(
    () => ({ ids, addId, removeId, setSlot, clear }),
    [ids, addId, removeId, setSlot, clear]
  );

  return (
    <CompareContext.Provider value={value}>{children}</CompareContext.Provider>
  );
}