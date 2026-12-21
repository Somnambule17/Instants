import React, { useEffect, useRef, useState } from 'react';
import { ImagePlus, RotateCcw, RotateCw, Trash2, X, ZoomIn } from 'lucide-react';

interface PhotoCropModalProps {
  open: boolean;
  initialImage?: string;
  initialOpacity: number;
  aspectWidth: number;
  aspectHeight: number;
  cornerRadius: number;
  onClose: () => void;
  onSave: (dataUrl: string, opacity: number, luminance: number) => void;
  onRemove: () => void;
}

export const PhotoCropModal: React.FC<PhotoCropModalProps> = ({
  open,
  initialImage,
  initialOpacity,
  aspectWidth,
  aspectHeight,
  cornerRadius,
  onClose,
  onSave,
  onRemove,
}) => {
  const [sourceUrl, setSourceUrl] = useState<string | null>(initialImage || null);
  const [opacity, setOpacity] = useState<number>(initialOpacity);
  const [zoom, setZoom] = useState<number>(1);
  const [rotation, setRotation] = useState<number>(0);
  const [offset, setOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [naturalSize, setNaturalSize] = useState<{ w: number; h: number } | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  const imgRef = useRef<HTMLImageElement | null>(null);
  const dragStartRef = useRef<{ px: number; py: number; ox: number; oy: number } | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!open) return;
    setSourceUrl(initialImage || null);
    setOpacity(initialOpacity);
    setZoom(1);
    setRotation(0);
    setOffset({ x: 0, y: 0 });
    setNaturalSize(null);
  }, [open, initialImage, initialOpacity]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  // Keep the crop stage comfortably sized inside the modal window while preserving exact widget ratio
  const maxStageW = 360;
  const maxStageH = 300;
  const ratio = Math.max(0.4, Math.min(3.5, aspectWidth / Math.max(1, aspectHeight)));
  let stageW = maxStageW;
  let stageH = stageW / ratio;
  if (stageH > maxStageH) {
    stageH = maxStageH;
    stageW = stageH * ratio;
  }

  // Compute effective image dimensions accounting for 90°/270° rotation
  const swapped = rotation % 180 !== 0;
  const natW = naturalSize ? (swapped ? naturalSize.h : naturalSize.w) : stageW;
  const natH = naturalSize ? (swapped ? naturalSize.w : naturalSize.h) : stageH;
  const coverScale = Math.max(stageW / Math.max(1, natW), stageH / Math.max(1, natH));
  const drawnW = natW * coverScale * zoom;
  const drawnH = natH * coverScale * zoom;
  const maxPanX = Math.max(0, (drawnW - stageW) / 2);
  const maxPanY = Math.max(0, (drawnH - stageH) / 2);

  const clampOffset = (x: number, y: number, z = zoom, rot = rotation) => {
    const sw = rot % 180 !== 0;
    const nw = naturalSize ? (sw ? naturalSize.h : naturalSize.w) : stageW;
    const nh = naturalSize ? (sw ? naturalSize.w : naturalSize.h) : stageH;
    const cs = Math.max(stageW / Math.max(1, nw), stageH / Math.max(1, nh));
    const dw = nw * cs * z;
    const dh = nh * cs * z;
    const mx = Math.max(0, (dw - stageW) / 2);
    const my = Math.max(0, (dh - stageH) / 2);
    return {
      x: Math.max(-mx, Math.min(mx, x)),
      y: Math.max(-my, Math.min(my, y)),
    };
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setSourceUrl(reader.result);
        setZoom(1);
        setRotation(0);
        setOffset({ x: 0, y: 0 });
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handlePointerDown = (e: React.PointerEvent) => {
    if (!sourceUrl) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    setIsDragging(true);
    dragStartRef.current = { px: e.clientX, py: e.clientY, ox: offset.x, oy: offset.y };
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!isDragging || !dragStartRef.current) return;
    const nextX = dragStartRef.current.ox + (e.clientX - dragStartRef.current.px);
    const nextY = dragStartRef.current.oy + (e.clientY - dragStartRef.current.py);
    setOffset(clampOffset(nextX, nextY));
  };

  const handlePointerUp = () => {
    setIsDragging(false);
    dragStartRef.current = null;
  };

  const handleSave = () => {
    if (!sourceUrl || !imgRef.current || !naturalSize) return;
    const outputW = 720;
    const outputH = Math.max(180, Math.round(outputW / ratio));
    const scaleFactor = outputW / stageW;

    const canvas = document.createElement('canvas');
    canvas.width = outputW;
    canvas.height = outputH;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.fillStyle = '#0b0e14';
    ctx.fillRect(0, 0, outputW, outputH);

    ctx.save();
    ctx.translate(outputW / 2 + offset.x * scaleFactor, outputH / 2 + offset.y * scaleFactor);
    ctx.rotate((rotation * Math.PI) / 180);
    const totalScale = coverScale * zoom * scaleFactor;
    const drawW = naturalSize.w * totalScale;
    const drawH = naturalSize.h * totalScale;
    ctx.drawImage(imgRef.current, -drawW / 2, -drawH / 2, drawW, drawH);
    ctx.restore();

    // Sample average perceived luminance for auto-contrast scrim
    let avgLuminance = 0.5;
    try {
      const sampleW = 24;
      const sampleH = 24;
      const sampleCanvas = document.createElement('canvas');
      sampleCanvas.width = sampleW;
      sampleCanvas.height = sampleH;
      const sctx = sampleCanvas.getContext('2d');
      if (sctx) {
        sctx.drawImage(canvas, 0, 0, sampleW, sampleH);
        const pixels = sctx.getImageData(0, 0, sampleW, sampleH).data;
        let lumSum = 0;
        const count = sampleW * sampleH;
        for (let i = 0; i < pixels.length; i += 4) {
          lumSum += (0.299 * pixels[i] + 0.587 * pixels[i + 1] + 0.114 * pixels[i + 2]) / 255;
        }
        avgLuminance = lumSum / count;
      }
    } catch {
      avgLuminance = 0.5;
    }

    const dataUrl = canvas.toDataURL('image/jpeg', 0.85);
    onSave(dataUrl, opacity, Number(avgLuminance.toFixed(3)));
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Recadrer la photo d’arrière-plan"
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-md"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[440px] rounded-2xl bg-[#10151e] border border-white/[0.12] shadow-[0_32px_80px_-20px_rgba(0,0,0,0.8)] overflow-hidden text-slate-100"
      >
        {/* Header */}
        <div className="px-5 py-4 flex items-center justify-between gap-3 border-b border-white/[0.08] bg-[#141a24]">
          <div>
            <h2 className="font-display text-[15px] font-semibold tracking-tight text-white">
              Photo d’arrière-plan
            </h2>
            <p className="text-[11px] text-slate-400 mt-0.5">
              Importez une image et ajustez son cadrage pour le calendrier.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer"
            className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-400 hover:text-white hover:bg-white/[0.08] transition-colors active:scale-95 shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 space-y-4">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            onChange={handleFileChange}
            className="hidden"
          />

          {/* Interactive crop stage */}
          <div className="flex flex-col items-center justify-center gap-2.5">
            {sourceUrl ? (
              <div
                onPointerDown={handlePointerDown}
                onPointerMove={handlePointerMove}
                onPointerUp={handlePointerUp}
                onPointerCancel={handlePointerUp}
                className={`relative overflow-hidden bg-[#070a0f] border border-white/[0.16] shadow-inner select-none touch-none ${
                  isDragging ? 'cursor-grabbing' : 'cursor-grab'
                }`}
                style={{
                  width: stageW,
                  height: stageH,
                  borderRadius: Math.min(28, Math.round(cornerRadius * 0.85)),
                }}
              >
                <img
                  ref={imgRef}
                  src={sourceUrl}
                  alt="Aperçu du recadrage"
                  draggable={false}
                  onLoad={(e) => {
                    const img = e.currentTarget;
                    setNaturalSize({ w: img.naturalWidth, h: img.naturalHeight });
                  }}
                  className="pointer-events-none max-w-none max-h-none absolute left-1/2 top-1/2"
                  style={{
                    width: naturalSize ? naturalSize.w * coverScale * zoom : stageW,
                    height: naturalSize ? naturalSize.h * coverScale * zoom : stageH,
                    opacity: opacity / 100,
                    transform: `translate(calc(-50% + ${offset.x}px), calc(-50% + ${offset.y}px)) rotate(${rotation}deg)`,
                  }}
                />

                {/* Rule of thirds alignment guide while interacting */}
                <div
                  aria-hidden="true"
                  className={`pointer-events-none absolute inset-0 transition-opacity duration-150 ${
                    isDragging ? 'opacity-100' : 'opacity-40'
                  }`}
                >
                  <div className="absolute inset-y-0 left-1/3 w-px bg-white/30" />
                  <div className="absolute inset-y-0 left-2/3 w-px bg-white/30" />
                  <div className="absolute inset-x-0 top-1/3 h-px bg-white/30" />
                  <div className="absolute inset-x-0 top-2/3 h-px bg-white/30" />
                </div>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="w-full h-44 rounded-2xl border border-dashed border-white/[0.18] bg-[#0b0f16] hover:bg-white/[0.04] hover:border-[#7da2d9]/60 flex flex-col items-center justify-center gap-2 text-slate-300 transition-all active:scale-[0.99]"
              >
                <div className="w-11 h-11 rounded-xl bg-[#7da2d9]/15 text-[#7da2d9] flex items-center justify-center">
                  <ImagePlus className="w-5 h-5" />
                </div>
                <span className="text-xs font-medium">Choisir une photo sur l’appareil</span>
                <span className="text-[10px] text-slate-500">JPG, PNG ou WebP</span>
              </button>
            )}

            {sourceUrl && (
              <p className="text-[11px] text-slate-400">
                {maxPanX > 1 || maxPanY > 1
                  ? 'Faites glisser l’image pour ajuster le cadrage.'
                  : 'Zoomez pour déplacer librement la photo.'}
              </p>
            )}
          </div>

          {/* Crop tools */}
          {sourceUrl && (
            <div className="space-y-3 rounded-xl bg-[#141a24] border border-white/[0.07] p-3.5">
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="inline-flex items-center gap-1.5 text-slate-300">
                    <ZoomIn className="w-3.5 h-3.5 text-[#7da2d9]" />
                    Zoom
                  </span>
                  <span className="font-mono text-[11px] text-slate-100 tabular-nums">
                    {zoom.toFixed(2)}×
                  </span>
                </div>
                <input
                  type="range"
                  min={1}
                  max={3}
                  step={0.05}
                  value={zoom}
                  onChange={(e) => {
                    const nextZoom = parseFloat(e.target.value);
                    setZoom(nextZoom);
                    setOffset((prev) => clampOffset(prev.x, prev.y, nextZoom, rotation));
                  }}
                  className="studio-slider"
                />
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-300">Opacité de la photo</span>
                  <span className="font-mono text-[11px] text-slate-100 tabular-nums">
                    {opacity} %
                  </span>
                </div>
                <input
                  type="range"
                  min={10}
                  max={100}
                  step={1}
                  value={opacity}
                  onChange={(e) => setOpacity(parseInt(e.target.value, 10))}
                  className="studio-slider"
                />
              </div>

              <div className="flex items-center gap-2 pt-0.5">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="flex-1 py-1.5 px-2.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.11] text-[11px] font-medium text-slate-200 inline-flex items-center justify-center gap-1.5 transition-all active:scale-95"
                >
                  <ImagePlus className="w-3.5 h-3.5" />
                  Changer
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const nextRot = (rotation + 90) % 360;
                    setRotation(nextRot);
                    setOffset(clampOffset(0, 0, zoom, nextRot));
                  }}
                  className="py-1.5 px-2.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.11] text-[11px] font-medium text-slate-200 inline-flex items-center justify-center gap-1 transition-all active:scale-95"
                  title="Pivoter de 90°"
                >
                  <RotateCw className="w-3.5 h-3.5" />
                  90°
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setZoom(1);
                    setOffset({ x: 0, y: 0 });
                    setRotation(0);
                  }}
                  className="py-1.5 px-2.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.11] text-[11px] font-medium text-slate-200 inline-flex items-center justify-center gap-1 transition-all active:scale-95"
                  title="Recentrer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-3.5 border-t border-white/[0.08] bg-[#141a24] flex items-center justify-between gap-2">
          {initialImage ? (
            <button
              type="button"
              onClick={() => {
                onRemove();
                onClose();
              }}
              className="px-3 py-2 rounded-xl text-xs font-medium text-rose-400 hover:bg-rose-500/10 inline-flex items-center gap-1.5 transition-all active:scale-95"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Supprimer
            </button>
          ) : (
            <div />
          )}

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-2 rounded-xl text-xs font-medium text-slate-300 bg-white/[0.06] hover:bg-white/[0.11] transition-all active:scale-95"
            >
              Annuler
            </button>
            <button
              type="button"
              disabled={!sourceUrl || !naturalSize}
              onClick={handleSave}
              className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-950 bg-[#7da2d9] hover:bg-[#93b4e4] disabled:opacity-40 disabled:pointer-events-none transition-all active:scale-95"
            >
              Appliquer la photo
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
