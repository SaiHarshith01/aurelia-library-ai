import React, { createContext, useCallback, useContext, useMemo, useState } from 'react';
import type { ToastItem, UserRole } from '@/types';

interface DemoProfile {
  name: string;
  email: string;
  role: UserRole;
  department: string;
  academicId: string;
}

const ROLE_PROFILES: Record<UserRole, DemoProfile> = {
  student: {
    name: 'Ananya Rao',
    email: 'a.rao@aurelia-demo.edu',
    role: 'student',
    department: 'Computer Science',
    academicId: 'STU-2026-418',
  },
  faculty: {
    name: 'Prof. Henrik Sato',
    email: 'h.sato@aurelia-demo.edu',
    role: 'faculty',
    department: 'Computer Science',
    academicId: 'FAC-1042',
  },
  librarian: {
    name: 'Dr. Miriam Okafor',
    email: 'm.okafor@aurelia-demo.edu',
    role: 'librarian',
    department: 'Library Operations',
    academicId: 'LIB-301',
  },
  admin: {
    name: 'Marcus Chen',
    email: 'm.chen@aurelia-demo.edu',
    role: 'admin',
    department: 'Library Administration',
    academicId: 'ADM-004',
  },
};

interface AppContextValue {
  role: UserRole;
  user: DemoProfile;
  setRole: (role: UserRole) => void;
  toasts: ToastItem[];
  pushToast: (toast: Omit<ToastItem, 'id'>) => void;
  dismissToast: (id: string) => void;
}

const AppContext = createContext<AppContextValue | null>(null);

/**
 * In-memory role/session context.
 * Intentionally avoids storing auth tokens or credentials in localStorage.
 */
export function AppProvider({ children }: { children: React.ReactNode }) {
  const [role, setRoleState] = useState<UserRole>('student');
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const pushToast = useCallback(
    (toast: Omit<ToastItem, 'id'>) => {
      const id = `toast-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
      setToasts((prev) => [...prev, { ...toast, id }]);
      window.setTimeout(() => {
        dismissToast(id);
      }, 4200);
    },
    [dismissToast]
  );

  const setRole = useCallback(
    (nextRole: UserRole) => {
      setRoleState(nextRole);
      pushToast({
        title: `Switched to ${nextRole.charAt(0).toUpperCase() + nextRole.slice(1)} view`,
        description: `Viewing as ${ROLE_PROFILES[nextRole].name} (demo session).`,
        tone: 'info',
      });
    },
    [pushToast]
  );

  const value = useMemo<AppContextValue>(
    () => ({
      role,
      user: ROLE_PROFILES[role],
      setRole,
      toasts,
      pushToast,
      dismissToast,
    }),
    [role, setRole, toasts, pushToast, dismissToast]
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
