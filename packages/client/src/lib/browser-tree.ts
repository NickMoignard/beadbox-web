import { createContext, useContext } from "react"

// The desktop tree owns a global keyboard cursor. In a browser each title
// needs its own tab stop, and the read-only tree should not start a drag.
export const BrowserTree = createContext(false)
export const useBrowserTree = () => useContext(BrowserTree)
