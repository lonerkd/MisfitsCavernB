'use client';

import { DUR, EASE_EXPO } from '@/lib/ui/motion';

import { createContext, useContext, useState, useCallback, ReactNode } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Check, X, AlertCircle } from 'lucide-react';
import { tint } from '@/lib/util/color';

type ToastType = 'success' | 'error' | 'info';

interface Toast {
  id: string;
  message: string;
  type: ToastType;
}

interface ToastContextValue {
  toast: (message: string, type?: ToastType) => void;
}

const ToastContext = createContext<ToastContextValue>({ toast: () => {} });

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);

  const toast = useCallback((message: string, type: ToastType = 'success') => {
    const id = Date.now().toString();
    setToasts(prev => [...prev, { id, message, type }]);
    setTimeout(() => {
      setToasts(prev => prev.filter(t => t.id !== id));
    }, 3500);
  }, []);

  const icons = {
    success: <Check size={14} />,
    error: <X size={14} />,
    info: <AlertCircle size={14} />,
  };

  const colors = {
    success: 'var(--ok)',
    error: 'var(--accent)',
    info: 'rgba(var(--fg-rgb), 0.6)',
  };

  return (
    <ToastContext.Provider value={{ toast }}>
      {children}
      <div style={{
        position: 'fixed',
        // Above the chrome, never under it: the island's resting reserve on a
        // desk, the phone's chrome room, and the keyboard when it is up
        // (--kb, PhoneKeyboard) — bottom:32 sat under the pill/island and
        // inside the home indicator on every phone (Apple scale audit).
        bottom: 'calc(max(var(--taskbar-height, 0px), var(--mc-chrome-room)) + var(--mc-safe-bottom) + var(--kb, 0px))',
        right: 'max(16px, var(--mc-safe-right))',
        left: 'max(16px, var(--mc-safe-left))',
        alignItems: 'flex-end',
        zIndex: 99997,
        display: 'flex',
        flexDirection: 'column',
        gap: 10,
        pointerEvents: 'none',
      }}>
        <AnimatePresence>
          {toasts.map(t => (
            <motion.div
              key={t.id}
              initial={{ opacity: 0, y: 16, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -8, scale: 0.95 }}
              transition={{ duration: DUR.slow, ease: EASE_EXPO }}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 10,
                padding: '12px 18px',
                background: 'var(--glass)',
                border: `1px solid ${tint(colors[t.type], 19)}`,
                borderRadius: 'var(--r-sm)',
                backdropFilter: 'var(--blur-md)',
                WebkitBackdropFilter: 'var(--blur-md)',
                boxShadow: '0 12px 32px rgba(var(--scrim-rgb), 0.5)',
                fontFamily: 'var(--mono)',
                fontSize: 11,
                letterSpacing: 'var(--caps-track)',
                color: 'var(--fg)',
                pointerEvents: 'auto',
                maxWidth: 'min(320px, 100%)',
              }}
            >
              <span style={{ color: colors[t.type], flexShrink: 0 }}>{icons[t.type]}</span>
              {t.message}
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  return useContext(ToastContext);
}
