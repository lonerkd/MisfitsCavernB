'use client';

import React from 'react';
import { createPortal } from 'react-dom';

interface Props {
  children: React.ReactNode;

  onCrash?: () => void;
}

interface State {
  hasError: boolean;
}

export class EditorErrorBoundary extends React.Component<Props, State> {
  state: State = { hasError: false };

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error: unknown) {
    this.props.onCrash?.();
    console.error('EditorErrorBoundary caught:', error);
  }

  render() {
    if (this.state.hasError) {
      // Portalled: a boundary inside a sliding sidebar would otherwise only cover that sidebar.
      return createPortal(
        <div style={{
          position: 'fixed', inset: 0, zIndex: 'var(--z-modal)', display: 'flex', alignItems: 'center', padding: 'calc(16px + var(--mc-safe-top)) calc(16px + var(--mc-safe-right)) calc(16px + var(--mc-safe-bottom) + var(--kb, 0px)) calc(16px + var(--mc-safe-left))',
          justifyContent: 'center', background: 'var(--scrim-flat-strong)',
        }}>
          <div style={{
            background: 'var(--surface)', border: '1px solid rgba(var(--danger-rgb), 0.3)',
            borderRadius: 14, padding: 24, maxWidth: 380, textAlign: 'center',
          }}>
            <p style={{ color: 'var(--fg-strong)', fontSize: 14, marginBottom: 8 }}>This panel hit an error and had to close.</p>
            <p style={{ color: 'var(--fg-muted)', fontSize: 12, marginBottom: 16 }}>Your script content was not affected. You can keep writing.</p>
            <button
              onClick={() => this.setState({ hasError: false })}
              style={{ background: 'var(--accent)', color: 'var(--on-accent)', border: 'none', borderRadius: 8, padding: '8px 16px', fontSize: 12, fontWeight: 700, cursor: 'pointer' }}
            >
              Dismiss
            </button>
          </div>
        </div>,
        document.body,
      );
    }
    return this.props.children;
  }
}
