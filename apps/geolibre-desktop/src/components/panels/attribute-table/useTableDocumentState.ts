import { useCallback, useRef, useState, type Dispatch, type SetStateAction } from "react";

/** Small bounded view-state cache. One grid is rendered regardless of the
 * number of open table documents; expensive row/source data is never copied. */
export function useTableDocumentState<T>(key: string, initial: T): [T, Dispatch<SetStateAction<T>>] {
  const initialRef = useRef(initial);
  const [documents, setDocuments] = useState<Record<string,T>>({});
  const current = Object.hasOwn(documents,key) ? documents[key] : initialRef.current;
  const setCurrent = useCallback<Dispatch<SetStateAction<T>>>((action) => {
    setDocuments(previous => {
      const value = Object.hasOwn(previous,key) ? previous[key] : initialRef.current;
      const next = typeof action === "function" ? (action as (value:T)=>T)(value) : action;
      if (Object.is(value,next)) return previous;
      const entries = Object.entries(previous).filter(([id]) => id !== key).slice(-31);
      return Object.fromEntries([...entries,[key,next]]);
    });
  },[key]);
  return [current,setCurrent];
}
