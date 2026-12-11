import { create } from 'zustand';
import { persist } from 'zustand/middleware';

function getCurrentMonth() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
}

function normalizeLanguage(value) {
  return value === 'ar' || value === 'en' ? value : null;
}

function applyUpdater(currentValue, value) {
  return typeof value === 'function' ? value(currentValue) : value;
}

export const useAppStore = create(
  persist(
    (set) => ({
      month: getCurrentMonth(),
      lang: normalizeLanguage(localStorage.getItem('redrec-lang')) || 'ar',
      theme: 'dark',
      accent: 'red',
      accentPickerOpen: false,
      searchQuery: '',
      toast: '',
      authUnavailable: false,
      clientModal: { open: false, data: null },
      paymentModal: { open: false, client: null },
      historyModal: { open: false, client: null },
      employeeModal: { open: false, data: null },
      salaryModal: { open: false, employee: null },
      taskModal: { open: false, data: null },
      longTaskModal: { open: false, data: null },
      redRecMonthlyTaskModal: { open: false, data: null },

      setMonth: (value) =>
        set((state) => ({ month: applyUpdater(state.month, value) })),
      setLang: (value) =>
        set((state) => ({ lang: applyUpdater(state.lang, value) })),
      setTheme: (value) =>
        set((state) => ({ theme: applyUpdater(state.theme, value) })),
      setAccent: (value) =>
        set((state) => ({ accent: applyUpdater(state.accent, value) })),
      setAccentPickerOpen: (value) =>
        set((state) => ({
          accentPickerOpen: applyUpdater(state.accentPickerOpen, value)
        })),
      setSearchQuery: (value) =>
        set((state) => ({
          searchQuery: applyUpdater(state.searchQuery, value)
        })),
      setToast: (value) =>
        set((state) => ({ toast: applyUpdater(state.toast, value) })),
      setAuthUnavailable: (value) =>
        set((state) => ({
          authUnavailable: applyUpdater(state.authUnavailable, value)
        })),
      setClientModal: (value) => set({ clientModal: value }),
      setPaymentModal: (value) => set({ paymentModal: value }),
      setHistoryModal: (value) => set({ historyModal: value }),
      setEmployeeModal: (value) => set({ employeeModal: value }),
      setSalaryModal: (value) => set({ salaryModal: value }),
      setTaskModal: (value) => set({ taskModal: value }),
      setLongTaskModal: (value) => set({ longTaskModal: value }),
      setRedRecMonthlyTaskModal: (value) =>
        set({ redRecMonthlyTaskModal: value })
    }),
    {
      name: 'redrec-ui-state',
      partialize: (state) => ({
        month: state.month,
        lang: state.lang,
        theme: state.theme,
        accent: state.accent,
        searchQuery: state.searchQuery
      })
    }
  )
);
