import { createContext, useContext } from 'react';

/** Lets any screen open the global search without rendering a second search box. */
export const ToolSearchContext = createContext<{ open: () => void }>({ open: () => undefined });
export const useToolSearchOpener = () => useContext(ToolSearchContext).open;
