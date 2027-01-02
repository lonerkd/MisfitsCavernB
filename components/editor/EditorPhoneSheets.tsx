'use client';

// Moved out of the editor page unchanged: its wiring, with the page's state passed in as props.

import { useEffect } from 'react';
import { Button } from '@/components/ui/Button';
import { exportChoicesFor, exportChoiceLabel } from '@/lib/scriptos/export';
import { ShareScriptButton } from '@/components/editor/ShareScriptButton';
import { BottomSheet } from '@/components/phone/BottomSheet';
import { VIEW_LABELS } from '@/components/editor/PhoneEditorBar';
import { lazyPanel } from '@/components/ui/lazyPanel';

// Only a phone shows this sheet, so a desktop's first load leaves its code out (it is fetched when the page is idle).
const loadPhoneIdentitySheet = () => import('@/components/editor/PhoneIdentitySheet').then((m) => m.PhoneIdentitySheet);
const PhoneIdentitySheet = lazyPanel(loadPhoneIdentitySheet);



export interface EditorPhoneSheetsProps {
  isMobile: boolean;
  sheet: "scripts" | "views" | "tools" | "more" | null;
  closeSheet: () => void;
  phone: import("@/lib/os/usePhone").PhoneState;
  editorCtx: import("@/components/editor/editorCtx").EditorCtx;
  leftNavEl: React.JSX.Element;
  activeView: "write" | "preview" | "board" | "outline";
  setActiveView: React.Dispatch<React.SetStateAction<"write" | "preview" | "board" | "outline">>;
  rightPanelsEl: React.JSX.Element;
  saving: boolean;
  handleSave: () => Promise<void>;
  setShowFindReplace: React.Dispatch<React.SetStateAction<boolean>>;
  setShowCharBible: React.Dispatch<React.SetStateAction<boolean>>;
  setFocusMode: React.Dispatch<React.SetStateAction<boolean>>;
  currentScript: import("@/lib/scriptos/storage").StoredScript | null;
  handleExport: (format: string) => void;
  activeProject: import("@/lib/os/types").Project | null;
}

export function EditorPhoneSheets(p: EditorPhoneSheetsProps) {
  const { isMobile, sheet, closeSheet, phone, editorCtx, leftNavEl, activeView, setActiveView, rightPanelsEl, saving, handleSave, setShowFindReplace, setShowCharBible, setFocusMode, currentScript, handleExport, activeProject } = p;
  // This sheet is where a script says it is saved on this device only. Fetch its code once the page is idle (not in the first
  // load), so it still opens after the signal goes, including when a window is narrowed or a tablet turned while offline:
  // a chunk first asked for with no connection cannot be fetched.
  useEffect(() => {
    const warm = () => { void loadPhoneIdentitySheet().catch(() => undefined); };
    if (typeof requestIdleCallback === 'function') { const id = requestIdleCallback(warm, { timeout: 1500 }); return () => cancelIdleCallback(id); }
    const t = setTimeout(warm, 1500);
    return () => clearTimeout(t);
  }, []);
  return (
    <>
      {isMobile && (
        <>
          <BottomSheet open={sheet === 'scripts'} onClose={closeSheet} title="Project, script and scenes" keyboard={phone.keyboard} full>
            <PhoneIdentitySheet ctx={editorCtx} scenes={leftNavEl} onClose={closeSheet} />
          </BottomSheet>
          <BottomSheet open={sheet === 'views'} onClose={closeSheet} title="View" keyboard={phone.keyboard}>
            <div role="group" aria-label="View" style={{ display: 'grid', gap: 8 }}>
              {(Object.keys(VIEW_LABELS) as Array<keyof typeof VIEW_LABELS>).map((v) => (
                <Button key={v} type="button" aria-pressed={activeView === v} onClick={() => { setActiveView(v); closeSheet(); }}
                  variant={activeView === v ? 'primary' : 'quiet'} size="lg" style={{ justifyContent: 'flex-start', textAlign: 'left', minHeight: 48 }}>{VIEW_LABELS[v]}</Button>
              ))}
            </div>
          </BottomSheet>
          <BottomSheet open={sheet === 'tools'} onClose={closeSheet} title="Tools" keyboard={phone.keyboard} full>{rightPanelsEl}</BottomSheet>
          <BottomSheet open={sheet === 'more'} onClose={closeSheet} title="More" keyboard={phone.keyboard}>
            <div style={{ display: 'grid', gap: 8 }}>
              {[
                { label: saving ? 'Saving…' : 'Save now', run: () => { void handleSave(); } },
                { label: 'Find and replace', run: () => setShowFindReplace(true) },
                { label: 'Character bible', run: () => setShowCharBible(true) },
                { label: 'Focus mode', run: () => setFocusMode(true) },
                ...exportChoicesFor(currentScript?.format).map((fmt) => ({ label: `Export ${exportChoiceLabel(fmt)}`, run: () => handleExport(fmt) })),
              ].map((a) => (
                <Button key={a.label} type="button" onClick={() => { closeSheet(); a.run(); }}
                  variant="ghost" size="sm" style={{ textAlign: 'left' }}>{a.label}</Button>
              ))}
              <div style={{ minHeight: 48, display: 'flex', alignItems: 'center' }}>
                <ShareScriptButton script={currentScript} projectCreatorId={activeProject?.id === currentScript?.project_id ? activeProject?.creator_id : null} />
              </div>
            </div>
          </BottomSheet>
        </>
      )}
    </>
  );
}
