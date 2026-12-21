import React, { useState } from 'react';
import {
  Wifi,
  BatteryFull,
  Grid,
  Plus,
  Copy,
  Trash2,
  MoveDiagonal2,
  Mail,
  Camera,
  MessageSquare,
  Compass,
  Music,
  Phone,
} from 'lucide-react';
import {
  CalendarEventItem,
  TaskItem,
  WallpaperId,
  WidgetConfig,
} from '../types/widgetConfig';
import { WALLPAPERS } from '../data/calendarData';
import { LiquidGlassWidget } from './LiquidGlassWidget';

interface AndroidPhoneCanvasProps {
  widgets: WidgetConfig[];
  activeWidgetId: string;
  onSelectWidget: (id: string) => void;
  onCreateWidget: () => void;
  onDuplicateWidget: () => void;
  onDeleteWidget: () => void;
  onResizeGrid: (cols: number, rows: number) => void;
  wallpaperId: WallpaperId;
  onChangeWallpaper: (id: WallpaperId) => void;
  events: CalendarEventItem[];
  tasks: TaskItem[];
  onToggleTask: (taskId: string) => void;
  viewDate: Date;
  selectedDate: Date;
  onChangeViewDate: (next: Date) => void;
  onSelectDate: (next: Date) => void;
  today: Date;
}

const GRID_COLUMNS = 5;
const GRID_ROWS = 5;
const CELL_WIDTH = 66;
const CELL_HEIGHT = 92;

export const AndroidPhoneCanvas: React.FC<AndroidPhoneCanvasProps> = ({
  widgets,
  activeWidgetId,
  onSelectWidget,
  onCreateWidget,
  onDuplicateWidget,
  onDeleteWidget,
  onResizeGrid,
  wallpaperId,
  onChangeWallpaper,
  events,
  tasks,
  onToggleTask,
  viewDate,
  selectedDate,
  onChangeViewDate,
  onSelectDate,
  today,
}) => {
  const [showGridGuides, setShowGridGuides] = useState(false);
  const [showIcons, setShowIcons] = useState(true);
  const [imgError, setImgError] = useState<Record<string, boolean>>({});

  const activeWidget = widgets.find((w) => w.id === activeWidgetId) || widgets[0];
  const wallpaper = WALLPAPERS.find((w) => w.id === wallpaperId) || WALLPAPERS[0];

  const widgetWidth = Math.min(GRID_COLUMNS, Math.max(2, activeWidget.layout.gridCols)) * CELL_WIDTH;
  const widgetHeight = Math.min(GRID_ROWS, Math.max(1, activeWidget.layout.gridRows)) * CELL_HEIGHT;

  const startResize = (e: React.PointerEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const startX = e.clientX;
    const startY = e.clientY;
    const startCols = activeWidget.layout.gridCols;
    const startRows = activeWidget.layout.gridRows;

    const handleMove = (ev: PointerEvent) => {
      const nextCols = Math.max(2, Math.min(5, Math.round(startCols + (ev.clientX - startX) / CELL_WIDTH)));
      const nextRows = Math.max(1, Math.min(5, Math.round(startRows + (ev.clientY - startY) / CELL_HEIGHT)));
      if (nextCols !== activeWidget.layout.gridCols || nextRows !== activeWidget.layout.gridRows) {
        onResizeGrid(nextCols, nextRows);
      }
    };

    const handleUp = () => {
      window.removeEventListener('pointermove', handleMove);
      window.removeEventListener('pointerup', handleUp);
    };

    window.addEventListener('pointermove', handleMove);
    window.addEventListener('pointerup', handleUp);
  };

  const timeString = today.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });

  return (
    <div className="canvas-dot-grid flex-1 flex flex-col items-center justify-between p-4 lg:p-6 overflow-y-auto min-h-0">
      {/* Instance switcher & quick controls bar (lives cleanly inside workspace canvas) */}
      <div className="w-full max-w-2xl flex flex-wrap items-center justify-between gap-3 mb-4">
        <div className="flex items-center gap-1 p-1 bg-white border border-slate-200 rounded-lg shadow-xs overflow-x-auto max-w-full">
          {widgets.map((w) => (
            <button
              key={w.id}
              type="button"
              onClick={() => onSelectWidget(w.id)}
              className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                w.id === activeWidgetId
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              {w.name}
            </button>
          ))}
          <button
            type="button"
            onClick={onCreateWidget}
            title="Nouveau widget"
            className="w-7 h-7 flex items-center justify-center rounded-md text-slate-600 hover:bg-slate-100 hover:text-slate-900 transition-colors shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={onDuplicateWidget}
            title="Dupliquer ce widget"
            className="w-8 h-8 flex items-center justify-center rounded-lg bg-white border border-slate-200 text-slate-600 hover:text-slate-900 hover:bg-slate-50 transition-colors"
          >
            <Copy className="w-3.5 h-3.5" />
          </button>
          {widgets.length > 1 && (
            <button
              type="button"
              onClick={onDeleteWidget}
              title="Supprimer ce widget"
              className="w-8 h-8 flex items-center justify-center rounded-lg bg-white border border-slate-200 text-slate-600 hover:text-rose-600 hover:bg-rose-50 transition-colors"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          )}
          <button
            type="button"
            onClick={() => setShowGridGuides((s) => !s)}
            className={`h-8 px-2.5 flex items-center gap-1.5 rounded-lg border text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
              showGridGuides
                ? 'bg-slate-900 text-white border-slate-900'
                : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
            }`}
          >
            <Grid className="w-3.5 h-3.5" />
            Grille
          </button>
          <button
            type="button"
            onClick={() => setShowIcons((s) => !s)}
            className={`h-8 px-2.5 flex items-center rounded-lg border text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
              showIcons
                ? 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                : 'bg-slate-100 text-slate-500 border-slate-200'
            }`}
          >
            Icônes
          </button>
        </div>
      </div>

      {/* Realistic Android Phone Frame */}
      <div className="relative rounded-[42px] bg-[#14171d] p-[11px] shadow-[0_28px_70px_-18px_rgba(15,23,42,0.42)] ring-1 ring-white/15 shrink-0">
        <div
          className="relative overflow-hidden rounded-[32px] bg-slate-900 flex flex-col justify-between"
          style={{ width: 358, height: 690 }}
        >
          {/* Wallpaper Image with CSS fallback */}
          <div className="absolute inset-0 bg-gradient-to-br from-slate-800 via-slate-900 to-slate-950" />
          {!imgError[wallpaper.id] && (
            <img
              src={wallpaper.src}
              alt={wallpaper.label}
              referrerPolicy="no-referrer"
              onError={() => setImgError((prev) => ({ ...prev, [wallpaper.id]: true }))}
              className="absolute inset-0 w-full h-full object-cover"
            />
          )}
          {/* Subtle top/bottom vignette for system chrome readability */}
          <div
            aria-hidden="true"
            className="absolute inset-0 pointer-events-none"
            style={{
              background: wallpaper.isLight
                ? 'linear-gradient(180deg, rgba(255,255,255,0.22) 0%, transparent 18%, transparent 80%, rgba(15,23,42,0.14) 100%)'
                : 'linear-gradient(180deg, rgba(2,6,23,0.34) 0%, transparent 18%, transparent 78%, rgba(2,6,23,0.45) 100%)',
            }}
          />

          {/* Android Status Bar */}
          <div
            className={`relative z-20 flex items-center justify-between px-6 pt-3 pb-1 text-[11px] font-semibold tabular-nums ${
              wallpaper.isLight ? 'text-slate-900' : 'text-white'
            }`}
          >
            <span>{timeString}</span>
            <div className="w-4 h-4 rounded-full bg-black/90 ring-1 ring-white/15" />
            <div className="flex items-center gap-1.5">
              <Wifi className="w-3.5 h-3.5" />
              <BatteryFull className="w-4 h-4" />
            </div>
          </div>

          {/* Launcher Grid Area */}
          <div
            className="relative z-10 flex-1 mx-auto my-2 flex flex-col items-center justify-start"
            style={{ width: GRID_COLUMNS * CELL_WIDTH }}
          >
            {showGridGuides && (
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 grid"
                style={{
                  gridTemplateColumns: `repeat(${GRID_COLUMNS}, 1fr)`,
                  gridTemplateRows: `repeat(${GRID_ROWS}, ${CELL_HEIGHT}px)`,
                }}
              >
                {Array.from({ length: GRID_COLUMNS * GRID_ROWS }).map((_, idx) => (
                  <div
                    key={idx}
                    className={`border border-dashed ${
                      wallpaper.isLight ? 'border-slate-900/20' : 'border-white/20'
                    }`}
                  />
                ))}
              </div>
            )}

            {/* Resizable Widget Container */}
            <div
              className="relative group transition-[width,height] duration-150"
              style={{ width: widgetWidth, height: widgetHeight }}
            >
              <LiquidGlassWidget
                config={activeWidget}
                events={events}
                tasks={tasks}
                onToggleTask={onToggleTask}
                viewDate={viewDate}
                selectedDate={selectedDate}
                onChangeViewDate={onChangeViewDate}
                onSelectDate={onSelectDate}
                today={today}
              />

              {/* Drag-to-resize corner handle */}
              <button
                type="button"
                onPointerDown={startResize}
                title="Glisser pour redimensionner sur la grille Android"
                className="absolute -bottom-1 -right-1 z-30 w-6 h-6 rounded-full bg-white text-slate-800 shadow-md border border-slate-200 flex items-center justify-center opacity-0 group-hover:opacity-100 focus:opacity-100 transition-opacity cursor-nwse-resize"
              >
                <MoveDiagonal2 className="w-3 h-3" />
              </button>
            </div>

            {/* Secondary filler launcher icons if space allows */}
            {showIcons && activeWidget.layout.gridRows <= 4 && (
              <div
                className="w-full grid grid-cols-4 gap-y-4 pt-6 px-2 mt-auto pb-2"
                aria-hidden="true"
              >
                {[
                  { label: 'Mail', icon: Mail, bg: 'bg-sky-500/85' },
                  { label: 'Photos', icon: Camera, bg: 'bg-amber-500/85' },
                  { label: 'Musique', icon: Music, bg: 'bg-rose-500/85' },
                  { label: 'Web', icon: Compass, bg: 'bg-indigo-500/85' },
                ].map(({ label, icon: Icon, bg }) => (
                  <div key={label} className="flex flex-col items-center gap-1">
                    <div
                      className={`w-11 h-11 rounded-2xl ${bg} backdrop-blur-md flex items-center justify-center text-white shadow-sm`}
                    >
                      <Icon className="w-5 h-5" />
                    </div>
                    <span
                      className={`text-[10px] font-medium ${
                        wallpaper.isLight ? 'text-slate-900' : 'text-white/90'
                      }`}
                    >
                      {label}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Android Dock */}
          <div className="relative z-10 px-5 pb-4 pt-1 flex flex-col items-center gap-3">
            {showIcons && (
              <div className="w-full flex items-center justify-around py-2 px-3 rounded-[24px] bg-white/15 backdrop-blur-md border border-white/20">
                {[Phone, MessageSquare, Compass, Camera].map((Icon, idx) => (
                  <div
                    key={idx}
                    className="w-10 h-10 rounded-xl bg-white/20 flex items-center justify-center text-white"
                  >
                    <Icon className="w-5 h-5" />
                  </div>
                ))}
              </div>
            )}
            <div className={`w-28 h-1 rounded-full ${wallpaper.isLight ? 'bg-slate-900/40' : 'bg-white/55'}`} />
          </div>
        </div>
      </div>

      {/* Wallpaper selector & current dimensions */}
      <div className="mt-4 flex flex-wrap items-center justify-center gap-3 text-xs text-slate-600">
        <div className="flex items-center gap-1 p-1 bg-white border border-slate-200 rounded-lg">
          {WALLPAPERS.map((wp) => (
            <button
              key={wp.id}
              type="button"
              onClick={() => onChangeWallpaper(wp.id)}
              className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                wp.id === wallpaperId
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              {wp.label}
            </button>
          ))}
        </div>
        <span className="text-slate-500 tabular-nums whitespace-nowrap">
          Format grille {activeWidget.layout.gridCols} × {activeWidget.layout.gridRows} · {Math.round(widgetWidth)} × {Math.round(widgetHeight)} dp
        </span>
      </div>
    </div>
  );
};
