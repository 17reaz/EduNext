import { create } from "zustand";

interface AppState {
  /** Whether the responsive application navigation is open. */
  sidebarOpen: boolean;
  /** Whether the global command/search palette is open. */
  commandPaletteOpen: boolean;
  /** Current module selected in the application shell. */
  activeModule: string | null;
  setSidebarOpen: (open: boolean) => void;
  toggleSidebar: () => void;
  setCommandPaletteOpen: (open: boolean) => void;
  setActiveModule: (module: string | null) => void;
  resetTransientUi: () => void;
}

/**
 * Zustand is reserved for client-only, transient UI state.
 * Do not put API responses, auth sessions, or other server state here.
 */
export const useAppStore = create<AppState>((set) => ({
  sidebarOpen: false,
  commandPaletteOpen: false,
  activeModule: null,
  setSidebarOpen: (sidebarOpen) => set({ sidebarOpen }),
  toggleSidebar: () => set((state) => ({ sidebarOpen: !state.sidebarOpen })),
  setCommandPaletteOpen: (commandPaletteOpen) => set({ commandPaletteOpen }),
  setActiveModule: (activeModule) => set({ activeModule }),
  resetTransientUi: () =>
    set({ sidebarOpen: false, commandPaletteOpen: false }),
}));
