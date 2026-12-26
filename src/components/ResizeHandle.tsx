import React, { useRef } from 'react';

interface ResizeHandleProps {
  direction: 'vertical' | 'horizontal';
  onResize: (delta: number) => void;
  title?: string;
}

export const ResizeHandle: React.FC<ResizeHandleProps> = ({ direction, onResize, title }) => {
  const lastPosRef = useRef<number | null>(null);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    lastPosRef.current = direction === 'vertical' ? e.clientX : e.clientY;
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (lastPosRef.current === null) return;
    const current = direction === 'vertical' ? e.clientX : e.clientY;
    const delta = current - lastPosRef.current;
    lastPosRef.current = current;
    if (delta !== 0) onResize(delta);
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (lastPosRef.current !== null) {
      try {
        e.currentTarget.releasePointerCapture(e.pointerId);
      } catch {
        // ignore
      }
      lastPosRef.current = null;
    }
  };

  if (direction === 'vertical') {
    return (
      <div
        role="separator"
        aria-orientation="vertical"
        title={title ?? 'Redimensionar panel'}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        className="w-[5px] -mx-[2px] z-20 cursor-col-resize shrink-0 relative group select-none"
      >
        <div className="absolute inset-y-0 left-1/2 -translate-x-1/2 w-[1px] bg-[#2a2a38] group-hover:w-[2px] group-hover:bg-violet-500 transition-colors" />
      </div>
    );
  }

  return (
    <div
      role="separator"
      aria-orientation="horizontal"
      title={title ?? 'Redimensionar panel'}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      className="h-[5px] -my-[2px] z-20 cursor-row-resize shrink-0 relative group select-none"
    >
      <div className="absolute inset-x-0 top-1/2 -translate-y-1/2 h-[1px] bg-[#2a2a38] group-hover:h-[2px] group-hover:bg-violet-500 transition-colors" />
    </div>
  );
};
