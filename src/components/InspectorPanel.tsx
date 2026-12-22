import React, { useState } from 'react';
import {
  ArrowUp,
  ArrowDown,
  Link2,
  Unlink2,
  RotateCcw,
  BookmarkPlus,
  Download,
  Upload,
  Trash2,
  ChevronDown,
  Droplets,
  Calendar,
  LayoutGrid,
  RefreshCw,
  Layers,
  Check,
  Clock,
  ImagePlus,
  Crop,
  Bell,
} from 'lucide-react';
import {
  BlurPreset,
  BorderStyleMode,
  ContentBlockId,
  DateShape,
  EventFieldId,
  FontStylePreset,
  GlassStyle,
  IndicatorPosition,
  SavedPalette,
  ShadowPosition,
  TasksDisplayMode,
  TextAlignMode,
  WallpaperOption,
  WeekdayFormat,
  WidgetConfig,
} from '../types/widgetConfig';
import { PhotoCropModal } from './PhotoCropModal';
import {
  BLUR_PRESET_VALUES,
  CALENDAR_SOURCES,
  FONT_STYLE_OPTIONS,
  PRESET_CONFIGS,
  createDefaultWidgetConfig,
} from '../data/calendarData';

type InspectorTab = 'glass' | 'calendar' | 'layout' | 'sync' | 'presets';

interface InspectorPanelProps {
  config: WidgetConfig;
  onChange: (updater: (prev: WidgetConfig) => WidgetConfig) => void;
  savedPalettes: SavedPalette[];
  onSavePalette: (name: string) => void;
  onDeletePalette: (id: string) => void;
  onApplyPalette: (palette: SavedPalette) => void;
  wallpaper: WallpaperOption;
  onExportJson: () => void;
  onImportJson: (jsonText: string) => boolean;
}

const SYNC_INTERVALS: Array<{ value: number; label: string; hint: string }> = [
  { value: 0, label: 'Temps réel', hint: 'Instantanée' },
  { value: 15, label: '15 min', hint: 'Fréquente' },
  { value: 30, label: '30 min', hint: 'Équilibrée' },
  { value: 60, label: '1 heure', hint: 'Économe' },
  { value: 360, label: '6 heures', hint: 'Batterie +' },
  { value: -1, label: 'Manuelle', hint: 'Au clic' },
];

const NOTIFICATION_OFFSETS: Array<{ value: number; label: string; short: string }> = [
  { value: 0, label: 'À l’heure', short: 'à l’heure' },
  { value: 5, label: '5 min avant', short: '5 min' },
  { value: 15, label: '15 min avant', short: '15 min' },
  { value: 30, label: '30 min avant', short: '30 min' },
  { value: 60, label: '1 heure avant', short: '1 h' },
  { value: 120, label: '2 heures avant', short: '2 h' },
  { value: 1440, label: '1 jour avant', short: '1 j' },
  { value: 2880, label: '2 jours avant', short: '2 j' },
];

const AccordionSection: React.FC<{
  title: string;
  subtitle?: string;
  defaultOpen?: boolean;
  action?: React.ReactNode;
  children: React.ReactNode;
}> = ({ title, subtitle, defaultOpen = false, action, children }) => {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className="rounded-2xl bg-gradient-to-b from-[#161d29] to-[#121822] border border-white/[0.08] hover:border-white/[0.13] shadow-[inset_0_1px_0_rgba(255,255,255,0.045),0_8px_24px_-16px_rgba(0,0,0,0.65)] overflow-hidden transition-colors duration-150 [contain:layout_style]">
      <div className="flex items-center justify-between gap-2 px-4 py-3.5">
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          aria-expanded={open}
          className="flex-1 flex items-center justify-between gap-2.5 text-left min-w-0 group focus-visible:outline-none"
        >
          <div className="min-w-0">
            <h3 className="text-[13px] font-semibold text-slate-100 tracking-tight group-hover:text-white transition-colors">
              {title}
            </h3>
            {subtitle && !open && (
              <p className="text-[11px] text-slate-400/90 truncate mt-0.5">{subtitle}</p>
            )}
          </div>
          <span
            className={`w-6 h-6 rounded-lg flex items-center justify-center transition-all duration-200 shrink-0 ${
              open
                ? 'bg-[#7da2d9]/16 text-[#9cc0f2]'
                : 'bg-white/[0.04] text-slate-400 group-hover:bg-white/[0.08] group-hover:text-slate-200'
            }`}
          >
            <ChevronDown
              className={`w-3.5 h-3.5 transition-transform duration-200 ${open ? 'rotate-180' : ''}`}
            />
          </span>
        </button>
        {action && <div className="shrink-0">{action}</div>}
      </div>
      {open && (
        <div className="px-4 pb-4 pt-3 border-t border-white/[0.06] bg-[#0e131b]/40 space-y-3.5">
          {children}
        </div>
      )}
    </div>
  );
};

const SliderRow: React.FC<{
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  unit?: string;
  formatValue?: (value: number) => string;
  onChange: (value: number) => void;
}> = ({ label, value, min, max, step = 1, unit = '', formatValue, onChange }) => (
  <div className="space-y-2">
    <div className="flex items-center justify-between text-xs">
      <span className="text-slate-300">{label}</span>
      <span className="font-mono text-[11px] text-slate-100 tabular-nums px-1.5 py-0.5 rounded bg-white/[0.06]">
        {formatValue ? formatValue(value) : value}
        {unit}
      </span>
    </div>
    <input
      type="range"
      className="studio-slider"
      min={min}
      max={max}
      step={step}
      value={value}
      onChange={(e) => onChange(parseFloat(e.target.value))}
    />
  </div>
);

const ToggleRow: React.FC<{
  label: string;
  description?: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}> = ({ label, description, checked, onChange }) => (
  <div className="flex items-center justify-between gap-3">
    <div className="min-w-0">
      <span className="block text-xs font-medium text-slate-200">{label}</span>
      {description && <span className="block text-[11px] text-slate-400 mt-0.5">{description}</span>}
    </div>
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className={`relative w-10 h-[22px] rounded-full transition-all duration-200 active:scale-95 shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7da2d9]/60 ${
        checked
          ? 'bg-[#7da2d9] shadow-[0_0_12px_rgba(125,162,217,0.38)]'
          : 'bg-white/[0.12] hover:bg-white/[0.18]'
      }`}
    >
      <span
        className={`absolute top-[3px] left-[3px] w-4 h-4 rounded-full bg-white shadow-sm transition-transform duration-200 ${
          checked ? 'translate-x-[18px]' : 'translate-x-0'
        }`}
      />
    </button>
  </div>
);

const ColorRow: React.FC<{
  label: string;
  value: string;
  onChange: (value: string) => void;
}> = ({ label, value, onChange }) => {
  const safeHex = value.startsWith('#') && (value.length === 7 || value.length === 4) ? value : '#ffffff';
  return (
    <div className="flex items-center justify-between gap-3">
      <span className="text-xs text-slate-300">{label}</span>
      <label className="flex items-center gap-2 px-2 py-1 rounded-lg bg-white/[0.05] hover:bg-white/[0.09] border border-white/[0.08] cursor-pointer transition-colors active:scale-95">
        <span className="font-mono text-[10px] text-slate-300 tabular-nums uppercase">
          {safeHex}
        </span>
        <input
          type="color"
          value={safeHex}
          onChange={(e) => onChange(e.target.value)}
          className="w-5 h-5 rounded border-0 bg-transparent cursor-pointer p-0"
        />
      </label>
    </div>
  );
};

function SegmentedRow<T extends string>({
  options,
  value,
  onChange,
}: {
  options: Array<{ value: T; label: string }>;
  value: T;
  onChange: (value: T) => void;
}) {
  return (
    <div className="flex items-center gap-1 p-1 bg-[#0b0e14] border border-white/[0.06] rounded-xl">
      {options.map((opt) => {
        const active = opt.value === value;
        return (
          <button
            key={opt.value}
            type="button"
            onClick={() => onChange(opt.value)}
            className={`flex-1 px-2 py-1.5 text-[11px] font-medium rounded-lg transition-all duration-150 active:scale-[0.96] whitespace-nowrap ${
              active
                ? 'bg-[#222c3c] text-white shadow-sm ring-1 ring-white/10'
                : 'text-slate-400 hover:text-slate-200 hover:bg-white/[0.04]'
            }`}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}

const BLOCK_LABELS: Record<ContentBlockId, string> = {
  header: 'En-tête & navigation',
  calendar: 'Grille calendrier',
  events: 'Liste d’événements (désactivée)',
  tasks: 'Tâches & rappels',
};

const FIELD_LABELS: Record<EventFieldId, string> = {
  colorBar: 'Barre de couleur',
  time: 'Heure',
  title: 'Titre',
  duration: 'Durée',
  location: 'Lieu',
  description: 'Description',
  calendarName: 'Nom de l’agenda',
  countdown: 'Compte à rebours',
};

export const InspectorPanel: React.FC<InspectorPanelProps> = ({
  config,
  onChange,
  savedPalettes,
  onSavePalette,
  onDeletePalette,
  onApplyPalette,
  wallpaper,
  onExportJson,
  onImportJson,
}) => {
  const [tab, setTab] = useState<InspectorTab>('glass');
  const [paletteName, setPaletteName] = useState('');
  const [importStatus, setImportStatus] = useState<string | null>(null);
  const [syncing, setSyncing] = useState(false);
  const [lastSyncText, setLastSyncText] = useState<string>('Synchronisé à l’instant');
  const [justReset, setJustReset] = useState(false);
  const [cropModalOpen, setCropModalOpen] = useState(false);
  const [notifToast, setNotifToast] = useState<string | null>(null);

  const notificationsEnabled = config.sources.notificationsEnabled ?? true;
  const notificationMinutes = config.sources.notificationMinutesBefore ?? [15];
  const notificationsSound = config.sources.notificationsSound ?? true;
  const notifyAllDayHour = config.sources.notifyAllDayHour ?? 9;

  const notificationSummary = !notificationsEnabled
    ? 'Désactivées'
    : notificationMinutes.length === 0
      ? 'Aucun délai sélectionné'
      : notificationMinutes
          .slice()
          .sort((a, b) => a - b)
          .map((m) => NOTIFICATION_OFFSETS.find((o) => o.value === m)?.short || `${m} min`)
          .join(', ');

  const toggleNotificationOffset = (minutes: number) => {
    onChange((prev) => {
      const current = prev.sources.notificationMinutesBefore ?? [15];
      const exists = current.includes(minutes);
      const next = exists ? current.filter((m) => m !== minutes) : [...current, minutes].sort((a, b) => a - b);
      return {
        ...prev,
        sources: { ...prev.sources, notificationMinutesBefore: next },
      };
    });
  };

  const handleTestNotification = () => {
    const label = notificationSummary || '15 min';
    setNotifToast(`Aperçu alerte : rappel programmé (${label})`);
    if (typeof window !== 'undefined' && 'Notification' in window) {
      if (Notification.permission === 'granted') {
        try {
          new Notification('VerreCal — Rappel d’événement', {
            body: `Notification active (${label}).`,
          });
        } catch {
          // Ignore in restricted iframe contexts
        }
      } else if (Notification.permission === 'default') {
        Notification.requestPermission().catch(() => {});
      }
    }
    setTimeout(() => setNotifToast(null), 3200);
  };

  const currentSyncInterval = config.sources.syncIntervalMinutes ?? 30;
  const currentSyncLabel =
    SYNC_INTERVALS.find((s) => s.value === currentSyncInterval)?.label || '30 min';

  const handleManualSync = () => {
    if (syncing) return;
    setSyncing(true);
    setTimeout(() => {
      const now = new Date();
      setLastSyncText(
        `Synchronisé à ${now.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}`
      );
      setSyncing(false);
    }, 650);
  };

  const handleReset = () => {
    onChange(() => createDefaultWidgetConfig(config.id, config.name));
    setJustReset(true);
    setTimeout(() => setJustReset(false), 1200);
  };

  const moveItem = <T,>(arr: T[], idx: number, dir: -1 | 1): T[] => {
    const target = idx + dir;
    if (target < 0 || target >= arr.length) return arr;
    const copy = [...arr];
    [copy[idx], copy[target]] = [copy[target], copy[idx]];
    return copy;
  };

  const setPadding = (
    side: 'paddingTop' | 'paddingRight' | 'paddingBottom' | 'paddingLeft',
    val: number
  ) => {
    onChange((prev) => ({
      ...prev,
      layout: {
        ...prev.layout,
        spacing: prev.layout.spacing.paddingLinked
          ? {
              ...prev.layout.spacing,
              paddingTop: val,
              paddingRight: val,
              paddingBottom: val,
              paddingLeft: val,
            }
          : {
              ...prev.layout.spacing,
              [side]: val,
            },
      },
    }));
  };

  const handleImportFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const ok = onImportJson(String(reader.result || ''));
      setImportStatus(ok ? 'Configuration importée.' : 'Fichier JSON invalide.');
      setTimeout(() => setImportStatus(null), 3000);
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const applyWallpaperPalette = () => {
    onChange((prev) => ({
      ...prev,
      glass: {
        ...prev.glass,
        colorMode: 'gradient',
        tintColor: wallpaper.isLight ? '#ffffff' : wallpaper.accentHex,
        tintColorEnd: wallpaper.isLight ? wallpaper.accentHex : '#0f172a',
      },
      calendar: {
        ...prev.calendar,
        colors: { ...prev.calendar.colors, paletteSource: 'wallpaper' },
        today: {
          ...prev.calendar.today,
          bgColor: wallpaper.secondaryHex,
          textColor: wallpaper.isLight ? '#ffffff' : '#0f172a',
        },
      },
    }));
  };

  const tabs: Array<{ id: InspectorTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
    { id: 'glass', label: 'Verre', icon: Droplets },
    { id: 'calendar', label: 'Calendrier', icon: Calendar },
    { id: 'layout', label: 'Format', icon: LayoutGrid },
    { id: 'sync', label: 'Sync', icon: RefreshCw },
    { id: 'presets', label: 'Modèles', icon: Layers },
  ];

  return (
    <aside className="w-full lg:w-[404px] xl:w-[424px] shrink-0 bg-gradient-to-b from-[#0e131b] via-[#0c1017] to-[#0a0d13] text-slate-200 border-t lg:border-t-0 lg:border-l border-white/[0.08] flex flex-col min-h-0">
      {/* Top header inside dark settings panel */}
      <div className="px-4 pt-4 pb-3.5 border-b border-white/[0.07] bg-[#0f151e]/80 backdrop-blur-md space-y-3.5 shrink-0">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0 flex-1">
            <input
              type="text"
              value={config.name}
              onChange={(e) => onChange((prev) => ({ ...prev, name: e.target.value }))}
              aria-label="Nom du widget"
              className="w-full font-display text-[15px] font-semibold text-white bg-transparent border border-transparent hover:border-white/10 focus:border-[#7da2d9]/60 focus:bg-white/[0.04] focus:outline-none rounded-xl px-2.5 py-1.5 -ml-2 transition-colors"
            />
          </div>
          <button
            type="button"
            onClick={handleReset}
            title="Réinitialiser les réglages"
            className="inline-flex items-center gap-1.5 text-[11px] font-medium text-slate-300 hover:text-white px-2.5 py-1.5 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.08] shadow-[inset_0_1px_0_rgba(255,255,255,0.05)] transition-all active:scale-95 whitespace-nowrap shrink-0"
          >
            {justReset ? (
              <>
                <Check className="w-3 h-3 text-emerald-400" />
                Réinit.
              </>
            ) : (
              <>
                <RotateCcw className="w-3 h-3" />
                Réinit.
              </>
            )}
          </button>
        </div>

        {/* Sleek dark icon tab bar */}
        <div className="grid grid-cols-5 gap-1 p-1 bg-[#080b10] border border-white/[0.08] rounded-2xl shadow-inner">
          {tabs.map(({ id, label, icon: Icon }) => {
            const active = tab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setTab(id)}
                className={`relative flex flex-col items-center justify-center gap-1 py-2 px-1 rounded-xl text-[10px] font-medium transition-all duration-150 active:scale-95 ${
                  active
                    ? 'bg-gradient-to-b from-[#232f42] to-[#1a2433] text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.12),0_4px_12px_-4px_rgba(0,0,0,0.65)] ring-1 ring-white/10'
                    : 'text-slate-400 hover:text-slate-200 hover:bg-white/[0.04]'
                }`}
              >
                <Icon className={`w-3.5 h-3.5 transition-colors ${active ? 'text-[#8db3ea]' : 'text-slate-500'}`} />
                <span className="truncate">{label}</span>
                {active && (
                  <span className="absolute bottom-1 w-4 h-[2px] rounded-full bg-[#7da2d9]" />
                )}
              </button>
            );
          })}
        </div>
        <p className="text-[11px] text-slate-400 px-1 leading-snug">
          {tab === 'glass' && 'Apparence du verre, photo de fond et thèmes rapides.'}
          {tab === 'calendar' && 'Dates, pastilles multicolores, jours fériés et navigation.'}
          {tab === 'layout' && 'Disposition des blocs, espacements et dimensions.'}
          {tab === 'sync' && 'Agendas Google, notifications et tâches.'}
          {tab === 'presets' && 'Palettes enregistrées et fichier JSON pour Android.'}
        </p>
      </div>

      {/* Scrollable collapsible accordion body */}
      <div className="flex-1 overflow-y-auto px-4 py-4 space-y-3 inspector-scroll">
        {/* TAB 1: LIQUID GLASS */}
        {tab === 'glass' && (
          <>
            <AccordionSection
              title="Thèmes rapides"
              subtitle="4 ambiances prêtes en un clic"
              defaultOpen
            >
              <div className="grid grid-cols-2 gap-2">
                {PRESET_CONFIGS.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => onChange((prev) => preset.apply(prev))}
                    className="flex items-center gap-2.5 p-2.5 rounded-xl bg-[#0b0e14] border border-white/[0.08] hover:border-[#7da2d9]/55 hover:bg-white/[0.04] transition-all active:scale-[0.97] text-left"
                  >
                    <span
                      className="w-7 h-7 rounded-lg shrink-0 border border-white/15 flex items-center justify-center shadow-inner"
                      style={{
                        background: `linear-gradient(135deg, ${preset.swatchA} 0%, ${preset.swatchB} 100%)`,
                      }}
                    >
                      <span
                        className="w-2.5 h-2.5 rounded-full ring-1 ring-white/40"
                        style={{ backgroundColor: preset.accent }}
                      />
                    </span>
                    <div className="min-w-0">
                      <div className="text-[11px] font-semibold text-slate-100 truncate">
                        {preset.label}
                      </div>
                      <div className="text-[9.5px] text-slate-400 truncate">
                        {preset.description}
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            </AccordionSection>

            <AccordionSection
              title="Photo d’arrière-plan"
              subtitle={config.glass.bgImage ? 'Photo personnalisée active' : 'Aucune photo définie'}
              defaultOpen
            >
              {config.glass.bgImage ? (
                <div className="space-y-3">
                  <div className="relative h-28 w-full rounded-xl overflow-hidden border border-white/[0.1] bg-[#080b10]">
                    <img
                      src={config.glass.bgImage}
                      alt="Fond du calendrier"
                      className="w-full h-full object-cover"
                      style={{ opacity: (config.glass.bgImageOpacity ?? 65) / 100 }}
                    />
                  </div>
                  <SliderRow
                    label="Opacité de la photo"
                    value={config.glass.bgImageOpacity ?? 65}
                    min={10}
                    max={100}
                    unit=" %"
                    onChange={(bgImageOpacity) =>
                      onChange((p) => ({ ...p, glass: { ...p.glass, bgImageOpacity } }))
                    }
                  />
                  <ToggleRow
                    label="Contraste automatique"
                    description={
                      typeof config.glass.bgImageLuminance === 'number'
                        ? config.glass.bgImageLuminance > 0.5
                          ? 'Photo claire · voile sombre adaptatif'
                          : 'Photo sombre · lisibilité optimale'
                        : 'Ajuste le voile derrière les chiffres'
                    }
                    checked={config.glass.bgAutoContrast ?? true}
                    onChange={(bgAutoContrast) =>
                      onChange((p) => ({ ...p, glass: { ...p.glass, bgAutoContrast } }))
                    }
                  />
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setCropModalOpen(true)}
                      className="py-2 px-3 rounded-xl bg-[#7da2d9]/18 hover:bg-[#7da2d9]/28 border border-[#7da2d9]/40 text-xs font-medium text-[#b9d2f7] inline-flex items-center justify-center gap-1.5 transition-all active:scale-95"
                    >
                      <Crop className="w-3.5 h-3.5" />
                      Recadrer
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        onChange((p) => ({ ...p, glass: { ...p.glass, bgImage: undefined } }))
                      }
                      className="py-2 px-3 rounded-xl bg-white/[0.05] hover:bg-rose-500/15 border border-white/[0.08] hover:border-rose-500/35 text-xs font-medium text-slate-300 hover:text-rose-300 inline-flex items-center justify-center gap-1.5 transition-all active:scale-95"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Retirer
                    </button>
                  </div>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setCropModalOpen(true)}
                  className="w-full py-4 px-3 rounded-xl border border-dashed border-white/[0.16] bg-[#0a0e15] hover:bg-white/[0.04] hover:border-[#7da2d9]/50 flex flex-col items-center justify-center gap-1.5 text-slate-300 transition-all active:scale-[0.98]"
                >
                  <span className="w-9 h-9 rounded-xl bg-[#7da2d9]/15 text-[#8db3ea] flex items-center justify-center">
                    <ImagePlus className="w-4 h-4" />
                  </span>
                  <span className="text-xs font-medium">Choisir & recadrer une photo</span>
                  <span className="text-[10px] text-slate-500">Ouvre une fenêtre dédiée au cadrage</span>
                </button>
              )}
            </AccordionSection>

            <AccordionSection
              title="Transparence & flou"
              subtitle={`Opacité ${config.glass.opacity} % · Flou ${config.glass.blurRadius.toFixed(1)} px`}
              defaultOpen
            >
              <SliderRow
                label="Opacité du fond"
                value={config.glass.opacity}
                min={0}
                max={100}
                unit=" %"
                onChange={(opacity) => onChange((p) => ({ ...p, glass: { ...p.glass, opacity } }))}
              />
              <div className="space-y-1.5">
                <span className="text-xs text-slate-300">Niveau de flou</span>
                <SegmentedRow<BlurPreset>
                  value={config.glass.blurPreset}
                  onChange={(blurPreset) =>
                    onChange((p) => ({
                      ...p,
                      glass: {
                        ...p.glass,
                        blurPreset,
                        blurRadius: BLUR_PRESET_VALUES[blurPreset],
                      },
                    }))
                  }
                  options={[
                    { value: 'none', label: 'Aucun' },
                    { value: 'light', label: 'Léger' },
                    { value: 'medium', label: 'Moyen' },
                    { value: 'strong', label: 'Fort' },
                    { value: 'max', label: 'Max' },
                  ]}
                />
              </div>
              <SliderRow
                label="Intensité du flou"
                value={config.glass.blurRadius}
                min={0}
                max={40}
                step={0.1}
                unit=" px"
                formatValue={(v) => v.toFixed(1)}
                onChange={(blurRadius) => onChange((p) => ({ ...p, glass: { ...p.glass, blurRadius } }))}
              />
              <SliderRow
                label="Rayon des coins"
                value={config.glass.cornerRadius}
                min={0}
                max={40}
                unit=" px"
                onChange={(cornerRadius) => onChange((p) => ({ ...p, glass: { ...p.glass, cornerRadius } }))}
              />
            </AccordionSection>

            <AccordionSection
              title="Style & couleurs"
              subtitle={config.glass.colorMode === 'gradient' ? 'Dégradé personnalisé' : 'Couleur unie'}
              defaultOpen
            >
              <SegmentedRow<GlassStyle>
                value={config.glass.style}
                onChange={(style) => onChange((p) => ({ ...p, glass: { ...p.glass, style } }))}
                options={[
                  { value: 'light', label: 'Clair' },
                  { value: 'dark', label: 'Sombre' },
                  { value: 'tinted', label: 'Teinté' },
                  { value: 'dynamic', label: 'Dynamique' },
                ]}
              />
              <SegmentedRow
                value={config.glass.colorMode}
                onChange={(colorMode) => onChange((p) => ({ ...p, glass: { ...p.glass, colorMode } }))}
                options={[
                  { value: 'solid', label: 'Couleur unie' },
                  { value: 'gradient', label: 'Dégradé' },
                ]}
              />
              <ColorRow
                label={config.glass.colorMode === 'gradient' ? 'Début' : 'Teinte'}
                value={config.glass.tintColor}
                onChange={(tintColor) => onChange((p) => ({ ...p, glass: { ...p.glass, tintColor } }))}
              />
              {config.glass.colorMode === 'gradient' && (
                <>
                  <ColorRow
                    label="Fin"
                    value={config.glass.tintColorEnd}
                    onChange={(tintColorEnd) => onChange((p) => ({ ...p, glass: { ...p.glass, tintColorEnd } }))}
                  />
                  <SliderRow
                    label="Angle du dégradé"
                    value={config.glass.gradientAngle}
                    min={0}
                    max={360}
                    unit="°"
                    onChange={(gradientAngle) =>
                      onChange((p) => ({ ...p, glass: { ...p.glass, gradientAngle } }))
                    }
                  />
                </>
              )}
              <SliderRow
                label="Intensité de teinte"
                value={config.glass.tintIntensity}
                min={0}
                max={100}
                unit=" %"
                onChange={(tintIntensity) => onChange((p) => ({ ...p, glass: { ...p.glass, tintIntensity } }))}
              />
              <button
                type="button"
                onClick={applyWallpaperPalette}
                className="w-full py-2 px-3 text-xs font-medium text-slate-100 bg-white/[0.06] hover:bg-white/[0.11] border border-white/[0.08] rounded-xl transition-all active:scale-[0.98]"
              >
                Adapter au fond d’écran actuel
              </button>
            </AccordionSection>

            <AccordionSection
              title="Bordures & effet irisé"
              subtitle={config.glass.borderEnabled ? (config.glass.iridescent ? 'Irisé actif' : 'Bordure simple') : 'Désactivées'}
            >
              <ToggleRow
                label="Afficher la bordure"
                checked={config.glass.borderEnabled}
                onChange={(borderEnabled) => onChange((p) => ({ ...p, glass: { ...p.glass, borderEnabled } }))}
              />
              {config.glass.borderEnabled && (
                <>
                  <ToggleRow
                    label="Effet irisé animé"
                    description="Reflet prismatique sur le contour"
                    checked={config.glass.iridescent}
                    onChange={(iridescent) => onChange((p) => ({ ...p, glass: { ...p.glass, iridescent } }))}
                  />
                  {config.glass.iridescent ? (
                    <SliderRow
                      label="Intensité irisée"
                      value={config.glass.iridescentIntensity}
                      min={10}
                      max={100}
                      unit=" %"
                      onChange={(iridescentIntensity) =>
                        onChange((p) => ({ ...p, glass: { ...p.glass, iridescentIntensity } }))
                      }
                    />
                  ) : (
                    <>
                      <ColorRow
                        label="Couleur de bordure"
                        value={config.glass.borderColor}
                        onChange={(borderColor) => onChange((p) => ({ ...p, glass: { ...p.glass, borderColor } }))}
                      />
                      <SegmentedRow<BorderStyleMode>
                        value={config.glass.borderStyle}
                        onChange={(borderStyle) => onChange((p) => ({ ...p, glass: { ...p.glass, borderStyle } }))}
                        options={[
                          { value: 'solid', label: 'Pleine' },
                          { value: 'dashed', label: 'Tirets' },
                          { value: 'double', label: 'Double' },
                          { value: 'glow', label: 'Lumière' },
                        ]}
                      />
                      {config.glass.borderStyle === 'glow' && (
                        <SliderRow
                          label="Intensité lumineuse"
                          value={config.glass.borderGlowIntensity}
                          min={0}
                          max={100}
                          unit=" %"
                          onChange={(borderGlowIntensity) =>
                            onChange((p) => ({ ...p, glass: { ...p.glass, borderGlowIntensity } }))
                          }
                        />
                      )}
                    </>
                  )}
                  <SliderRow
                    label="Épaisseur"
                    value={config.glass.borderWidth}
                    min={0.5}
                    max={4}
                    step={0.5}
                    unit=" px"
                    onChange={(borderWidth) => onChange((p) => ({ ...p, glass: { ...p.glass, borderWidth } }))}
                  />
                </>
              )}
            </AccordionSection>

            <AccordionSection
              title="Ombres & reflets"
              subtitle={`Ombre ${config.glass.shadowEnabled ? `${config.glass.shadowIntensity} %` : 'off'} · Reflet ${config.glass.reflectionEnabled ? `${config.glass.reflectionIntensity} %` : 'off'}`}
            >
              <ToggleRow
                label="Activer les ombres"
                checked={config.glass.shadowEnabled}
                onChange={(shadowEnabled) => onChange((p) => ({ ...p, glass: { ...p.glass, shadowEnabled } }))}
              />
              {config.glass.shadowEnabled && (
                <>
                  <SegmentedRow<ShadowPosition>
                    value={config.glass.shadowPosition}
                    onChange={(shadowPosition) =>
                      onChange((p) => ({ ...p, glass: { ...p.glass, shadowPosition } }))
                    }
                    options={[
                      { value: 'outer', label: 'Externe' },
                      { value: 'inner', label: 'Interne' },
                      { value: 'both', label: 'Combinées' },
                    ]}
                  />
                  <SliderRow
                    label="Intensité"
                    value={config.glass.shadowIntensity}
                    min={0}
                    max={100}
                    unit=" %"
                    onChange={(shadowIntensity) =>
                      onChange((p) => ({ ...p, glass: { ...p.glass, shadowIntensity } }))
                    }
                  />
                  <SliderRow
                    label="Direction"
                    value={config.glass.shadowAngle}
                    min={0}
                    max={360}
                    unit="°"
                    onChange={(shadowAngle) => onChange((p) => ({ ...p, glass: { ...p.glass, shadowAngle } }))}
                  />
                  <SliderRow
                    label="Diffusion"
                    value={config.glass.shadowSpread}
                    min={0}
                    max={20}
                    unit=" px"
                    onChange={(shadowSpread) => onChange((p) => ({ ...p, glass: { ...p.glass, shadowSpread } }))}
                  />
                  <SliderRow
                    label="Douceur"
                    value={config.glass.shadowSoftness}
                    min={0}
                    max={60}
                    unit=" px"
                    onChange={(shadowSoftness) =>
                      onChange((p) => ({ ...p, glass: { ...p.glass, shadowSoftness } }))
                    }
                  />
                  <ColorRow
                    label="Couleur d’ombre"
                    value={config.glass.shadowColor}
                    onChange={(shadowColor) => onChange((p) => ({ ...p, glass: { ...p.glass, shadowColor } }))}
                  />
                </>
              )}
              <ToggleRow
                label="Reflet spéculaire"
                checked={config.glass.reflectionEnabled}
                onChange={(reflectionEnabled) =>
                  onChange((p) => ({ ...p, glass: { ...p.glass, reflectionEnabled } }))
                }
              />
              {config.glass.reflectionEnabled && (
                <>
                  <SliderRow
                    label="Intensité du reflet"
                    value={config.glass.reflectionIntensity}
                    min={0}
                    max={100}
                    unit=" %"
                    onChange={(reflectionIntensity) =>
                      onChange((p) => ({ ...p, glass: { ...p.glass, reflectionIntensity } }))
                    }
                  />
                  <SliderRow
                    label="Angle de lumière"
                    value={config.glass.reflectionAngle}
                    min={0}
                    max={360}
                    unit="°"
                    onChange={(reflectionAngle) =>
                      onChange((p) => ({ ...p, glass: { ...p.glass, reflectionAngle } }))
                    }
                  />
                </>
              )}
            </AccordionSection>
          </>
        )}

        {/* TAB 2: CALENDAR */}
        {tab === 'calendar' && (
          <>
            <AccordionSection
              title="Polices indépendantes"
              subtitle="Mois, jours, semaine et n° de semaine"
              defaultOpen
            >
              {(
                [
                  {
                    label: 'Mois (en-tête)',
                    value: (config.calendar.colors.headerFont || 'default') as FontStylePreset,
                    sample: 'Janvier',
                    onSelect: (headerFont: FontStylePreset) =>
                      onChange((p) => ({
                        ...p,
                        calendar: { ...p.calendar, colors: { ...p.calendar.colors, headerFont } },
                      })),
                  },
                  {
                    label: 'Jours (chiffres)',
                    value: (config.calendar.dates.fontFamily || 'default') as FontStylePreset,
                    sample: '24',
                    onSelect: (fontFamily: FontStylePreset) =>
                      onChange((p) => ({
                        ...p,
                        calendar: { ...p.calendar, dates: { ...p.calendar.dates, fontFamily } },
                      })),
                  },
                  {
                    label: 'Semaine (Lun, Mar…)',
                    value: (config.calendar.weekdays.fontFamily || 'default') as FontStylePreset,
                    sample: 'Lun',
                    onSelect: (fontFamily: FontStylePreset) =>
                      onChange((p) => ({
                        ...p,
                        calendar: { ...p.calendar, weekdays: { ...p.calendar.weekdays, fontFamily } },
                      })),
                  },
                  {
                    label: 'Numéros de semaine',
                    value: (config.calendar.weekNumbers.fontFamily || 'default') as FontStylePreset,
                    sample: 'S42',
                    onSelect: (fontFamily: FontStylePreset) =>
                      onChange((p) => ({
                        ...p,
                        calendar: { ...p.calendar, weekNumbers: { ...p.calendar.weekNumbers, fontFamily } },
                      })),
                  },
                ]
              ).map((group) => (
                <div key={group.label} className="space-y-1.5">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="font-medium text-slate-300">{group.label}</span>
                    <span className="text-slate-400">
                      {FONT_STYLE_OPTIONS.find((o) => o.id === group.value)?.label || 'Moderne'}
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {FONT_STYLE_OPTIONS.map((opt) => {
                      const active = group.value === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => group.onSelect(opt.id)}
                          className={`px-2 py-1 rounded-lg text-[10.5px] border transition-colors ${
                            active
                              ? 'bg-[#7da2d9]/25 border-[#7da2d9] text-white'
                              : 'bg-white/[0.04] border-white/10 text-slate-300 hover:bg-white/[0.08]'
                          }`}
                          style={{
                            fontFamily: opt.fontFamily,
                            fontStyle: opt.fontStyle,
                            fontWeight: opt.fontWeight ?? (active ? 600 : 400),
                            letterSpacing: opt.letterSpacing,
                          }}
                          title={`${opt.label} (${group.sample})`}
                        >
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </AccordionSection>

            <AccordionSection title="Dates & jour actuel" defaultOpen>
              <SegmentedRow<DateShape>
                value={config.calendar.dates.shape}
                onChange={(shape) =>
                  onChange((p) => ({ ...p, calendar: { ...p.calendar, dates: { ...p.calendar.dates, shape } } }))
                }
                options={[
                  { value: 'circle', label: 'Cercle' },
                  { value: 'square', label: 'Carré' },
                  { value: 'rounded', label: 'Arrondi' },
                  { value: 'rect', label: 'Rect.' },
                ]}
              />
              {config.calendar.dates.shape === 'rounded' && (
                <SliderRow
                  label="Arrondi des cases"
                  value={config.calendar.dates.cornerRadius}
                  min={2}
                  max={20}
                  unit=" px"
                  onChange={(cornerRadius) =>
                    onChange((p) => ({
                      ...p,
                      calendar: { ...p.calendar, dates: { ...p.calendar.dates, cornerRadius } },
                    }))
                  }
                />
              )}
              <SliderRow
                label="Taille des chiffres"
                value={config.calendar.dates.fontSize}
                min={10}
                max={16}
                unit=" px"
                onChange={(fontSize) =>
                  onChange((p) => ({ ...p, calendar: { ...p.calendar, dates: { ...p.calendar.dates, fontSize } } }))
                }
              />
              <SliderRow
                label="Espacement entre dates"
                value={config.calendar.dates.gap}
                min={0}
                max={8}
                unit=" px"
                onChange={(gap) =>
                  onChange((p) => ({ ...p, calendar: { ...p.calendar, dates: { ...p.calendar.dates, gap } } }))
                }
              />
              <ColorRow
                label="Chiffres"
                value={config.calendar.dates.textColor}
                onChange={(textColor) =>
                  onChange((p) => ({ ...p, calendar: { ...p.calendar, dates: { ...p.calendar.dates, textColor } } }))
                }
              />
              <ColorRow
                label="Week-ends"
                value={config.calendar.dates.weekendTextColor}
                onChange={(weekendTextColor) =>
                  onChange((p) => ({
                    ...p,
                    calendar: { ...p.calendar, dates: { ...p.calendar.dates, weekendTextColor } },
                  }))
                }
              />
              <ToggleRow
                label="Mettre en évidence aujourd’hui"
                checked={config.calendar.today.enabled}
                onChange={(enabled) =>
                  onChange((p) => ({ ...p, calendar: { ...p.calendar, today: { ...p.calendar.today, enabled } } }))
                }
              />
              {config.calendar.today.enabled && (
                <>
                  <ColorRow
                    label="Fond du jour actuel"
                    value={config.calendar.today.bgColor}
                    onChange={(bgColor) =>
                      onChange((p) => ({ ...p, calendar: { ...p.calendar, today: { ...p.calendar.today, bgColor } } }))
                    }
                  />
                  <ToggleRow
                    label="Halo lumineux"
                    checked={config.calendar.today.glowEnabled}
                    onChange={(glowEnabled) =>
                      onChange((p) => ({
                        ...p,
                        calendar: { ...p.calendar, today: { ...p.calendar.today, glowEnabled } },
                      }))
                    }
                  />
                </>
              )}
            </AccordionSection>

            <AccordionSection title="Indicateurs d’événements" defaultOpen={true}>
              <div className="rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2.5 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <span
                    className="w-6 h-6 rounded-full shrink-0 border border-white/30 shadow-sm"
                    style={{
                      background:
                        'conic-gradient(from 0deg, #ff3b30, #ff9500, #facc15, #22c55e, #06b6d4, #3b82f6, #a855f7, #ec4899, #ff3b30)',
                    }}
                    aria-hidden="true"
                  />
                  <div className="min-w-0">
                    <div className="text-[12px] font-semibold text-slate-100 leading-tight">
                      Pastilles multicolores
                    </div>
                    <div className="text-[10px] text-slate-400 leading-snug">
                      Couleurs aléatoires, tous agendas confondus
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={Boolean(config.calendar.indicators.randomColors)}
                  aria-label="Activer ou désactiver les pastilles multicolores"
                  onClick={() =>
                    onChange((p) => ({
                      ...p,
                      calendar: {
                        ...p.calendar,
                        indicators: {
                          ...p.calendar.indicators,
                          randomColors: !p.calendar.indicators.randomColors,
                        },
                      },
                    }))
                  }
                  className="relative shrink-0 h-8 w-[72px] rounded-full p-0.5 transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60 border"
                  style={
                    config.calendar.indicators.randomColors
                      ? {
                          background:
                            'linear-gradient(90deg, #ff3b30, #ff9500, #facc15, #22c55e, #06b6d4, #3b82f6, #a855f7, #ec4899)',
                          borderColor: 'rgba(255,255,255,0.45)',
                          boxShadow: '0 0 14px rgba(168,85,247,0.45)',
                        }
                      : {
                          backgroundColor: 'rgba(51,65,85,0.75)',
                          borderColor: 'rgba(255,255,255,0.14)',
                        }
                  }
                >
                  <span
                    className={`absolute inset-y-0 flex items-center text-[10px] font-extrabold tracking-wide transition-opacity ${
                      config.calendar.indicators.randomColors
                        ? 'left-2.5 text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.75)]'
                        : 'right-2.5 text-slate-300'
                    }`}
                  >
                    {config.calendar.indicators.randomColors ? 'ON' : 'OFF'}
                  </span>
                  <span
                    className={`block w-6 h-6 rounded-full bg-white shadow-md transition-transform duration-200 ${
                      config.calendar.indicators.randomColors ? 'translate-x-[42px]' : 'translate-x-0.5'
                    }`}
                  />
                </button>
              </div>
              <ToggleRow
                label="Points colorés"
                checked={config.calendar.indicators.showDots}
                onChange={(showDots) =>
                  onChange((p) => ({
                    ...p,
                    calendar: { ...p.calendar, indicators: { ...p.calendar.indicators, showDots } },
                  }))
                }
              />
              <ToggleRow
                label="Barres colorées"
                checked={config.calendar.indicators.showBars}
                onChange={(showBars) =>
                  onChange((p) => ({
                    ...p,
                    calendar: { ...p.calendar, indicators: { ...p.calendar.indicators, showBars } },
                  }))
                }
              />
              <SegmentedRow<IndicatorPosition>
                value={config.calendar.indicators.position}
                onChange={(position) =>
                  onChange((p) => ({
                    ...p,
                    calendar: { ...p.calendar, indicators: { ...p.calendar.indicators, position } },
                  }))
                }
                options={[
                  { value: 'bottom', label: 'Bas' },
                  { value: 'top', label: 'Haut' },
                  { value: 'side', label: 'Côté' },
                ]}
              />
              <SliderRow
                label="Taille"
                value={config.calendar.indicators.dotSize}
                min={3}
                max={7}
                unit=" px"
                onChange={(dotSize) =>
                  onChange((p) => ({
                    ...p,
                    calendar: { ...p.calendar, indicators: { ...p.calendar.indicators, dotSize } },
                  }))
                }
              />
            </AccordionSection>

            <AccordionSection title="Jours & événements particuliers">
              <ToggleRow
                label="Intitulés des jours"
                checked={config.calendar.weekdays.visible}
                onChange={(visible) =>
                  onChange((p) => ({
                    ...p,
                    calendar: { ...p.calendar, weekdays: { ...p.calendar.weekdays, visible } },
                  }))
                }
              />
              {config.calendar.weekdays.visible && (
                <>
                  <SegmentedRow<WeekdayFormat>
                    value={config.calendar.weekdays.format}
                    onChange={(format) =>
                      onChange((p) => ({
                        ...p,
                        calendar: { ...p.calendar, weekdays: { ...p.calendar.weekdays, format } },
                      }))
                    }
                    options={[
                      { value: 'short', label: 'L' },
                      { value: 'long', label: 'Lun' },
                      { value: 'full', label: 'Complet' },
                    ]}
                  />
                  <SegmentedRow<TextAlignMode>
                    value={config.calendar.weekdays.align}
                    onChange={(align) =>
                      onChange((p) => ({
                        ...p,
                        calendar: { ...p.calendar, weekdays: { ...p.calendar.weekdays, align } },
                      }))
                    }
                    options={[
                      { value: 'left', label: 'Gauche' },
                      { value: 'center', label: 'Centré' },
                      { value: 'right', label: 'Droite' },
                    ]}
                  />
                </>
              )}
              <ToggleRow
                label="Jours fériés français"
                checked={config.calendar.specialDays.showFrenchHolidays}
                onChange={(showFrenchHolidays) =>
                  onChange((p) => ({
                    ...p,
                    calendar: { ...p.calendar, specialDays: { ...p.calendar.specialDays, showFrenchHolidays } },
                  }))
                }
              />
              <ToggleRow
                label="Vacances scolaires (Zone C)"
                checked={config.calendar.specialDays.showSchoolHolidays}
                onChange={(showSchoolHolidays) =>
                  onChange((p) => ({
                    ...p,
                    calendar: { ...p.calendar, specialDays: { ...p.calendar.specialDays, showSchoolHolidays } },
                  }))
                }
              />
              <ToggleRow
                label="Anniversaires & fêtes"
                checked={config.calendar.specialDays.showBirthdays}
                onChange={(showBirthdays) =>
                  onChange((p) => ({
                    ...p,
                    calendar: { ...p.calendar, specialDays: { ...p.calendar.specialDays, showBirthdays } },
                  }))
                }
              />
              <ToggleRow
                label="Congés & absences"
                checked={config.calendar.specialDays.showLeaves}
                onChange={(showLeaves) =>
                  onChange((p) => ({
                    ...p,
                    calendar: { ...p.calendar, specialDays: { ...p.calendar.specialDays, showLeaves } },
                  }))
                }
              />
            </AccordionSection>

            <AccordionSection title="Navigation">
              <ToggleRow
                label="Flèches précédent / suivant"
                checked={config.calendar.navigation.showArrows}
                onChange={(showArrows) =>
                  onChange((p) => ({
                    ...p,
                    calendar: { ...p.calendar, navigation: { ...p.calendar.navigation, showArrows } },
                  }))
                }
              />
              <ToggleRow
                label="Sélecteur mois / année"
                checked={config.calendar.navigation.allowMonthYearPicker}
                onChange={(allowMonthYearPicker) =>
                  onChange((p) => ({
                    ...p,
                    calendar: {
                      ...p.calendar,
                      navigation: { ...p.calendar.navigation, allowMonthYearPicker },
                    },
                  }))
                }
              />
              <ToggleRow
                label="Glissement horizontal"
                checked={config.calendar.navigation.enableSwipe}
                onChange={(enableSwipe) =>
                  onChange((p) => ({
                    ...p,
                    calendar: { ...p.calendar, navigation: { ...p.calendar.navigation, enableSwipe } },
                  }))
                }
              />
            </AccordionSection>
          </>
        )}

        {/* TAB 3: FORMAT & SPACING */}
        {tab === 'layout' && (
          <>
            <AccordionSection
              title="Taille sur l’écran Android"
              subtitle={`Grille ${config.layout.gridCols} × ${config.layout.gridRows}`}
              defaultOpen
            >
              <div className="grid grid-cols-3 gap-1.5">
                {[
                  [2, 2],
                  [4, 1],
                  [4, 2],
                  [4, 3],
                  [4, 4],
                  [5, 3],
                ].map(([c, r]) => {
                  const active = config.layout.gridCols === c && config.layout.gridRows === r;
                  return (
                    <button
                      key={`${c}x${r}`}
                      type="button"
                      onClick={() =>
                        onChange((p) => ({ ...p, layout: { ...p.layout, gridCols: c, gridRows: r } }))
                      }
                      className={`py-2 rounded-xl text-xs font-medium tabular-nums border transition-all active:scale-95 ${
                        active
                          ? 'bg-[#7da2d9] text-slate-950 border-[#7da2d9] shadow-[0_0_12px_rgba(125,162,217,0.3)]'
                          : 'bg-[#0b0e14] text-slate-300 border-white/[0.08] hover:border-white/20 hover:text-white'
                      }`}
                    >
                      {c} × {r}
                    </button>
                  );
                })}
              </div>
              <SliderRow
                label="Largeur (colonnes)"
                value={config.layout.gridCols}
                min={2}
                max={5}
                onChange={(gridCols) => onChange((p) => ({ ...p, layout: { ...p.layout, gridCols } }))}
              />
              <SliderRow
                label="Hauteur (lignes)"
                value={config.layout.gridRows}
                min={1}
                max={5}
                onChange={(gridRows) => onChange((p) => ({ ...p, layout: { ...p.layout, gridRows } }))}
              />
            </AccordionSection>

            <AccordionSection
              title="Marges & espacements"
              defaultOpen
              action={
                <button
                  type="button"
                  onClick={() =>
                    onChange((p) => ({
                      ...p,
                      layout: {
                        ...p.layout,
                        spacing: { ...p.layout.spacing, paddingLinked: !p.layout.spacing.paddingLinked },
                      },
                    }))
                  }
                  className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-300 hover:text-white px-2 py-1 rounded-lg bg-white/[0.05] hover:bg-white/[0.1] active:scale-95 transition-all"
                >
                  {config.layout.spacing.paddingLinked ? (
                    <>
                      <Link2 className="w-3 h-3 text-[#7da2d9]" />
                      Liées
                    </>
                  ) : (
                    <>
                      <Unlink2 className="w-3 h-3" />
                      Déliées
                    </>
                  )}
                </button>
              }
            >
              <SliderRow
                label="Marge extérieure"
                value={config.layout.spacing.outerMargin}
                min={0}
                max={20}
                unit=" px"
                onChange={(outerMargin) =>
                  onChange((p) => ({ ...p, layout: { ...p.layout, spacing: { ...p.layout.spacing, outerMargin } } }))
                }
              />
              {config.layout.spacing.paddingLinked ? (
                <SliderRow
                  label="Marges intérieures (4 côtés)"
                  value={config.layout.spacing.paddingTop}
                  min={4}
                  max={28}
                  unit=" px"
                  onChange={(val) => setPadding('paddingTop', val)}
                />
              ) : (
                <div className="grid grid-cols-2 gap-3">
                  <SliderRow
                    label="Haut"
                    value={config.layout.spacing.paddingTop}
                    min={4}
                    max={28}
                    unit=" px"
                    onChange={(v) => setPadding('paddingTop', v)}
                  />
                  <SliderRow
                    label="Bas"
                    value={config.layout.spacing.paddingBottom}
                    min={4}
                    max={28}
                    unit=" px"
                    onChange={(v) => setPadding('paddingBottom', v)}
                  />
                  <SliderRow
                    label="Gauche"
                    value={config.layout.spacing.paddingLeft}
                    min={4}
                    max={28}
                    unit=" px"
                    onChange={(v) => setPadding('paddingLeft', v)}
                  />
                  <SliderRow
                    label="Droite"
                    value={config.layout.spacing.paddingRight}
                    min={4}
                    max={28}
                    unit=" px"
                    onChange={(v) => setPadding('paddingRight', v)}
                  />
                </div>
              )}
              <SliderRow
                label="Espacement entre blocs"
                value={config.layout.spacing.elementGap}
                min={2}
                max={20}
                unit=" px"
                onChange={(elementGap) =>
                  onChange((p) => ({ ...p, layout: { ...p.layout, spacing: { ...p.layout.spacing, elementGap } } }))
                }
              />
              <SliderRow
                label="Colonne semaine"
                value={config.layout.spacing.weekColWidth}
                min={18}
                max={38}
                unit=" px"
                onChange={(weekColWidth) =>
                  onChange((p) => ({
                    ...p,
                    layout: { ...p.layout, spacing: { ...p.layout.spacing, weekColWidth } },
                  }))
                }
              />
              <SliderRow
                label="Hauteur max des lignes"
                value={config.layout.spacing.rowHeight}
                min={22}
                max={52}
                unit=" px"
                onChange={(rowHeight) =>
                  onChange((p) => ({ ...p, layout: { ...p.layout, spacing: { ...p.layout.spacing, rowHeight } } }))
                }
              />
              <ToggleRow
                label="Compenser le padding launcher"
                description="Rapproche le verre des bords Android"
                checked={config.layout.spacing.launcherPaddingCompensate}
                onChange={(launcherPaddingCompensate) =>
                  onChange((p) => ({
                    ...p,
                    layout: { ...p.layout, spacing: { ...p.layout.spacing, launcherPaddingCompensate } },
                  }))
                }
              />
            </AccordionSection>

            <AccordionSection title="Ordre des blocs">
              <div className="space-y-1.5">
                {config.layout.contentOrder
                  .filter((id) => id !== 'events')
                  .map((blockId, idx, list) => (
                    <div
                      key={blockId}
                      className="flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg bg-[#0b0e14] border border-white/[0.06]"
                    >
                      <label className="flex items-center gap-2 min-w-0 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={config.layout.visibleBlocks[blockId]}
                          onChange={(e) =>
                            onChange((p) => ({
                              ...p,
                              layout: {
                                ...p.layout,
                                visibleBlocks: { ...p.layout.visibleBlocks, [blockId]: e.target.checked },
                              },
                            }))
                          }
                          className="rounded border-white/20 bg-white/5 text-[#7da2d9] focus:ring-[#7da2d9]"
                        />
                        <span className="text-xs font-medium text-slate-200 truncate">
                          {BLOCK_LABELS[blockId]}
                        </span>
                      </label>
                      <div className="flex items-center gap-0.5 shrink-0">
                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={() =>
                            onChange((p) => ({
                              ...p,
                              layout: {
                                ...p.layout,
                                contentOrder: moveItem(p.layout.contentOrder, p.layout.contentOrder.indexOf(blockId), -1),
                              },
                            }))
                          }
                          className="p-1 rounded text-slate-400 hover:bg-white/10 hover:text-white disabled:opacity-25 active:scale-90 transition-all"
                        >
                          <ArrowUp className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={idx === list.length - 1}
                          onClick={() =>
                            onChange((p) => ({
                              ...p,
                              layout: {
                                ...p.layout,
                                contentOrder: moveItem(p.layout.contentOrder, p.layout.contentOrder.indexOf(blockId), 1),
                              },
                            }))
                          }
                          className="p-1 rounded text-slate-400 hover:bg-white/10 hover:text-white disabled:opacity-25 active:scale-90 transition-all"
                        >
                          <ArrowDown className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
              </div>
            </AccordionSection>
          </>
        )}

        {/* TAB 4: GOOGLE SYNC & DATA */}
        {tab === 'sync' && (
          <>
            <AccordionSection
              title="Notifications & alertes"
              subtitle={notificationSummary}
              defaultOpen
            >
              <ToggleRow
                label="Activer les notifications"
                description="Recevoir une alerte avant vos événements"
                checked={notificationsEnabled}
                onChange={(val) =>
                  onChange((p) => ({ ...p, sources: { ...p.sources, notificationsEnabled: val } }))
                }
              />

              {notificationsEnabled && (
                <>
                  <div className="space-y-2 pt-1">
                    <span className="block text-xs text-slate-300">
                      Quand déclencher l’alerte (choix multiple)
                    </span>
                    <div className="grid grid-cols-2 gap-1.5">
                      {NOTIFICATION_OFFSETS.map((opt) => {
                        const active = notificationMinutes.includes(opt.value);
                        return (
                          <button
                            key={opt.value}
                            type="button"
                            onClick={() => toggleNotificationOffset(opt.value)}
                            className={`flex items-center justify-between gap-1.5 px-2.5 py-2 rounded-xl border text-left text-[11px] font-medium transition-all active:scale-[0.97] ${
                              active
                                ? 'bg-[#7da2d9]/18 border-[#7da2d9] text-white shadow-[0_0_12px_rgba(125,162,217,0.16)]'
                                : 'bg-[#0b0e14] border-white/[0.08] text-slate-300 hover:border-white/20 hover:bg-white/[0.04]'
                            }`}
                          >
                            <span className="truncate">{opt.label}</span>
                            {active && <Check className="w-3 h-3 text-[#7da2d9] shrink-0" />}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <span className="block text-xs text-slate-300">Rappel journées entières</span>
                    <SegmentedRow
                      value={String(notifyAllDayHour)}
                      onChange={(v) =>
                        onChange((p) => ({
                          ...p,
                          sources: { ...p.sources, notifyAllDayHour: Number(v) },
                        }))
                      }
                      options={[
                        { value: '8', label: '08:00' },
                        { value: '9', label: '09:00' },
                        { value: '10', label: '10:00' },
                        { value: '18', label: '18:00' },
                      ]}
                    />
                  </div>

                  <ToggleRow
                    label="Son d’alerte"
                    description="Joue la sonnerie de notification par défaut"
                    checked={notificationsSound}
                    onChange={(val) =>
                      onChange((p) => ({ ...p, sources: { ...p.sources, notificationsSound: val } }))
                    }
                  />

                  <button
                    type="button"
                    onClick={handleTestNotification}
                    className="w-full py-2 px-3 rounded-xl bg-white/[0.06] hover:bg-white/[0.11] border border-white/[0.09] text-xs font-medium text-slate-100 inline-flex items-center justify-center gap-1.5 transition-all active:scale-[0.98]"
                  >
                    <Bell className="w-3.5 h-3.5 text-[#8db3ea]" />
                    Tester la notification
                  </button>

                  {notifToast && (
                    <div className="px-3 py-2 rounded-xl bg-[#7da2d9]/14 border border-[#7da2d9]/35 text-[11px] text-[#cfe0fa]">
                      {notifToast}
                    </div>
                  )}
                </>
              )}
            </AccordionSection>

            <AccordionSection
              title="Fréquence de synchronisation"
              subtitle={`Google Agenda · ${currentSyncLabel}`}
              defaultOpen
            >
              <div className="grid grid-cols-2 gap-2">
                {SYNC_INTERVALS.map((opt) => {
                  const active = currentSyncInterval === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() =>
                        onChange((p) => ({
                          ...p,
                          sources: { ...p.sources, syncIntervalMinutes: opt.value },
                        }))
                      }
                      className={`group flex flex-col items-start px-3 py-2.5 rounded-xl border text-left transition-all duration-150 active:scale-[0.97] ${
                        active
                          ? 'bg-[#7da2d9]/18 border-[#7da2d9] text-white shadow-[0_0_16px_rgba(125,162,217,0.18)]'
                          : 'bg-[#0b0e14] border-white/[0.08] text-slate-300 hover:border-white/20 hover:bg-white/[0.04]'
                      }`}
                    >
                      <div className="w-full flex items-center justify-between gap-1">
                        <span className="text-xs font-semibold">{opt.label}</span>
                        {active && <Check className="w-3.5 h-3.5 text-[#7da2d9] shrink-0" />}
                      </div>
                      <span className={`text-[10px] mt-0.5 ${active ? 'text-slate-200/80' : 'text-slate-500'}`}>
                        {opt.hint}
                      </span>
                    </button>
                  );
                })}
              </div>

              <ToggleRow
                label="Synchroniser uniquement en Wi-Fi"
                description="Préserve les données mobiles sur Android"
                checked={config.sources.syncOnlyOnWifi ?? false}
                onChange={(syncOnlyOnWifi) =>
                  onChange((p) => ({ ...p, sources: { ...p.sources, syncOnlyOnWifi } }))
                }
              />

              <div className="flex items-center justify-between gap-2 pt-1">
                <span className="inline-flex items-center gap-1.5 text-[11px] text-slate-400 tabular-nums">
                  <Clock className="w-3.5 h-3.5 shrink-0" />
                  {lastSyncText}
                </span>
                <button
                  type="button"
                  onClick={handleManualSync}
                  disabled={syncing}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#7da2d9] text-slate-950 text-xs font-semibold hover:bg-[#93b4e4] transition-all active:scale-95 disabled:opacity-70 whitespace-nowrap shrink-0"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${syncing ? 'animate-spin' : ''}`} />
                  {syncing ? 'Synchro…' : 'Synchroniser'}
                </button>
              </div>
            </AccordionSection>

            <AccordionSection title="Agendas Google & sources" defaultOpen>
              <div className="space-y-2">
                {CALENDAR_SOURCES.map((src) => {
                  const enabled = config.sources.enabledCalendarIds.includes(src.id);
                  return (
                    <button
                      key={src.id}
                      type="button"
                      onClick={() =>
                        onChange((p) => ({
                          ...p,
                          sources: {
                            ...p.sources,
                            enabledCalendarIds: enabled
                              ? p.sources.enabledCalendarIds.filter((id) => id !== src.id)
                              : [...p.sources.enabledCalendarIds, src.id],
                          },
                        }))
                      }
                      className={`w-full flex items-center justify-between gap-2.5 px-3 py-2 rounded-xl border text-left transition-all active:scale-[0.98] ${
                        enabled
                          ? 'bg-white/[0.05] border-white/[0.12]'
                          : 'bg-[#0b0e14] border-white/[0.05] opacity-60 hover:opacity-90'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span
                          className="w-2.5 h-2.5 rounded-full shrink-0"
                          style={{ backgroundColor: src.color }}
                        />
                        <div className="min-w-0">
                          <span className="block text-xs font-medium text-slate-100 truncate">
                            {src.name}
                          </span>
                          <span className="block text-[10px] text-slate-400">{src.account}</span>
                        </div>
                      </div>
                      <span
                        className={`w-4 h-4 rounded-md flex items-center justify-center shrink-0 transition-colors ${
                          enabled ? 'bg-[#7da2d9] text-slate-950' : 'border border-white/25'
                        }`}
                      >
                        {enabled && <Check className="w-3 h-3 stroke-[3]" />}
                      </span>
                    </button>
                  );
                })}
              </div>
            </AccordionSection>

            <AccordionSection title="Filtres & bulle du jour">
              <div className="space-y-1.5">
                <span className="text-xs text-slate-300">Horizon des événements</span>
                <SegmentedRow
                  value={String(config.sources.horizonDays)}
                  onChange={(v) =>
                    onChange((p) => ({ ...p, sources: { ...p.sources, horizonDays: Number(v) } }))
                  }
                  options={[
                    { value: '1', label: 'Jour' },
                    { value: '7', label: '7 j' },
                    { value: '14', label: '14 j' },
                    { value: '30', label: '30 j' },
                  ]}
                />
              </div>
              <ToggleRow
                label="Inclure « journée entière »"
                checked={config.sources.showAllDay}
                onChange={(showAllDay) =>
                  onChange((p) => ({ ...p, sources: { ...p.sources, showAllDay } }))
                }
              />
              <ToggleRow
                label="Inclure événements refusés"
                checked={config.sources.showDeclined}
                onChange={(showDeclined) =>
                  onChange((p) => ({ ...p, sources: { ...p.sources, showDeclined } }))
                }
              />
              <SegmentedRow
                value={config.sources.fields.timeFormat}
                onChange={(timeFormat) =>
                  onChange((p) => ({
                    ...p,
                    sources: { ...p.sources, fields: { ...p.sources.fields, timeFormat } },
                  }))
                }
                options={[
                  { value: '24h', label: 'Format 24 h' },
                  { value: '12h', label: 'Format 12 h' },
                ]}
              />
              <div className="space-y-1">
                <label className="text-xs text-slate-300" htmlFor="keyword-filter">
                  Filtrer par mot-clé
                </label>
                <input
                  id="keyword-filter"
                  type="text"
                  value={config.sources.keywordFilter}
                  onChange={(e) =>
                    onChange((p) => ({ ...p, sources: { ...p.sources, keywordFilter: e.target.value } }))
                  }
                  placeholder="Ex. réunion, Lyon, anniversaire…"
                  className="w-full px-3 py-2 text-xs text-slate-100 placeholder:text-slate-500 rounded-xl bg-[#0b0e14] border border-white/[0.08] focus:outline-none focus:border-[#7da2d9]/60"
                />
              </div>
              <div className="space-y-1.5 pt-1">
                <span className="text-xs text-slate-300">Champs affichés dans la bulle</span>
                <div className="space-y-1">
                  {config.sources.fields.order.map((fid, idx) => (
                    <div
                      key={fid}
                      className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-[#0b0e14] border border-white/[0.06]"
                    >
                      <label className="flex items-center gap-2 cursor-pointer min-w-0">
                        <input
                          type="checkbox"
                          checked={config.sources.fields.visible[fid]}
                          onChange={(e) =>
                            onChange((p) => ({
                              ...p,
                              sources: {
                                ...p.sources,
                                fields: {
                                  ...p.sources.fields,
                                  visible: { ...p.sources.fields.visible, [fid]: e.target.checked },
                                },
                              },
                            }))
                          }
                          className="rounded border-white/20 bg-white/5 text-[#7da2d9]"
                        />
                        <span className="text-xs text-slate-200 truncate">{FIELD_LABELS[fid]}</span>
                      </label>
                      <div className="flex items-center gap-0.5 shrink-0">
                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={() =>
                            onChange((p) => ({
                              ...p,
                              sources: {
                                ...p.sources,
                                fields: { ...p.sources.fields, order: moveItem(p.sources.fields.order, idx, -1) },
                              },
                            }))
                          }
                          className="p-1 rounded text-slate-400 hover:bg-white/10 hover:text-white disabled:opacity-25"
                        >
                          <ArrowUp className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          disabled={idx === config.sources.fields.order.length - 1}
                          onClick={() =>
                            onChange((p) => ({
                              ...p,
                              sources: {
                                ...p.sources,
                                fields: { ...p.sources.fields, order: moveItem(p.sources.fields.order, idx, 1) },
                              },
                            }))
                          }
                          className="p-1 rounded text-slate-400 hover:bg-white/10 hover:text-white disabled:opacity-25"
                        >
                          <ArrowDown className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </AccordionSection>

            <AccordionSection title="Tâches & rappels">
              <ToggleRow
                label="Activer les tâches"
                checked={config.sources.tasksEnabled}
                onChange={(tasksEnabled) => onChange((p) => ({ ...p, sources: { ...p.sources, tasksEnabled } }))}
              />
              {config.sources.tasksEnabled && (
                <>
                  <SegmentedRow<TasksDisplayMode>
                    value={config.sources.tasksMode}
                    onChange={(tasksMode) => onChange((p) => ({ ...p, sources: { ...p.sources, tasksMode } }))}
                    options={[
                      { value: 'section', label: 'Section' },
                      { value: 'inline', label: 'Intégré' },
                      { value: 'only', label: 'Seules' },
                    ]}
                  />
                  <ToggleRow
                    label="Masquer tâches terminées"
                    checked={config.sources.hideCompletedTasks}
                    onChange={(hideCompletedTasks) =>
                      onChange((p) => ({ ...p, sources: { ...p.sources, hideCompletedTasks } }))
                    }
                  />
                </>
              )}
            </AccordionSection>
          </>
        )}

        {/* TAB 5: PRESETS & EXPORT */}
        {tab === 'presets' && (
          <>
            <AccordionSection title="Thèmes prêts à l’emploi" defaultOpen>
              <div className="space-y-2">
                {PRESET_CONFIGS.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => onChange((prev) => preset.apply(prev))}
                    className="w-full flex items-center gap-3 text-left px-3 py-2.5 rounded-xl bg-[#0b0e14] border border-white/[0.08] hover:border-[#7da2d9]/50 hover:bg-white/[0.04] transition-all active:scale-[0.98]"
                  >
                    <span
                      className="w-8 h-8 rounded-xl shrink-0 border border-white/15 flex items-center justify-center shadow-inner"
                      style={{
                        background: `linear-gradient(135deg, ${preset.swatchA} 0%, ${preset.swatchB} 100%)`,
                      }}
                    >
                      <span
                        className="w-3 h-3 rounded-full ring-1 ring-white/40"
                        style={{ backgroundColor: preset.accent }}
                      />
                    </span>
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-slate-100">{preset.label}</div>
                      <div className="text-[11px] text-slate-400 mt-0.5">{preset.description}</div>
                    </div>
                  </button>
                ))}
              </div>
            </AccordionSection>

            <AccordionSection title="Mes palettes sauvegardées" defaultOpen>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={paletteName}
                  onChange={(e) => setPaletteName(e.target.value)}
                  placeholder="Nom de la palette…"
                  className="flex-1 min-w-0 px-3 py-2 text-xs text-slate-100 placeholder:text-slate-500 rounded-xl bg-[#0b0e14] border border-white/[0.08] focus:outline-none focus:border-[#7da2d9]/60"
                />
                <button
                  type="button"
                  onClick={() => {
                    onSavePalette(paletteName.trim() || `Palette ${savedPalettes.length + 1}`);
                    setPaletteName('');
                  }}
                  className="px-3 py-2 rounded-xl bg-[#7da2d9] text-slate-950 text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-[#93b4e4] transition-all active:scale-95 shrink-0"
                >
                  <BookmarkPlus className="w-3.5 h-3.5" />
                  Sauver
                </button>
              </div>
              <div className="space-y-1.5">
                {savedPalettes.map((pal) => (
                  <div
                    key={pal.id}
                    className="flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl bg-[#0b0e14] border border-white/[0.07] hover:border-white/20 transition-colors"
                  >
                    <button
                      type="button"
                      onClick={() => onApplyPalette(pal)}
                      className="flex items-center gap-2.5 min-w-0 flex-1 text-left active:scale-[0.98] transition-transform"
                    >
                      <div className="flex -space-x-1 shrink-0">
                        <span
                          className="w-4 h-4 rounded-full border border-[#0b0e14]"
                          style={{ backgroundColor: pal.tintColor }}
                        />
                        <span
                          className="w-4 h-4 rounded-full border border-[#0b0e14]"
                          style={{ backgroundColor: pal.tintColorEnd }}
                        />
                        <span
                          className="w-4 h-4 rounded-full border border-[#0b0e14]"
                          style={{ backgroundColor: pal.todayColor }}
                        />
                      </div>
                      <span className="text-xs font-medium text-slate-100 truncate">{pal.name}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeletePalette(pal.id)}
                      className="p-1.5 text-slate-500 hover:text-rose-400 rounded-lg hover:bg-rose-500/10 transition-colors active:scale-90"
                      aria-label={`Supprimer ${pal.name}`}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </AccordionSection>

            <AccordionSection title="Synchronisation JSON Android" defaultOpen>
              <p className="text-[11px] leading-relaxed text-slate-400">
                Exportez ce réglage au format{' '}
                <span className="font-mono text-slate-200">widget_config.json</span> pour l’appliquer
                directement dans l’application Android.
              </p>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={onExportJson}
                  className="py-2 px-3 rounded-xl bg-[#7da2d9] text-slate-950 text-xs font-semibold inline-flex items-center justify-center gap-1.5 hover:bg-[#93b4e4] transition-all active:scale-95"
                >
                  <Download className="w-3.5 h-3.5" />
                  Exporter
                </button>
                <label className="py-2 px-3 rounded-xl border border-white/[0.1] bg-white/[0.05] text-slate-200 text-xs font-medium inline-flex items-center justify-center gap-1.5 hover:bg-white/[0.1] transition-all active:scale-95 cursor-pointer">
                  <Upload className="w-3.5 h-3.5" />
                  Importer
                  <input type="file" accept="application/json" onChange={handleImportFile} className="hidden" />
                </label>
              </div>
              {importStatus && <p className="text-[11px] font-medium text-emerald-400">{importStatus}</p>}
            </AccordionSection>
          </>
        )}
      </div>

      <PhotoCropModal
        open={cropModalOpen}
        initialImage={config.glass.bgImage}
        initialOpacity={config.glass.bgImageOpacity ?? 65}
        aspectWidth={Math.max(2, config.layout.gridCols) * 66}
        aspectHeight={Math.max(1, config.layout.gridRows) * 92}
        cornerRadius={config.glass.cornerRadius}
        onClose={() => setCropModalOpen(false)}
        onSave={(dataUrl, opacity, luminance) =>
          onChange((p) => ({
            ...p,
            glass: {
              ...p.glass,
              bgImage: dataUrl,
              bgImageOpacity: opacity,
              bgImageLuminance: luminance,
            },
          }))
        }
        onRemove={() =>
          onChange((p) => ({
            ...p,
            glass: { ...p.glass, bgImage: undefined },
          }))
        }
      />
    </aside>
  );
};
