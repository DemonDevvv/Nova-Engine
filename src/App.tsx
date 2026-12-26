import React, { useEffect, useState } from 'react';
import { BottomDock } from './components/BottomDock';
import { HierarchyPanel } from './components/HierarchyPanel';
import { InspectorPanel } from './components/InspectorPanel';
import { Modals } from './components/Modals';
import { ResizeHandle } from './components/ResizeHandle';
import { ToastContainer } from './components/ToastContainer';
import { TopBar } from './components/TopBar';
import { ViewportPanel } from './components/ViewportPanel';
import { EditorProvider, useEditor } from './store/editorStore';

const EditorWorkspace: React.FC = () => {
  const editor = useEditor();

  const [leftOpen, setLeftOpen] = useState(() => (typeof window !== 'undefined' ? window.innerWidth >= 768 : true));
  const [rightOpen, setRightOpen] = useState(() => (typeof window !== 'undefined' ? window.innerWidth >= 768 : true));
  const [leftWidth, setLeftWidth] = useState(250);
  const [rightWidth, setRightWidth] = useState(296);
  const [bottomHeight, setBottomHeight] = useState(248);

  // Global keyboard shortcuts (ignored when typing inside inputs/textareas/selects)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isTyping =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable);

      const ctrl = e.ctrlKey || e.metaKey;

      if (ctrl && e.key.toLowerCase() === 's') {
        e.preventDefault();
        editor.saveProjectLocal(false);
        return;
      }

      if (isTyping) return;

      if (ctrl && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) editor.redo();
        else editor.undo();
        return;
      }
      if (ctrl && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        editor.redo();
        return;
      }
      if (ctrl && e.key.toLowerCase() === 'd') {
        e.preventDefault();
        editor.duplicateNodes(editor.selectedNodeIds);
        return;
      }
      if (e.key === 'Delete' || e.key === 'Backspace') {
        if (editor.selectedNodeIds.length > 0) {
          e.preventDefault();
          editor.deleteNodes(editor.selectedNodeIds);
        }
        return;
      }
      const lower = e.key.toLowerCase();
      if (lower === 'q') editor.setEditMode('select');
      else if (lower === 'w') editor.setEditMode('move');
      else if (lower === 'e') editor.setEditMode('rotate');
      else if (lower === 'r') editor.setEditMode('scale');
      else if (lower === 'f') editor.setCamera({ x: 0, y: 0, zoom: 1 });
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [editor]);

  return (
    <div className="h-screen w-screen flex flex-col bg-[#0f0f13] text-[#ececf1] overflow-hidden">
      <TopBar
        leftOpen={leftOpen}
        rightOpen={rightOpen}
        onToggleLeft={() => setLeftOpen((v) => !v)}
        onToggleRight={() => setRightOpen((v) => !v)}
      />

      {/* Main Dockable Workspace */}
      <div className="flex-1 min-h-0 flex flex-col">
        {/* Upper Row: Hierarchy | Viewport | Inspector */}
        <div className="flex-1 min-h-0 flex overflow-hidden">
          {leftOpen && (
            <>
              <div
                style={{ width: leftWidth }}
                className="hidden md:block h-full shrink-0 border-r border-[#2a2a38] overflow-hidden"
              >
                <HierarchyPanel />
              </div>
              <div className="hidden md:flex">
                <ResizeHandle
                  direction="vertical"
                  onResize={(delta) => setLeftWidth((w) => Math.max(180, Math.min(460, w + delta)))}
                />
              </div>
            </>
          )}

          <main className="flex-1 min-w-0 h-full overflow-hidden">
            <ViewportPanel />
          </main>

          {rightOpen && (
            <>
              <div className="hidden md:flex">
                <ResizeHandle
                  direction="vertical"
                  onResize={(delta) => setRightWidth((w) => Math.max(230, Math.min(480, w - delta)))}
                />
              </div>
              <div
                style={{ width: rightWidth }}
                className="hidden md:block h-full shrink-0 border-l border-[#2a2a38] overflow-hidden"
              >
                <InspectorPanel />
              </div>
            </>
          )}
        </div>

        {/* Lower Dock: Assets | Console | Output | Animation | Visual Scripting */}
        {editor.bottomOpen && (
          <>
            <ResizeHandle
              direction="horizontal"
              onResize={(delta) => setBottomHeight((h) => Math.max(140, Math.min(520, h - delta)))}
            />
            <div
              style={{ height: bottomHeight }}
              className="w-full shrink-0 border-t border-[#2a2a38] overflow-hidden"
            >
              <BottomDock />
            </div>
          </>
        )}
      </div>

      {/* Responsive Drawers for small screens (< md) */}
      {(leftOpen || rightOpen) && (
        <div className="md:hidden">
          <div
            className="fixed inset-x-0 top-11 bottom-0 bg-black/50 z-40"
            onClick={() => {
              setLeftOpen(false);
              setRightOpen(false);
            }}
          />
          {leftOpen && (
            <div className="fixed left-0 top-11 bottom-0 w-64 z-50 border-r border-[#2a2a38] shadow-2xl bg-[#141419]">
              <HierarchyPanel />
            </div>
          )}
          {rightOpen && !leftOpen && (
            <div className="fixed right-0 top-11 bottom-0 w-72 z-50 border-l border-[#2a2a38] shadow-2xl bg-[#141419]">
              <InspectorPanel />
            </div>
          )}
        </div>
      )}

      <Modals />
      <ToastContainer />
    </div>
  );
};

export default function App() {
  return (
    <EditorProvider>
      <EditorWorkspace />
    </EditorProvider>
  );
}
