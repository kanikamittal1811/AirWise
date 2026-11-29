import { create } from 'zustand';

interface UIState {
  sidebarCollapsed: boolean;
  toggleSidebar: () => void;
  selectedLocationId: string | null;
  setSelectedLocationId: (id: string | null) => void;
  isEditingDashboard: boolean;
  setIsEditingDashboard: (editing: boolean) => void;
}

export const useUIStore = create<UIState>((set) => ({
  sidebarCollapsed: false,
  toggleSidebar: () => set((s) => ({ sidebarCollapsed: !s.sidebarCollapsed })),
  selectedLocationId: null,
  setSelectedLocationId: (id) => set({ selectedLocationId: id }),
  isEditingDashboard: false,
  setIsEditingDashboard: (editing) => set({ isEditingDashboard: editing }),
}));
