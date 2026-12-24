import React, { useEffect, useState } from 'react';
import { Contrast, RotateCcw, X, ZoomIn, ZoomOut } from 'lucide-react';
import { QuestionImage } from '../types/exam';

interface ImageLightboxProps {
  image: QuestionImage | null;
  onClose: () => void;
}

export const ImageLightbox: React.FC<ImageLightboxProps> = ({
  image,
  onClose,
}) => {
  const [zoom, setZoom] = useState(100);
  const [inverted, setInverted] = useState(false);

  // Reset only when a different image opens. Parents re-render every second with the exam
  // timer and may pass a new onClose each time, which must not undo the student's zoom.
  const file = image?.file;
  useEffect(() => {
    setZoom(100);
    setInverted(false);
  }, [file]);

  useEffect(() => {
    if (!image) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [image, onClose]);

  if (!image) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Clinical Image Viewer: ${image.label}`}
      className="fixed inset-0 z-50 bg-slate-950/90 flex flex-col"
      onClick={onClose}
    >
      {/* Top Controls Toolbar */}
      <div
        onClick={(e) => e.stopPropagation()}
        className="px-5 py-3 bg-[#1b365d] text-white flex flex-wrap items-center justify-between gap-4 border-b border-white/15"
      >
        <div className="text-sm font-semibold truncate">{image.label}</div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setZoom((z) => Math.max(50, z - 25))}
            disabled={zoom <= 50}
            aria-label="Zoom Out"
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded border border-white/25 text-xs font-medium hover:bg-white/15 disabled:opacity-40 cursor-pointer"
          >
            <ZoomOut className="w-3.5 h-3.5" aria-hidden="true" />
            Out
          </button>

          <span className="font-mono text-xs tabular-nums min-w-[48px] text-center">
            {zoom}%
          </span>

          <button
            type="button"
            onClick={() => setZoom((z) => Math.min(300, z + 25))}
            disabled={zoom >= 300}
            aria-label="Zoom In"
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded border border-white/25 text-xs font-medium hover:bg-white/15 disabled:opacity-40 cursor-pointer"
          >
            <ZoomIn className="w-3.5 h-3.5" aria-hidden="true" />
            In
          </button>

          <button
            type="button"
            onClick={() => setInverted((inv) => !inv)}
            aria-pressed={inverted}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded border text-xs font-medium transition-colors cursor-pointer ${
              inverted
                ? 'border-sky-300 bg-sky-500/30 text-white'
                : 'border-white/25 hover:bg-white/15 text-white'
            }`}
          >
            <Contrast className="w-3.5 h-3.5" aria-hidden="true" />
            Invert Colors
          </button>

          <button
            type="button"
            onClick={() => {
              setZoom(100);
              setInverted(false);
            }}
            aria-label="Reset image view"
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded border border-white/25 text-xs font-medium hover:bg-white/15 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            Reset
          </button>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close Image Viewer"
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded bg-white/15 hover:bg-white/25 text-xs font-semibold cursor-pointer ml-1"
          >
            <X className="w-4 h-4" aria-hidden="true" />
            Close
          </button>
        </div>
      </div>

      {/* Scrollable Zoom Viewport */}
      <div
        onClick={(e) => e.stopPropagation()}
        className="flex-1 overflow-auto flex items-center justify-center p-6"
      >
        <img
          src={image.file}
          alt={image.label}
          referrerPolicy="no-referrer"
          style={{
            transform: `scale(${zoom / 100})`,
            filter: inverted ? 'invert(1)' : 'none',
          }}
          className="max-w-full max-h-[80vh] object-contain transition-transform duration-150 origin-center rounded-sm shadow-2xl"
        />
      </div>
    </div>
  );
};
