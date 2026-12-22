import React, { useEffect, useMemo, useState } from 'react';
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
  X,
  MapPin,
  Clock,
  Check,
  Calendar as CalendarIcon,
  Pencil,
  Repeat,
  User,
} from 'lucide-react';
import {
  CalendarEventItem,
  EventRecurrence,
  TaskItem,
  WallpaperId,
  WidgetConfig,
} from '../types/widgetConfig';
import {
  CALENDAR_SOURCES,
  MONTH_NAMES_FR,
  RECURRENCE_LABELS,
  WALLPAPERS,
  WEEKDAY_LABELS_FR,
  expandEventsForRange,
  extractFirstName,
  getISOWeekNumber,
  getRandomEventColor,
  isFrenchSchoolHoliday,
  stripEmailAddresses,
  toDateKey,
} from '../data/calendarData';
import { formatTimeDisplay, hexToRgba } from '../utils/colorUtils';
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
  onCreateEvent: (event: Omit<CalendarEventItem, 'id'>) => void;
  onUpdateEvent: (event: CalendarEventItem) => void;
  onDeleteEvent: (eventId: string) => void;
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

const EVENT_COLOR_SWATCHES = [
  '#60a5fa',
  '#818cf8',
  '#34d399',
  '#fbbf24',
  '#e2a384',
  '#fb7185',
  '#f472b6',
  '#22d3ee',
];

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
  onCreateEvent,
  onUpdateEvent,
  onDeleteEvent,
  viewDate,
  selectedDate,
  onChangeViewDate,
  onSelectDate,
  today,
}) => {
  const [showGridGuides, setShowGridGuides] = useState(false);
  const [showIcons, setShowIcons] = useState(true);
  const [imgError, setImgError] = useState<Record<string, boolean>>({});
  const [dayDetailDate, setDayDetailDate] = useState<Date | null>(null);
  const [addEventOpen, setAddEventOpen] = useState(false);
  const [editingEventId, setEditingEventId] = useState<string | null>(null);
  const [newTitle, setNewTitle] = useState('');
  const [newDateKey, setNewDateKey] = useState(() => toDateKey(today));
  const [newAllDay, setNewAllDay] = useState(false);
  const [newStartTime, setNewStartTime] = useState('09:00');
  const [newEndTime, setNewEndTime] = useState('10:00');
  const [newLocation, setNewLocation] = useState('');
  const [newDescription, setNewDescription] = useState('');
  const [newColor, setNewColor] = useState('#60a5fa');
  const [newRecurrence, setNewRecurrence] = useState<EventRecurrence>('none');
  const [newCalendarId, setNewCalendarId] = useState(CALENDAR_SOURCES[0]?.id || 'personal');

  const activeWidget = widgets.find((w) => w.id === activeWidgetId) || widgets[0];
  const wallpaper = WALLPAPERS.find((w) => w.id === wallpaperId) || WALLPAPERS[0];

  const openAddEventModal = (date: Date) => {
    const defaultCalId = activeWidget.sources.enabledCalendarIds[0] || CALENDAR_SOURCES[0]?.id || 'personal';
    const defaultColor = CALENDAR_SOURCES.find((s) => s.id === defaultCalId)?.color || '#60a5fa';
    setDayDetailDate(null);
    setEditingEventId(null);
    setNewTitle('');
    setNewDateKey(toDateKey(date));
    setNewAllDay(false);
    setNewStartTime('09:00');
    setNewEndTime('10:00');
    setNewLocation('');
    setNewDescription('');
    setNewColor(defaultColor);
    setNewRecurrence('none');
    setNewCalendarId(defaultCalId);
    setAddEventOpen(true);
  };

  const openEditEventModal = (ev: CalendarEventItem) => {
    const baseId = ev.baseId || ev.id;
    const baseEvent = events.find((item) => item.id === baseId) || ev;
    const fallbackColor = CALENDAR_SOURCES.find((s) => s.id === baseEvent.calendarId)?.color || '#60a5fa';
    setDayDetailDate(null);
    setEditingEventId(baseId);
    setNewTitle(baseEvent.title);
    setNewDateKey(baseEvent.dateKey);
    setNewAllDay(Boolean(baseEvent.allDay));
    setNewStartTime(baseEvent.startTime || '09:00');
    setNewEndTime(baseEvent.endTime || '10:00');
    setNewLocation(baseEvent.location || '');
    setNewDescription(baseEvent.description || '');
    setNewColor(baseEvent.customColor || fallbackColor);
    setNewRecurrence(baseEvent.recurrence || 'none');
    setNewCalendarId(baseEvent.calendarId);
    setAddEventOpen(true);
  };

  const computeDurationLabel = (start: string, end: string): string | undefined => {
    const [sh, sm] = start.split(':').map(Number);
    const [eh, em] = end.split(':').map(Number);
    if ([sh, sm, eh, em].some((n) => Number.isNaN(n))) return undefined;
    const mins = (eh * 60 + em) - (sh * 60 + sm);
    if (mins <= 0) return undefined;
    const h = Math.floor(mins / 60);
    const m = mins % 60;
    if (h > 0 && m > 0) return `${h} h ${String(m).padStart(2, '0')}`;
    if (h > 0) return `${h} h`;
    return `${m} min`;
  };

  const handleSubmitNewEvent = (e: React.FormEvent) => {
    e.preventDefault();
    const title = newTitle.trim();
    if (!title || !newDateKey) return;
    const payload = {
      title,
      calendarId: newCalendarId,
      dateKey: newDateKey,
      allDay: newAllDay,
      startTime: newAllDay ? undefined : newStartTime,
      endTime: newAllDay ? undefined : newEndTime,
      durationLabel: newAllDay ? undefined : computeDurationLabel(newStartTime, newEndTime),
      location: newLocation.trim() || undefined,
      description: newDescription.trim() || undefined,
      customColor: newColor,
      recurrence: newRecurrence === 'none' ? undefined : newRecurrence,
    };
    if (editingEventId) {
      const existing = events.find((item) => item.id === editingEventId);
      onUpdateEvent({
        ...existing,
        ...payload,
        id: editingEventId,
      });
    } else {
      onCreateEvent(payload);
    }
    const [y, m, d] = newDateKey.split('-').map(Number);
    setAddEventOpen(false);
    setEditingEventId(null);
    if (y && m && d) {
      setDayDetailDate(new Date(y, m - 1, d));
    }
  };

  useEffect(() => {
    if (!dayDetailDate && !addEventOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setDayDetailDate(null);
        setAddEventOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [dayDetailDate, addEventOpen]);

  const sourceMap = useMemo(() => {
    const map = new Map<string, { color: string; name: string }>();
    for (const s of CALENDAR_SOURCES) {
      map.set(s.id, { color: s.color, name: s.name });
    }
    return map;
  }, []);

  const dayDetailKey = dayDetailDate ? toDateKey(dayDetailDate) : null;
  const dayDetailEvents = useMemo(() => {
    if (!dayDetailDate || !dayDetailKey) return [];
    const { sources, calendar } = activeWidget;
    const keyword = sources.keywordFilter.trim().toLowerCase();
    const expanded = expandEventsForRange(events, dayDetailDate, dayDetailDate);
    return expanded.filter((ev) => {
      if (ev.dateKey !== dayDetailKey) return false;
      if (!sources.enabledCalendarIds.includes(ev.calendarId)) return false;
      if (!sources.showAllDay && ev.allDay) return false;
      if (!sources.showDeclined && ev.declined) return false;
      if (
        keyword &&
        !ev.title.toLowerCase().includes(keyword) &&
        !(ev.location || '').toLowerCase().includes(keyword)
      ) {
        return false;
      }
      if (ev.specialKind === 'holiday' && !calendar.specialDays.showFrenchHolidays) return false;
      if (ev.specialKind === 'birthday' && !calendar.specialDays.showBirthdays) return false;
      if (ev.specialKind === 'leave' && !calendar.specialDays.showLeaves) return false;
      return true;
    });
  }, [dayDetailDate, dayDetailKey, events, activeWidget]);

  const dayDetailTasks = useMemo(() => {
    if (!dayDetailKey || !activeWidget.sources.tasksEnabled) return [];
    return tasks.filter(
      (t) =>
        t.dueDateKey === dayDetailKey &&
        (activeWidget.sources.hideCompletedTasks ? !t.completed : true)
    );
  }, [dayDetailKey, tasks, activeWidget.sources.tasksEnabled, activeWidget.sources.hideCompletedTasks]);

  const getDetailEventColor = (ev: CalendarEventItem): string => {
    if (activeWidget.calendar.indicators.randomColors) {
      return getRandomEventColor(`${ev.id}|${ev.title}|${ev.dateKey}|${ev.calendarId}`);
    }
    if (ev.customColor) return ev.customColor;
    const { specialDays } = activeWidget.calendar;
    if (ev.specialKind === 'holiday') return specialDays.frenchHolidayColor;
    if (ev.specialKind === 'birthday') return specialDays.birthdayColor;
    if (ev.specialKind === 'leave') return specialDays.leaveColor;
    if (ev.specialKind === 'personal') return specialDays.personalDateColor;
    return sourceMap.get(ev.calendarId)?.color || '#60a5fa';
  };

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
        <div className="flex items-center gap-1 p-1 bg-[#141a23] border border-white/[0.08] rounded-xl overflow-x-auto max-w-full">
          {widgets.map((w) => (
            <button
              key={w.id}
              type="button"
              onClick={() => onSelectWidget(w.id)}
              className={`px-2.5 py-1 text-xs font-medium rounded-lg transition-all active:scale-95 whitespace-nowrap shrink-0 ${
                w.id === activeWidgetId
                  ? 'bg-[#222c3c] text-white ring-1 ring-white/10'
                  : 'text-slate-400 hover:bg-white/[0.05] hover:text-slate-100'
              }`}
            >
              {w.name}
            </button>
          ))}
          <button
            type="button"
            onClick={onCreateWidget}
            title="Nouveau widget"
            className="w-7 h-7 flex items-center justify-center rounded-lg text-slate-400 hover:bg-white/[0.06] hover:text-white transition-all active:scale-95 shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={onDuplicateWidget}
            title="Dupliquer ce widget"
            className="w-8 h-8 flex items-center justify-center rounded-xl bg-[#141a23] border border-white/[0.08] text-slate-400 hover:text-white hover:bg-white/[0.06] transition-all active:scale-95"
          >
            <Copy className="w-3.5 h-3.5" />
          </button>
          {widgets.length > 1 && (
            <button
              type="button"
              onClick={onDeleteWidget}
              title="Supprimer ce widget"
              className="w-8 h-8 flex items-center justify-center rounded-xl bg-[#141a23] border border-white/[0.08] text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 transition-all active:scale-95"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          )}
          <button
            type="button"
            onClick={() => setShowGridGuides((s) => !s)}
            className={`h-8 px-2.5 flex items-center gap-1.5 rounded-xl border text-xs font-medium transition-all active:scale-95 whitespace-nowrap shrink-0 ${
              showGridGuides
                ? 'bg-[#7da2d9] text-slate-950 border-[#7da2d9]'
                : 'bg-[#141a23] text-slate-300 border-white/[0.08] hover:bg-white/[0.06]'
            }`}
          >
            <Grid className="w-3.5 h-3.5" />
            Grille
          </button>
          <button
            type="button"
            onClick={() => setShowIcons((s) => !s)}
            className={`h-8 px-2.5 flex items-center rounded-xl border text-xs font-medium transition-all active:scale-95 whitespace-nowrap shrink-0 ${
              showIcons
                ? 'bg-[#141a23] text-slate-200 border-white/[0.08] hover:bg-white/[0.06]'
                : 'bg-[#0b0e14] text-slate-500 border-white/[0.05]'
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
                onOpenDayDetail={(date) => setDayDetailDate(date)}
                onAddEvent={openAddEventModal}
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

          {/* Centered Liquid Glass Day-Detail Bubble */}
          {dayDetailDate && (
            <div
              role="dialog"
              aria-modal="true"
              aria-label={`Détail du ${dayDetailDate.getDate()} ${MONTH_NAMES_FR[dayDetailDate.getMonth()]}`}
              onClick={() => setDayDetailDate(null)}
              className="absolute inset-0 z-40 flex items-center justify-center p-5 bg-slate-950/35 backdrop-blur-[3px]"
            >
              <div
                onClick={(e) => e.stopPropagation()}
                className="w-full max-w-[300px] max-h-[76%] flex flex-col rounded-3xl overflow-hidden shadow-[0_24px_50px_-12px_rgba(2,6,23,0.6)] border border-white/25"
                style={{
                  background: wallpaper.isLight
                    ? 'linear-gradient(155deg, rgba(255,255,255,0.88) 0%, rgba(241,245,249,0.82) 100%)'
                    : 'linear-gradient(155deg, rgba(20,30,48,0.88) 0%, rgba(15,23,42,0.84) 100%)',
                  backdropFilter: 'blur(24px) saturate(140%)',
                  WebkitBackdropFilter: 'blur(24px) saturate(140%)',
                }}
              >
                <div
                  className={`px-4 pt-4 pb-3 flex items-start justify-between gap-3 border-b ${
                    wallpaper.isLight ? 'border-slate-900/10' : 'border-white/12'
                  }`}
                >
                  <div className="min-w-0">
                    <div
                      className={`font-display text-[15px] font-semibold tracking-tight leading-snug ${
                        wallpaper.isLight ? 'text-slate-900' : 'text-white'
                      }`}
                    >
                      {WEEKDAY_LABELS_FR.full[(dayDetailDate.getDay() + 6) % 7]} {dayDetailDate.getDate()}{' '}
                      {MONTH_NAMES_FR[dayDetailDate.getMonth()].toLowerCase()} {dayDetailDate.getFullYear()}
                    </div>
                    <div
                      className={`text-[11px] tabular-nums mt-0.5 ${
                        wallpaper.isLight ? 'text-slate-600' : 'text-slate-300/85'
                      }`}
                    >
                      Semaine {getISOWeekNumber(dayDetailDate)} ·{' '}
                      {dayDetailEvents.length === 0
                        ? 'Aucun événement'
                        : `${dayDetailEvents.length} événement${dayDetailEvents.length > 1 ? 's' : ''}`}
                      {activeWidget.calendar.specialDays.showSchoolHolidays && isFrenchSchoolHoliday(dayDetailDate)
                        ? ' · Vacances scolaires'
                        : ''}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => openAddEventModal(dayDetailDate)}
                      aria-label="Ajouter un événement ce jour"
                      title="Ajouter un événement ce jour"
                      className="w-7 h-7 rounded-full flex items-center justify-center bg-[#7da2d9] text-slate-950 hover:bg-[#93b4e4] transition-all active:scale-90 shrink-0"
                    >
                      <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDayDetailDate(null)}
                      aria-label="Fermer la bulle du jour"
                      className={`w-7 h-7 rounded-full flex items-center justify-center transition-colors shrink-0 ${
                        wallpaper.isLight
                          ? 'bg-slate-900/8 text-slate-700 hover:bg-slate-900/15'
                          : 'bg-white/12 text-white hover:bg-white/22'
                      }`}
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                <div className="p-3.5 overflow-y-auto space-y-2.5 inspector-scroll">
                  {dayDetailEvents.length === 0 && dayDetailTasks.length === 0 ? (
                    <div
                      className={`flex flex-col items-center justify-center text-center py-6 px-3 gap-2 rounded-2xl ${
                        wallpaper.isLight ? 'bg-slate-900/5 text-slate-500' : 'bg-white/6 text-slate-300/80'
                      }`}
                    >
                      <CalendarIcon className="w-5 h-5 opacity-70" />
                      <span className="text-xs leading-relaxed">
                        {activeWidget.sources.fields.emptyMessage}
                      </span>
                    </div>
                  ) : (
                    <>
                      {dayDetailEvents.map((ev) => {
                        const color = getDetailEventColor(ev);
                        const sourceName = sourceMap.get(ev.calendarId)?.name || 'Agenda';
                        const creatorFirstName = extractFirstName(ev.creator);
                        const timeLabel = ev.allDay
                          ? 'Journée entière'
                          : ev.endTime
                            ? `${formatTimeDisplay(ev.startTime, activeWidget.sources.fields.timeFormat)} – ${formatTimeDisplay(ev.endTime, activeWidget.sources.fields.timeFormat)}`
                            : formatTimeDisplay(ev.startTime, activeWidget.sources.fields.timeFormat);

                        return (
                          <div
                            key={ev.id}
                            className="flex items-start gap-2.5 rounded-2xl p-2.5"
                            style={{
                              backgroundColor: hexToRgba(color, wallpaper.isLight ? 0.13 : 0.18),
                            }}
                          >
                            <span
                              className="w-1 self-stretch rounded-full shrink-0 mt-0.5"
                              style={{ backgroundColor: color, minHeight: 20 }}
                            />
                            <div className="min-w-0 flex-1 space-y-1">
                              <div className="flex items-center justify-between gap-2 text-[10px] font-medium tabular-nums">
                                <span style={{ color: wallpaper.isLight ? '#334155' : '#e2e8f0' }}>
                                  {timeLabel}
                                </span>
                                <span className="truncate" style={{ color }}>
                                  {sourceName}
                                </span>
                              </div>
                              <div className="flex items-start justify-between gap-2">
                                <div
                                  className={`text-[13px] font-semibold leading-snug min-w-0 ${
                                    wallpaper.isLight ? 'text-slate-900' : 'text-white'
                                  }`}
                                >
                                  {ev.title}
                                </div>
                                {ev.specialKind !== 'holiday' && (
                                  <div className="flex items-center gap-0.5 shrink-0">
                                    <button
                                      type="button"
                                      onClick={() => openEditEventModal(ev)}
                                      aria-label={`Modifier ${ev.title}`}
                                      title="Modifier"
                                      className={`w-6 h-6 rounded-lg flex items-center justify-center transition-colors active:scale-90 ${
                                        wallpaper.isLight
                                          ? 'text-slate-600 hover:bg-slate-900/10 hover:text-slate-900'
                                          : 'text-slate-300 hover:bg-white/15 hover:text-white'
                                      }`}
                                    >
                                      <Pencil className="w-3 h-3" />
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => onDeleteEvent(ev.baseId || ev.id)}
                                      aria-label={`Supprimer ${ev.title}`}
                                      title="Supprimer"
                                      className={`w-6 h-6 rounded-lg flex items-center justify-center transition-colors active:scale-90 ${
                                        wallpaper.isLight
                                          ? 'text-slate-600 hover:bg-rose-500/15 hover:text-rose-600'
                                          : 'text-slate-300 hover:bg-rose-500/20 hover:text-rose-300'
                                      }`}
                                    >
                                      <Trash2 className="w-3 h-3" />
                                    </button>
                                  </div>
                                )}
                              </div>
                              {(ev.durationLabel || ev.location || (ev.recurrence && ev.recurrence !== 'none')) && (
                                <div
                                  className={`flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[11px] ${
                                    wallpaper.isLight ? 'text-slate-600' : 'text-slate-300'
                                  }`}
                                >
                                  {ev.durationLabel && (
                                    <span className="inline-flex items-center gap-1 tabular-nums">
                                      <Clock className="w-3 h-3 shrink-0" />
                                      {ev.durationLabel}
                                    </span>
                                  )}
                                  {ev.recurrence && ev.recurrence !== 'none' && (
                                    <span className="inline-flex items-center gap-1">
                                      <Repeat className="w-3 h-3 shrink-0" />
                                      {RECURRENCE_LABELS[ev.recurrence]}
                                    </span>
                                  )}
                                  {ev.location && stripEmailAddresses(ev.location) && (
                                    <span className="inline-flex items-center gap-1 min-w-0">
                                      <MapPin className="w-3 h-3 shrink-0" />
                                      <span className="truncate">{stripEmailAddresses(ev.location)}</span>
                                    </span>
                                  )}
                                </div>
                              )}
                              {ev.description && stripEmailAddresses(ev.description) && (
                                <p
                                  className={`text-[11px] leading-relaxed ${
                                    wallpaper.isLight ? 'text-slate-600' : 'text-slate-300/90'
                                  }`}
                                >
                                  {stripEmailAddresses(ev.description)}
                                </p>
                              )}
                              {creatorFirstName && (
                                <div
                                  className={`inline-flex items-center gap-1 text-[10px] font-medium pt-0.5 ${
                                    wallpaper.isLight ? 'text-slate-500' : 'text-slate-300/80'
                                  }`}
                                >
                                  <User className="w-3 h-3 shrink-0" />
                                  <span>Par {creatorFirstName}</span>
                                </div>
                              )}
                            </div>
                          </div>
                        );
                      })}

                      {dayDetailTasks.length > 0 && (
                        <div
                          className={`pt-2 space-y-1.5 border-t ${
                            wallpaper.isLight ? 'border-slate-900/10' : 'border-white/12'
                          }`}
                        >
                          <div
                            className={`text-[10px] font-semibold ${
                              wallpaper.isLight ? 'text-slate-500' : 'text-slate-300/75'
                            }`}
                          >
                            Tâches du jour
                          </div>
                          {dayDetailTasks.map((task) => (
                            <button
                              key={task.id}
                              type="button"
                              onClick={() => onToggleTask(task.id)}
                              className={`w-full flex items-center gap-2.5 rounded-xl px-2.5 py-2 text-left transition-colors ${
                                wallpaper.isLight ? 'hover:bg-slate-900/6' : 'hover:bg-white/10'
                              }`}
                            >
                              <span
                                className="w-4 h-4 rounded-md flex items-center justify-center shrink-0 transition-colors"
                                style={{
                                  border: `1.5px solid ${
                                    task.completed
                                      ? '#34d399'
                                      : task.overdue
                                        ? activeWidget.sources.overdueColor
                                        : wallpaper.isLight
                                          ? 'rgba(15,23,42,0.4)'
                                          : 'rgba(255,255,255,0.45)'
                                  }`,
                                  backgroundColor: task.completed ? '#34d399' : 'transparent',
                                }}
                              >
                                {task.completed && <Check className="w-3 h-3 text-slate-950 stroke-[3]" />}
                              </span>
                              <span
                                className={`text-xs flex-1 ${task.completed ? 'line-through opacity-60' : ''} ${
                                  wallpaper.isLight ? 'text-slate-800' : 'text-slate-100'
                                }`}
                              >
                                {task.title}
                              </span>
                            </button>
                          ))}
                        </div>
                      )}
                    </>
                  )}
                </div>

                {/* Footer action to add an event on the selected day */}
                <div
                  className={`px-3.5 py-3 border-t shrink-0 ${
                    wallpaper.isLight ? 'border-slate-900/10' : 'border-white/12'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => openAddEventModal(dayDetailDate)}
                    className="w-full py-2 px-3 rounded-xl text-xs font-semibold bg-[#7da2d9] text-slate-950 hover:bg-[#93b4e4] inline-flex items-center justify-center gap-1.5 transition-all active:scale-[0.98]"
                  >
                    <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
                    Ajouter un événement
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Centered Liquid Glass Add-Event Bubble */}
          {addEventOpen && (
            <div
              role="dialog"
              aria-modal="true"
              aria-label="Ajouter un événement"
              onClick={() => setAddEventOpen(false)}
              className="absolute inset-0 z-40 flex items-center justify-center p-5 bg-slate-950/40 backdrop-blur-[3px]"
            >
              <form
                onSubmit={handleSubmitNewEvent}
                onClick={(e) => e.stopPropagation()}
                className="w-full max-w-[306px] max-h-[84%] flex flex-col rounded-3xl overflow-hidden shadow-[0_24px_50px_-12px_rgba(2,6,23,0.65)] border border-white/25"
                style={{
                  background: wallpaper.isLight
                    ? 'linear-gradient(155deg, rgba(255,255,255,0.92) 0%, rgba(241,245,249,0.88) 100%)'
                    : 'linear-gradient(155deg, rgba(20,30,48,0.92) 0%, rgba(15,23,42,0.88) 100%)',
                  backdropFilter: 'blur(24px) saturate(140%)',
                  WebkitBackdropFilter: 'blur(24px) saturate(140%)',
                }}
              >
                <div
                  className={`px-4 pt-4 pb-3 flex items-center justify-between gap-2 border-b shrink-0 ${
                    wallpaper.isLight ? 'border-slate-900/10' : 'border-white/12'
                  }`}
                >
                  <div
                    className={`font-display text-[15px] font-semibold tracking-tight ${
                      wallpaper.isLight ? 'text-slate-900' : 'text-white'
                    }`}
                  >
                    {editingEventId ? 'Modifier l’événement' : 'Nouvel événement'}
                  </div>
                  <button
                    type="button"
                    onClick={() => setAddEventOpen(false)}
                    aria-label="Fermer"
                    className={`w-7 h-7 rounded-full flex items-center justify-center transition-colors shrink-0 ${
                      wallpaper.isLight
                        ? 'bg-slate-900/8 text-slate-700 hover:bg-slate-900/15'
                        : 'bg-white/12 text-white hover:bg-white/22'
                    }`}
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="p-4 space-y-3 overflow-y-auto inspector-scroll">
                  <div className="space-y-1">
                    <label
                      className={`text-[10px] font-semibold uppercase tracking-wide ${
                        wallpaper.isLight ? 'text-slate-500' : 'text-slate-300/80'
                      }`}
                    >
                      Titre
                    </label>
                    <input
                      type="text"
                      required
                      autoFocus
                      value={newTitle}
                      onChange={(e) => setNewTitle(e.target.value)}
                      placeholder="Ex. Rendez-vous, réunion…"
                      className={`w-full px-3 py-2 rounded-xl text-xs border focus:outline-none focus:ring-2 focus:ring-[#7da2d9]/60 ${
                        wallpaper.isLight
                          ? 'bg-white/75 border-slate-900/15 text-slate-900 placeholder:text-slate-400'
                          : 'bg-white/10 border-white/15 text-white placeholder:text-slate-400'
                      }`}
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div className="space-y-1">
                      <label
                        className={`text-[10px] font-semibold uppercase tracking-wide ${
                          wallpaper.isLight ? 'text-slate-500' : 'text-slate-300/80'
                        }`}
                      >
                        Date
                      </label>
                      <input
                        type="date"
                        required
                        value={newDateKey}
                        onChange={(e) => setNewDateKey(e.target.value)}
                        className={`w-full px-2.5 py-1.5 rounded-xl text-[11px] border tabular-nums focus:outline-none focus:ring-2 focus:ring-[#7da2d9]/60 ${
                          wallpaper.isLight
                            ? 'bg-white/75 border-slate-900/15 text-slate-900'
                            : 'bg-white/10 border-white/15 text-white'
                        }`}
                      />
                    </div>
                    <div className="flex flex-col justify-end">
                      <button
                        type="button"
                        onClick={() => setNewAllDay((v) => !v)}
                        className={`w-full py-1.5 px-2.5 rounded-xl text-[11px] font-medium border transition-all active:scale-95 ${
                          newAllDay
                            ? 'bg-[#7da2d9] text-slate-950 border-[#7da2d9]'
                            : wallpaper.isLight
                              ? 'bg-white/60 text-slate-700 border-slate-900/15'
                              : 'bg-white/10 text-slate-200 border-white/15'
                        }`}
                      >
                        Journée entière
                      </button>
                    </div>
                  </div>

                  {!newAllDay && (
                    <div className="grid grid-cols-2 gap-2">
                      <div className="space-y-1">
                        <label
                          className={`text-[10px] font-semibold uppercase tracking-wide ${
                            wallpaper.isLight ? 'text-slate-500' : 'text-slate-300/80'
                          }`}
                        >
                          Début
                        </label>
                        <input
                          type="time"
                          value={newStartTime}
                          onChange={(e) => setNewStartTime(e.target.value)}
                          className={`w-full px-2.5 py-1.5 rounded-xl text-[11px] border tabular-nums focus:outline-none focus:ring-2 focus:ring-[#7da2d9]/60 ${
                            wallpaper.isLight
                              ? 'bg-white/75 border-slate-900/15 text-slate-900'
                              : 'bg-white/10 border-white/15 text-white'
                          }`}
                        />
                      </div>
                      <div className="space-y-1">
                        <label
                          className={`text-[10px] font-semibold uppercase tracking-wide ${
                            wallpaper.isLight ? 'text-slate-500' : 'text-slate-300/80'
                          }`}
                        >
                          Fin
                        </label>
                        <input
                          type="time"
                          value={newEndTime}
                          onChange={(e) => setNewEndTime(e.target.value)}
                          className={`w-full px-2.5 py-1.5 rounded-xl text-[11px] border tabular-nums focus:outline-none focus:ring-2 focus:ring-[#7da2d9]/60 ${
                            wallpaper.isLight
                              ? 'bg-white/75 border-slate-900/15 text-slate-900'
                              : 'bg-white/10 border-white/15 text-white'
                          }`}
                        />
                      </div>
                    </div>
                  )}

                  <div className="space-y-1">
                    <label
                      className={`text-[10px] font-semibold uppercase tracking-wide ${
                        wallpaper.isLight ? 'text-slate-500' : 'text-slate-300/80'
                      }`}
                    >
                      Description (optionnel)
                    </label>
                    <textarea
                      rows={2}
                      value={newDescription}
                      onChange={(e) => setNewDescription(e.target.value)}
                      placeholder="Ajouter des notes ou détails…"
                      className={`w-full px-3 py-1.5 rounded-xl text-xs border resize-none focus:outline-none focus:ring-2 focus:ring-[#7da2d9]/60 ${
                        wallpaper.isLight
                          ? 'bg-white/75 border-slate-900/15 text-slate-900 placeholder:text-slate-400'
                          : 'bg-white/10 border-white/15 text-white placeholder:text-slate-400'
                      }`}
                    />
                  </div>

                  <div className="space-y-1">
                    <label
                      className={`text-[10px] font-semibold uppercase tracking-wide ${
                        wallpaper.isLight ? 'text-slate-500' : 'text-slate-300/80'
                      }`}
                    >
                      Lieu (optionnel)
                    </label>
                    <input
                      type="text"
                      value={newLocation}
                      onChange={(e) => setNewLocation(e.target.value)}
                      placeholder="Ex. Bureau, Maison…"
                      className={`w-full px-3 py-1.5 rounded-xl text-xs border focus:outline-none focus:ring-2 focus:ring-[#7da2d9]/60 ${
                        wallpaper.isLight
                          ? 'bg-white/75 border-slate-900/15 text-slate-900 placeholder:text-slate-400'
                          : 'bg-white/10 border-white/15 text-white placeholder:text-slate-400'
                      }`}
                    />
                  </div>

                  <div className="space-y-1.5">
                    <span
                      className={`text-[10px] font-semibold uppercase tracking-wide ${
                        wallpaper.isLight ? 'text-slate-500' : 'text-slate-300/80'
                      }`}
                    >
                      Couleur de l’événement
                    </span>
                    <div className="flex items-center flex-wrap gap-1.5">
                      {EVENT_COLOR_SWATCHES.map((swatch) => {
                        const selected = newColor.toLowerCase() === swatch.toLowerCase();
                        return (
                          <button
                            key={swatch}
                            type="button"
                            onClick={() => setNewColor(swatch)}
                            aria-label={`Couleur ${swatch}`}
                            className={`w-6 h-6 rounded-full transition-all active:scale-90 ${
                              selected ? 'ring-2 ring-white scale-110 shadow-md' : 'opacity-80 hover:opacity-100'
                            }`}
                            style={{ backgroundColor: swatch }}
                          />
                        );
                      })}
                      {(() => {
                        const isCustomColor = !EVENT_COLOR_SWATCHES.some(
                          (swatch) => swatch.toLowerCase() === newColor.toLowerCase()
                        );
                        return (
                          <label
                            title="Palette de couleurs personnalisée"
                            aria-label="Ouvrir la palette de couleurs"
                            className={`relative w-6 h-6 rounded-full overflow-hidden cursor-pointer flex items-center justify-center transition-all active:scale-90 ${
                              isCustomColor
                                ? wallpaper.isLight
                                  ? 'ring-2 ring-slate-900 scale-110 shadow-md'
                                  : 'ring-2 ring-white scale-110 shadow-md'
                                : 'ring-1 ring-white/40 hover:scale-105'
                            }`}
                            style={{
                              background:
                                'conic-gradient(from 0deg, #ff3b30, #ff9500, #ffcc00, #34c759, #00c7be, #007aff, #af52de, #ff2d55, #ff3b30)',
                            }}
                          >
                            <span
                              className="w-2.5 h-2.5 rounded-full border border-white/90 shadow-sm pointer-events-none"
                              style={{ backgroundColor: isCustomColor ? newColor : '#ffffff' }}
                            />
                            <input
                              type="color"
                              value={newColor}
                              onChange={(e) => setNewColor(e.target.value)}
                              className="absolute inset-0 w-8 h-8 opacity-0 cursor-pointer"
                            />
                          </label>
                        );
                      })()}
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <span
                      className={`text-[10px] font-semibold uppercase tracking-wide ${
                        wallpaper.isLight ? 'text-slate-500' : 'text-slate-300/80'
                      }`}
                    >
                      Récurrence
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {(
                        [
                          { id: 'none', label: 'Aucune' },
                          { id: 'daily', label: 'Jour' },
                          { id: 'weekly', label: 'Semaine' },
                          { id: 'monthly', label: 'Mois' },
                          { id: 'yearly', label: 'Année' },
                        ] as Array<{ id: EventRecurrence; label: string }>
                      ).map((opt) => {
                        const selected = newRecurrence === opt.id;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => setNewRecurrence(opt.id)}
                            className={`px-2.5 py-1 rounded-full text-[10px] font-medium border transition-all active:scale-95 ${
                              selected
                                ? 'bg-[#7da2d9] text-slate-950 border-[#7da2d9]'
                                : wallpaper.isLight
                                  ? 'bg-white/55 text-slate-700 border-slate-900/12'
                                  : 'bg-white/10 text-slate-200 border-white/15'
                            }`}
                          >
                            {opt.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="space-y-1">
                    <span
                      className={`text-[10px] font-semibold uppercase tracking-wide ${
                        wallpaper.isLight ? 'text-slate-500' : 'text-slate-300/80'
                      }`}
                    >
                      Agenda
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {CALENDAR_SOURCES.filter((s) =>
                        activeWidget.sources.enabledCalendarIds.includes(s.id)
                      ).map((src) => {
                        const selected = src.id === newCalendarId;
                        return (
                          <button
                            key={src.id}
                            type="button"
                            onClick={() => {
                              setNewCalendarId(src.id);
                              setNewColor(src.color);
                            }}
                            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-medium border transition-all active:scale-95 ${
                              selected
                                ? 'bg-white text-slate-900 border-white shadow-sm'
                                : wallpaper.isLight
                                  ? 'bg-white/55 text-slate-700 border-slate-900/12'
                                  : 'bg-white/10 text-slate-200 border-white/15'
                            }`}
                          >
                            <span
                              className="w-2 h-2 rounded-full shrink-0"
                              style={{ backgroundColor: src.color }}
                            />
                            {src.name}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>

                <div
                  className={`px-4 py-3 border-t flex items-center gap-2 shrink-0 ${
                    wallpaper.isLight ? 'border-slate-900/10' : 'border-white/12'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => setAddEventOpen(false)}
                    className={`flex-1 py-2 rounded-xl text-xs font-medium transition-all active:scale-95 ${
                      wallpaper.isLight
                        ? 'bg-slate-900/8 text-slate-700 hover:bg-slate-900/15'
                        : 'bg-white/10 text-slate-200 hover:bg-white/18'
                    }`}
                  >
                    Annuler
                  </button>
                  <button
                    type="submit"
                    className="flex-1 py-2 rounded-xl text-xs font-semibold bg-[#7da2d9] text-slate-950 hover:bg-[#93b4e4] transition-all active:scale-95"
                  >
                    {editingEventId ? 'Enregistrer' : 'Ajouter'}
                  </button>
                </div>
              </form>
            </div>
          )}
        </div>
      </div>

      {/* Wallpaper selector & current dimensions */}
      <div className="mt-4 flex flex-wrap items-center justify-center gap-3 text-xs text-slate-400">
        <div className="flex items-center gap-1 p-1 bg-[#141a23] border border-white/[0.08] rounded-xl">
          {WALLPAPERS.map((wp) => (
            <button
              key={wp.id}
              type="button"
              onClick={() => onChangeWallpaper(wp.id)}
              className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-all active:scale-95 whitespace-nowrap shrink-0 ${
                wp.id === wallpaperId
                  ? 'bg-[#222c3c] text-white ring-1 ring-white/10'
                  : 'text-slate-400 hover:bg-white/[0.05] hover:text-slate-100'
              }`}
            >
              {wp.label}
            </button>
          ))}
        </div>
        <span className="text-slate-400 tabular-nums whitespace-nowrap">
          Format grille {activeWidget.layout.gridCols} × {activeWidget.layout.gridRows} · {Math.round(widgetWidth)} × {Math.round(widgetHeight)} dp
        </span>
      </div>
    </div>
  );
};
