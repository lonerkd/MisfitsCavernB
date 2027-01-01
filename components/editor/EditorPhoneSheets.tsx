'use client';

// Moved out of the editor page unchanged: its wiring, with the page's state passed in as props.

import { Button } from '@/components/ui/Button';
import { exportChoicesFor, exportChoiceLabel } from '@/lib/scriptos/export';
import { ShareScriptButton } from '@/components/editor/ShareScriptButton';
import { BottomSheet } from '@/components/phone/BottomSheet';
import { VIEW_LABELS } from '@/components/editor/PhoneEditorBar';
import { PhoneIdentitySheet } from '@/components/editor/PhoneIdentitySheet';



export interface EditorPhoneSheetsProps {
  isMobile: boolean;
  sheet: "scripts" | "views" | "tools" | "more" | null;
  closeSheet: () => void;
  phone: import("C:/Users/kings/Desktop/MisfitsCavernB-laneA/lib/os/usePhone").PhoneState;
  editorCtx: import("C:/Users/kings/Desktop/MisfitsCavernB-laneA/components/editor/editorCtx").EditorCtx;
  leftNavEl: React.JSX.Element;
  activeView: "write" | "preview" | "board" | "outline";
  setActiveView: React.Dispatch<React.SetStateAction<"write" | "preview" | "board" | "outline">>;
  rightPanelsEl: React.JSX.Element;
  saving: boolean;
  handleSave: () => Promise<void>;
  setShowFindReplace: React.Dispatch<React.SetStateAction<boolean>>;
  setShowCharBible: React.Dispatch<React.SetStateAction<boolean>>;
  setFocusMode: React.Dispatch<React.SetStateAction<boolean>>;
  currentScript: import("C:/Users/kings/Desktop/MisfitsCavernB-laneA/lib/scriptos/storage").StoredScript | null;
  handleExport: (format: string) => void;
  activeProject: import("C:/Users/kings/Desktop/MisfitsCavernB-laneA/lib/os/types").Project | null;
}

export function EditorPhoneSheets(p: EditorPhoneSheetsProps) {
  const { isMobile, sheet, closeSheet, phone, editorCtx, leftNavEl, activeView, setActiveView, rightPanelsEl, saving, handleSave, setShowFindReplace, setShowCharBible, setFocusMode, currentScript, handleExport, activeProject } = p;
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
                <button key={v} type="button" aria-pressed={activeView === v} onClick={() => { setActiveView(v); closeSheet(); }}
                  style={{ minHeight: 48, textAlign: 'left', padding: '0 16px', borderRadius: 14, fontSize: 16, cursor: 'pointer', border: '1px solid rgba(var(--ink-rgb), 0.12)', background: activeView === v ? 'var(--accent)' : 'transparent', color: activeView === v ? 'var(--on-accent)' : 'var(--fg)' }}>{VIEW_LABELS[v]}</button>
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
