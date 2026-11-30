import { createContext, useContext } from 'react';

export interface LogRequest {
  itemId?: string;
  subItemId?: string;
}

interface LogServiceContextValue {
  openLog: (request?: LogRequest) => void;
}

export const LogServiceContext = createContext<LogServiceContextValue | null>(null);

export function useLogService() {
  const ctx = useContext(LogServiceContext);
  if (!ctx) throw new Error('useLogService must be used within Layout');
  return ctx;
}
