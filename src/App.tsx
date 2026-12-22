import { useEffect, useMemo, useRef, useState } from 'react';
import { Bell, X } from 'lucide-react';
import {
  CalendarEventItem,
  SavedPalette,
  TaskItem,
  WallpaperId,
  WidgetConfig,
} from './types/widgetConfig';
import {
  DEFAULT_SAVED_PALETTES,
  WALLPAPERS,
  buildSampleEvents,
  buildSampleTasks,
  createDefaultWidgetConfig,
} from './data/calendarData';
import { AndroidPhoneCanvas } from './components/AndroidPhoneCanvas';
import { InspectorPanel } from './components/InspectorPanel';
import { AndroidProjectModal } from './components/AndroidProjectModal';

const STORAGE_WIDGETS_KEY = 'verrecal_widgets_v3';
const STORAGE_PALETTES_KEY = 'verrecal_palettes_v1';
const STORAGE_WALLPAPER_KEY = 'verrecal_wallpaper_v1';
const STORAGE_EVENTS_KEY = 'verrecal_custom_events_v1';
const STORAGE_DELETED_EVENTS_KEY = 'verrecal_deleted_events_v1';

export default function App() {
  const today = useMemo(() => new Date(), []);
  const [customEvents, setCustomEvents] = useState<CalendarEventItem[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_EVENTS_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // Fallback to empty custom events
    }
    return [];
  });
  const [deletedEventIds, setDeletedEventIds] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_DELETED_EVENTS_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // Fallback to empty list
    }
    return [];
  });
  const events = useMemo(() => {
    const deletedSet = new Set(deletedEventIds);
    return [...buildSampleEvents(today), ...customEvents].filter((ev) => !deletedSet.has(ev.id));
  }, [today, customEvents, deletedEventIds]);

  const [widgets, setWidgets] = useState<WidgetConfig[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_WIDGETS_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {
      // Fallback to default config
    }
    return [createDefaultWidgetConfig('widget-main', 'Agenda Principal')];
  });

  const [activeWidgetId, setActiveWidgetId] = useState<string>(widgets[0]?.id || 'widget-main');
  const [savedPalettes, setSavedPalettes] = useState<SavedPalette[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_PALETTES_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // Fallback to default palettes
    }
    return DEFAULT_SAVED_PALETTES;
  });

  const [wallpaperId, setWallpaperId] = useState<WallpaperId>(() => {
    const saved = localStorage.getItem(STORAGE_WALLPAPER_KEY) as WallpaperId | null;
    if (saved && WALLPAPERS.some((w) => w.id === saved)) return saved;
    return 'alpine-dusk';
  });

  const [tasks, setTasks] = useState<TaskItem[]>(() => buildSampleTasks(today));
  const [viewDate, setViewDate] = useState<Date>(() => new Date(today.getFullYear(), today.getMonth(), 1));
  const [selectedDate, setSelectedDate] = useState<Date>(today);
  const [androidModalOpen, setAndroidModalOpen] = useState(false);
  const [syncToast, setSyncToast] = useState<{ title: string; body: string } | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const showSyncToast = (title: string, body: string) => {
    setSyncToast({ title, body });
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setSyncToast(null);
      toastTimerRef.current = null;
    }, 4200);
  };

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_WIDGETS_KEY, JSON.stringify(widgets));
    } catch {
      // Ignore quota errors
    }
  }, [widgets]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_PALETTES_KEY, JSON.stringify(savedPalettes));
    } catch {
      // Ignore quota errors
    }
  }, [savedPalettes]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_WALLPAPER_KEY, wallpaperId);
    } catch {
      // Ignore quota errors
    }
  }, [wallpaperId]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_EVENTS_KEY, JSON.stringify(customEvents));
    } catch {
      // Ignore quota errors
    }
  }, [customEvents]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_DELETED_EVENTS_KEY, JSON.stringify(deletedEventIds));
    } catch {
      // Ignore quota errors
    }
  }, [deletedEventIds]);

  const activeWidget = widgets.find((w) => w.id === activeWidgetId) || widgets[0];
  const activeWallpaper = WALLPAPERS.find((w) => w.id === wallpaperId) || WALLPAPERS[0];

  const updateActiveWidget = (updater: (prev: WidgetConfig) => WidgetConfig) => {
    setWidgets((prevList) =>
      prevList.map((item) => (item.id === activeWidget.id ? updater(item) : item))
    );
  };

  const handleCreateWidget = () => {
    const id = `widget-${Date.now()}`;
    const next = createDefaultWidgetConfig(id, `Widget ${widgets.length + 1}`);
    setWidgets((prev) => [...prev, next]);
    setActiveWidgetId(id);
  };

  const handleDuplicateWidget = () => {
    const id = `widget-${Date.now()}`;
    const clone: WidgetConfig = JSON.parse(JSON.stringify(activeWidget));
    clone.id = id;
    clone.name = `${activeWidget.name} (copie)`;
    setWidgets((prev) => [...prev, clone]);
    setActiveWidgetId(id);
  };

  const handleDeleteWidget = () => {
    if (widgets.length <= 1) return;
    const remaining = widgets.filter((w) => w.id !== activeWidget.id);
    setWidgets(remaining);
    setActiveWidgetId(remaining[0].id);
  };

  const handleToggleTask = (taskId: string) => {
    setTasks((prev) =>
      prev.map((t) => (t.id === taskId ? { ...t, completed: !t.completed } : t))
    );
  };

  const handleCreateEvent = (newEvent: Omit<CalendarEventItem, 'id'>) => {
    const item: CalendarEventItem = {
      ...newEvent,
      id: `custom-${Date.now()}`,
    };
    setCustomEvents((prev) => [...prev, item]);
    showSyncToast('Nouvel événement synchronisé', item.title);
    const [y, m, d] = newEvent.dateKey.split('-').map(Number);
    if (y && m && d) {
      const target = new Date(y, m - 1, d);
      setSelectedDate(target);
      setViewDate(new Date(y, m - 1, 1));
    }
  };

  const handleUpdateEvent = (updatedEvent: CalendarEventItem) => {
    const targetId = updatedEvent.baseId || updatedEvent.id;
    const clean: CalendarEventItem = { ...updatedEvent, id: targetId, baseId: undefined };
    setCustomEvents((prev) => {
      const exists = prev.some((item) => item.id === targetId);
      if (exists) {
        return prev.map((item) => (item.id === targetId ? clean : item));
      }
      // Overriding a built-in sample event
      return [...prev, { ...clean, id: `custom-${Date.now()}` }];
    });
    if (!customEvents.some((item) => item.id === targetId)) {
      setDeletedEventIds((prev) => (prev.includes(targetId) ? prev : [...prev, targetId]));
    }
    showSyncToast('Événement modifié', clean.title);
    const [y, m, d] = clean.dateKey.split('-').map(Number);
    if (y && m && d) {
      const target = new Date(y, m - 1, d);
      setSelectedDate(target);
      setViewDate(new Date(y, m - 1, 1));
    }
  };

  const handleDeleteEvent = (eventId: string) => {
    const removed = events.find((item) => item.id === eventId || item.baseId === eventId);
    if (customEvents.some((item) => item.id === eventId)) {
      setCustomEvents((prev) => prev.filter((item) => item.id !== eventId));
    } else {
      setDeletedEventIds((prev) => (prev.includes(eventId) ? prev : [...prev, eventId]));
    }
    showSyncToast('Événement supprimé', removed?.title || 'Agenda synchronisé');
  };

  const handleSavePalette = (name: string) => {
    const next: SavedPalette = {
      id: `pal-${Date.now()}`,
      name,
      tintColor: activeWidget.glass.tintColor,
      tintColorEnd: activeWidget.glass.tintColorEnd,
      todayColor: activeWidget.calendar.today.bgColor,
      headerColor: activeWidget.calendar.colors.headerColor,
      textColor: activeWidget.calendar.dates.textColor,
    };
    setSavedPalettes((prev) => [next, ...prev]);
  };

  const handleApplyPalette = (pal: SavedPalette) => {
    updateActiveWidget((prev) => ({
      ...prev,
      glass: {
        ...prev.glass,
        tintColor: pal.tintColor,
        tintColorEnd: pal.tintColorEnd,
      },
      calendar: {
        ...prev.calendar,
        colors: { ...prev.calendar.colors, headerColor: pal.headerColor },
        dates: { ...prev.calendar.dates, textColor: pal.textColor },
        today: { ...prev.calendar.today, bgColor: pal.todayColor },
      },
      sources: {
        ...prev.sources,
        fields: { ...prev.sources.fields, textColor: pal.textColor },
      },
    }));
  };

  const handleExportJson = () => {
    const blob = new Blob([JSON.stringify(activeWidget, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'widget_config.json';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportJson = (jsonText: string): boolean => {
    try {
      const parsed = JSON.parse(jsonText) as Partial<WidgetConfig>;
      if (!parsed.glass || !parsed.calendar || !parsed.layout || !parsed.sources) {
        return false;
      }
      updateActiveWidget((prev) => ({
        ...prev,
        ...parsed,
        id: prev.id,
        name: parsed.name || prev.name,
      }));
      return true;
    } catch {
      return false;
    }
  };

  return (
    <div className="min-h-screen lg:h-screen flex flex-col bg-[#0b0e14] text-slate-100">
      {/* Top slide-down sync notification banner */}
      <div
        aria-live="polite"
        className={`fixed top-3 left-1/2 -translate-x-1/2 z-[100] w-[calc(100%-2rem)] max-w-sm transition-all duration-300 ease-out ${
          syncToast
            ? 'translate-y-0 opacity-100 pointer-events-auto'
            : '-translate-y-full opacity-0 pointer-events-none'
        }`}
      >
        {syncToast && (
          <div className="flex items-start gap-3 px-4 py-3 rounded-2xl border border-white/20 bg-[#141e30]/92 backdrop-blur-xl shadow-[0_18px_40px_-10px_rgba(2,6,23,0.75)]">
            <div className="w-8 h-8 rounded-full bg-[#7da2d9]/20 text-[#93b4e4] flex items-center justify-center shrink-0">
              <Bell className="w-4 h-4" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-xs font-semibold text-white leading-snug">{syncToast.title}</div>
              <div className="text-[11px] text-slate-300 truncate">{syncToast.body}</div>
            </div>
            <button
              type="button"
              onClick={() => setSyncToast(null)}
              aria-label="Fermer la notification"
              className="w-6 h-6 rounded-full flex items-center justify-center text-slate-400 hover:bg-white/10 hover:text-white transition-colors shrink-0"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>

      {/* Clean 3-zone top bar */}
      <header className="h-14 px-5 lg:px-6 bg-[#0e1218] border-b border-white/[0.08] flex items-center justify-between gap-8 shrink-0">
        <a
          href="#top"
          className="font-display text-lg font-bold tracking-tight text-white whitespace-nowrap shrink-0"
        >
          VerreCal
        </a>

        <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-400">
          <button
            type="button"
            onClick={() => updateActiveWidget((p) => ({ ...p, calendar: { ...p.calendar, viewMode: 'month' } }))}
            className="hover:text-white transition-colors whitespace-nowrap shrink-0"
          >
            Mensuel
          </button>
          <button
            type="button"
            onClick={() => updateActiveWidget((p) => ({ ...p, calendar: { ...p.calendar, viewMode: 'week' } }))}
            className="hover:text-white transition-colors whitespace-nowrap shrink-0"
          >
            Hebdomadaire
          </button>
          <button
            type="button"
            onClick={() => updateActiveWidget((p) => ({ ...p, calendar: { ...p.calendar, viewMode: 'day' } }))}
            className="hover:text-white transition-colors whitespace-nowrap shrink-0"
          >
            Quotidien
          </button>
          <button
            type="button"
            onClick={() => updateActiveWidget((p) => ({ ...p, calendar: { ...p.calendar, viewMode: 'combined' } }))}
            className="hover:text-white transition-colors whitespace-nowrap shrink-0"
          >
            Combiné
          </button>
        </nav>

        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => setAndroidModalOpen(true)}
            className="px-4 py-2 text-xs font-semibold text-slate-950 bg-[#7da2d9] rounded-lg hover:bg-[#93b4e4] transition-all active:scale-95 whitespace-nowrap shrink-0"
          >
            Projet Android & APK
          </button>
        </div>
      </header>

      {/* Main Studio Workspace */}
      <main id="top" className="flex-1 flex flex-col lg:flex-row min-h-0">
        <AndroidPhoneCanvas
          widgets={widgets}
          activeWidgetId={activeWidget.id}
          onSelectWidget={setActiveWidgetId}
          onCreateWidget={handleCreateWidget}
          onDuplicateWidget={handleDuplicateWidget}
          onDeleteWidget={handleDeleteWidget}
          onResizeGrid={(cols, rows) =>
            updateActiveWidget((prev) => ({
              ...prev,
              layout: { ...prev.layout, gridCols: cols, gridRows: rows },
            }))
          }
          wallpaperId={wallpaperId}
          onChangeWallpaper={setWallpaperId}
          events={events}
          tasks={tasks}
          onToggleTask={handleToggleTask}
          onCreateEvent={handleCreateEvent}
          onUpdateEvent={handleUpdateEvent}
          onDeleteEvent={handleDeleteEvent}
          viewDate={viewDate}
          selectedDate={selectedDate}
          onChangeViewDate={setViewDate}
          onSelectDate={setSelectedDate}
          today={today}
        />

        <InspectorPanel
          config={activeWidget}
          onChange={updateActiveWidget}
          savedPalettes={savedPalettes}
          onSavePalette={handleSavePalette}
          onDeletePalette={(id) => setSavedPalettes((prev) => prev.filter((p) => p.id !== id))}
          onApplyPalette={handleApplyPalette}
          wallpaper={activeWallpaper}
          onExportJson={handleExportJson}
          onImportJson={handleImportJson}
        />
      </main>

      <AndroidProjectModal
        open={androidModalOpen}
        onClose={() => setAndroidModalOpen(false)}
        config={activeWidget}
        onExportJson={handleExportJson}
      />
    </div>
  );
}
