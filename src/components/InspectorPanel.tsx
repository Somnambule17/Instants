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
} from 'lucide-react';
import {
  BlurPreset,
  BorderStyleMode,
  CalendarViewMode,
  ContentBlockId,
  DateShape,
  EventFieldId,
  GlassStyle,
  IndicatorPosition,
  SavedPalette,
  ShadowPosition,
  TasksDisplayMode,
  TextAlignMode,
  WallpaperOption,
  WeekNumberPosition,
  WeekNumberStyle,
  WeekdayFormat,
  WidgetConfig,
} from '../types/widgetConfig';
import {
  BLUR_PRESET_VALUES,
  CALENDAR_SOURCES,
  PRESET_CONFIGS,
  createDefaultWidgetConfig,
} from '../data/calendarData';

type InspectorTab = 'glass' | 'calendar' | 'layout' | 'data' | 'presets';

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

const Section: React.FC<{ title: string; children: React.ReactNode; action?: React.ReactNode }> = ({
  title,
  children,
  action,
}) => (
  <div className="py-4 border-b border-slate-200 last:border-b-0 space-y-3">
    <div className="flex items-center justify-between gap-2">
      <h3 className="text-[13px] font-semibold text-slate-900 tracking-tight">{title}</h3>
      {action}
    </div>
    <div className="space-y-3">{children}</div>
  </div>
);

const SliderRow: React.FC<{
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  unit?: string;
  onChange: (value: number) => void;
}> = ({ label, value, min, max, step = 1, unit = '', onChange }) => (
  <div className="space-y-1.5">
    <div className="flex items-center justify-between text-xs">
      <span className="text-slate-600">{label}</span>
      <span className="font-mono text-[11px] text-slate-900 tabular-nums">
        {value}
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
  <label className="flex items-center justify-between gap-3 cursor-pointer">
    <div className="min-w-0">
      <span className="block text-xs font-medium text-slate-700">{label}</span>
      {description && <span className="block text-[11px] text-slate-500">{description}</span>}
    </div>
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className={`relative w-9 h-5 rounded-full transition-colors shrink-0 ${
        checked ? 'bg-slate-900' : 'bg-slate-200'
      }`}
    >
      <span
        className={`absolute top-0.5 left-0.5 w-4 h-4 rounded-full bg-white shadow-xs transition-transform ${
          checked ? 'translate-x-4' : 'translate-x-0'
        }`}
      />
    </button>
  </label>
);

const ColorRow: React.FC<{
  label: string;
  value: string;
  onChange: (value: string) => void;
}> = ({ label, value, onChange }) => {
  const safeHex = value.startsWith('#') && (value.length === 7 || value.length === 4) ? value : '#ffffff';
  return (
    <div className="flex items-center justify-between gap-3">
      <span className="text-xs text-slate-600">{label}</span>
      <div className="flex items-center gap-2">
        <span className="font-mono text-[11px] text-slate-500 tabular-nums uppercase">{value.slice(0, 12)}</span>
        <input
          type="color"
          value={safeHex}
          onChange={(e) => onChange(e.target.value)}
          className="w-7 h-7 rounded-md border border-slate-200 bg-white cursor-pointer p-0.5"
        />
      </div>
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
    <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
      {options.map((opt) => (
        <button
          key={opt.value}
          type="button"
          onClick={() => onChange(opt.value)}
          className={`flex-1 px-2 py-1.5 text-[11px] font-medium rounded-md transition-colors whitespace-nowrap ${
            opt.value === value
              ? 'bg-white text-slate-900 shadow-xs'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          {opt.label}
        </button>
      ))}
    </div>
  );
}

const BLOCK_LABELS: Record<ContentBlockId, string> = {
  header: 'En-tête & navigation',
  calendar: 'Grille calendrier',
  events: 'Liste d’événements',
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

  const moveItem = <T,>(arr: T[], idx: number, dir: -1 | 1): T[] => {
    const target = idx + dir;
    if (target < 0 || target >= arr.length) return arr;
    const copy = [...arr];
    [copy[idx], copy[target]] = [copy[target], copy[idx]];
    return copy;
  };

  const setPadding = (side: 'paddingTop' | 'paddingRight' | 'paddingBottom' | 'paddingLeft', val: number) => {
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

  const tabs: Array<{ id: InspectorTab; label: string }> = [
    { id: 'glass', label: 'Verre' },
    { id: 'calendar', label: 'Calendrier' },
    { id: 'layout', label: 'Format' },
    { id: 'data', label: 'Données' },
    { id: 'presets', label: 'Modèles' },
  ];

  return (
    <aside className="w-full lg:w-[390px] xl:w-[410px] shrink-0 bg-white border-t lg:border-t-0 lg:border-l border-slate-200 flex flex-col min-h-0">
      {/* Widget name editor & tab navigation */}
      <div className="px-4 pt-3.5 pb-2 border-b border-slate-200 space-y-3 shrink-0">
        <div className="flex items-center justify-between gap-2">
          <input
            type="text"
            value={config.name}
            onChange={(e) => onChange((prev) => ({ ...prev, name: e.target.value }))}
            aria-label="Nom du widget"
            className="font-display text-sm font-semibold text-slate-900 bg-transparent border border-transparent hover:border-slate-200 focus:border-slate-400 focus:outline-none rounded-md px-1.5 py-0.5 -ml-1.5 flex-1 min-w-0"
          />
          <button
            type="button"
            onClick={() => onChange(() => createDefaultWidgetConfig(config.id, config.name))}
            title="Réinitialiser ce widget"
            className="inline-flex items-center gap-1 text-[11px] text-slate-500 hover:text-slate-900 px-2 py-1 rounded-md hover:bg-slate-100 transition-colors whitespace-nowrap shrink-0"
          >
            <RotateCcw className="w-3 h-3" />
            Réinit.
          </button>
        </div>

        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
          {tabs.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`flex-1 py-1.5 px-1.5 text-[11px] font-medium rounded-md transition-colors whitespace-nowrap ${
                tab === t.id
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {/* Scrollable tab body */}
      <div className="flex-1 overflow-y-auto px-4 inspector-scroll">
        {/* TAB 1: LIQUID GLASS */}
        {tab === 'glass' && (
          <>
            <Section title="Transparence & flou">
              <SliderRow
                label="Opacité du fond"
                value={config.glass.opacity}
                min={0}
                max={100}
                unit=" %"
                onChange={(opacity) => onChange((p) => ({ ...p, glass: { ...p.glass, opacity } }))}
              />
              <div className="space-y-1.5">
                <span className="text-xs text-slate-600">Niveau de flou</span>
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
                label="Intensité précise du flou"
                value={config.glass.blurRadius}
                min={0}
                max={40}
                unit=" px"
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
            </Section>

            <Section title="Style & couleurs du verre">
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
                label={config.glass.colorMode === 'gradient' ? 'Couleur de départ' : 'Couleur de teinte'}
                value={config.glass.tintColor}
                onChange={(tintColor) => onChange((p) => ({ ...p, glass: { ...p.glass, tintColor } }))}
              />
              {config.glass.colorMode === 'gradient' && (
                <>
                  <ColorRow
                    label="Couleur de fin"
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
                label="Intensité de la teinte"
                value={config.glass.tintIntensity}
                min={0}
                max={100}
                unit=" %"
                onChange={(tintIntensity) => onChange((p) => ({ ...p, glass: { ...p.glass, tintIntensity } }))}
              />
              <button
                type="button"
                onClick={applyWallpaperPalette}
                className="w-full py-1.5 px-3 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors"
              >
                Inspirer les couleurs du fond d’écran actuel
              </button>
            </Section>

            <Section title="Bordures & effet irisé">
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
                          { value: 'glow', label: 'Lumineuse' },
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
            </Section>

            <Section title="Ombres & reflets">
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
            </Section>
          </>
        )}

        {/* TAB 2: CALENDAR */}
        {tab === 'calendar' && (
          <>
            <Section title="Mode d’affichage">
              <SegmentedRow<CalendarViewMode>
                value={config.calendar.viewMode}
                onChange={(viewMode) => onChange((p) => ({ ...p, calendar: { ...p.calendar, viewMode } }))}
                options={[
                  { value: 'month', label: 'Mensuel' },
                  { value: 'week', label: 'Hebdo' },
                  { value: 'day', label: 'Jour' },
                  { value: 'combined', label: 'Combiné' },
                ]}
              />
            </Section>

            <Section title="Apparence des dates">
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
                label="Couleur des chiffres"
                value={config.calendar.dates.textColor}
                onChange={(textColor) =>
                  onChange((p) => ({ ...p, calendar: { ...p.calendar, dates: { ...p.calendar.dates, textColor } } }))
                }
              />
              <ColorRow
                label="Couleur week-ends"
                value={config.calendar.dates.weekendTextColor}
                onChange={(weekendTextColor) =>
                  onChange((p) => ({
                    ...p,
                    calendar: { ...p.calendar, dates: { ...p.calendar.dates, weekendTextColor } },
                  }))
                }
              />
              <ToggleRow
                label="Contour autour des jours"
                checked={config.calendar.dates.borderEnabled}
                onChange={(borderEnabled) =>
                  onChange((p) => ({
                    ...p,
                    calendar: { ...p.calendar, dates: { ...p.calendar.dates, borderEnabled } },
                  }))
                }
              />
              <ToggleRow
                label="Contour des jours avec événements"
                checked={config.calendar.dates.eventDayBorderEnabled}
                onChange={(eventDayBorderEnabled) =>
                  onChange((p) => ({
                    ...p,
                    calendar: { ...p.calendar, dates: { ...p.calendar.dates, eventDayBorderEnabled } },
                  }))
                }
              />
            </Section>

            <Section title="Jour actuel">
              <ToggleRow
                label="Mettre en évidence aujourd’hui"
                checked={config.calendar.today.enabled}
                onChange={(enabled) =>
                  onChange((p) => ({ ...p, calendar: { ...p.calendar, today: { ...p.calendar.today, enabled } } }))
                }
              />
              {config.calendar.today.enabled && (
                <>
                  <SegmentedRow<DateShape>
                    value={config.calendar.today.shape}
                    onChange={(shape) =>
                      onChange((p) => ({ ...p, calendar: { ...p.calendar, today: { ...p.calendar.today, shape } } }))
                    }
                    options={[
                      { value: 'circle', label: 'Cercle' },
                      { value: 'square', label: 'Carré' },
                      { value: 'rounded', label: 'Arrondi' },
                      { value: 'rect', label: 'Rect.' },
                    ]}
                  />
                  <ColorRow
                    label="Fond"
                    value={config.calendar.today.bgColor}
                    onChange={(bgColor) =>
                      onChange((p) => ({ ...p, calendar: { ...p.calendar, today: { ...p.calendar.today, bgColor } } }))
                    }
                  />
                  <ColorRow
                    label="Chiffre"
                    value={config.calendar.today.textColor}
                    onChange={(textColor) =>
                      onChange((p) => ({
                        ...p,
                        calendar: { ...p.calendar, today: { ...p.calendar.today, textColor } },
                      }))
                    }
                  />
                  <ToggleRow
                    label="Effet lumineux"
                    checked={config.calendar.today.glowEnabled}
                    onChange={(glowEnabled) =>
                      onChange((p) => ({
                        ...p,
                        calendar: { ...p.calendar, today: { ...p.calendar.today, glowEnabled } },
                      }))
                    }
                  />
                  {config.calendar.today.glowEnabled && (
                    <SliderRow
                      label="Intensité du halo"
                      value={config.calendar.today.glowIntensity}
                      min={0}
                      max={100}
                      unit=" %"
                      onChange={(glowIntensity) =>
                        onChange((p) => ({
                          ...p,
                          calendar: { ...p.calendar, today: { ...p.calendar.today, glowIntensity } },
                        }))
                      }
                    />
                  )}
                  <SliderRow
                    label="Échelle"
                    value={config.calendar.today.sizeScale}
                    min={80}
                    max={118}
                    unit=" %"
                    onChange={(sizeScale) =>
                      onChange((p) => ({
                        ...p,
                        calendar: { ...p.calendar, today: { ...p.calendar.today, sizeScale } },
                      }))
                    }
                  />
                </>
              )}
            </Section>

            <Section title="Indicateurs d’événements">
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
              <ToggleRow
                label="Nom d’événement dans la case"
                checked={config.calendar.indicators.showNames}
                onChange={(showNames) =>
                  onChange((p) => ({
                    ...p,
                    calendar: { ...p.calendar, indicators: { ...p.calendar.indicators, showNames } },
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
                label="Taille des indicateurs"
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
            </Section>

            <Section title="Jours de la semaine">
              <ToggleRow
                label="Afficher les intitulés"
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
                      { value: 'short', label: 'Court (L)' },
                      { value: 'long', label: 'Moyen (Lun)' },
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
                  <SliderRow
                    label="Taille du texte"
                    value={config.calendar.weekdays.fontSize}
                    min={8}
                    max={13}
                    unit=" px"
                    onChange={(fontSize) =>
                      onChange((p) => ({
                        ...p,
                        calendar: { ...p.calendar, weekdays: { ...p.calendar.weekdays, fontSize } },
                      }))
                    }
                  />
                  <SliderRow
                    label="Espacement lettres"
                    value={config.calendar.weekdays.letterSpacing}
                    min={0}
                    max={3}
                    step={0.2}
                    unit=" px"
                    onChange={(letterSpacing) =>
                      onChange((p) => ({
                        ...p,
                        calendar: { ...p.calendar, weekdays: { ...p.calendar.weekdays, letterSpacing } },
                      }))
                    }
                  />
                </>
              )}
            </Section>

            <Section title="Numéros de semaine (ISO 8601)">
              <ToggleRow
                label="Afficher les numéros de semaine"
                description="Semaine commençant le lundi (France)"
                checked={config.calendar.weekNumbers.enabled}
                onChange={(enabled) =>
                  onChange((p) => ({
                    ...p,
                    calendar: { ...p.calendar, weekNumbers: { ...p.calendar.weekNumbers, enabled } },
                  }))
                }
              />
              {config.calendar.weekNumbers.enabled && (
                <>
                  <SegmentedRow<WeekNumberPosition>
                    value={config.calendar.weekNumbers.position}
                    onChange={(position) =>
                      onChange((p) => ({
                        ...p,
                        calendar: { ...p.calendar, weekNumbers: { ...p.calendar.weekNumbers, position } },
                      }))
                    }
                    options={[
                      { value: 'left', label: 'À gauche' },
                      { value: 'right', label: 'À droite' },
                    ]}
                  />
                  <SegmentedRow<WeekNumberStyle>
                    value={config.calendar.weekNumbers.style}
                    onChange={(style) =>
                      onChange((p) => ({
                        ...p,
                        calendar: { ...p.calendar, weekNumbers: { ...p.calendar.weekNumbers, style } },
                      }))
                    }
                    options={[
                      { value: 'plain', label: 'Simple' },
                      { value: 'muted', label: 'Discret' },
                      { value: 'boxed', label: 'Encadré' },
                    ]}
                  />
                </>
              )}
            </Section>

            <Section title="Jours particuliers & périodes">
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
            </Section>

            <Section title="Navigation">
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
                label="Bouton « Aujourd’hui »"
                checked={config.calendar.navigation.showTodayButton}
                onChange={(showTodayButton) =>
                  onChange((p) => ({
                    ...p,
                    calendar: { ...p.calendar, navigation: { ...p.calendar.navigation, showTodayButton } },
                  }))
                }
              />
              <ToggleRow
                label="Sélecteur mois / année"
                description="Cliquer sur le titre du mois dans le widget"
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
            </Section>
          </>
        )}

        {/* TAB 3: FORMAT & SPACING */}
        {tab === 'layout' && (
          <>
            <Section title="Dimensions Android (grille)">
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
                      className={`py-1.5 rounded-lg text-xs font-medium tabular-nums border transition-colors ${
                        active
                          ? 'bg-slate-900 text-white border-slate-900'
                          : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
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
            </Section>

            <Section title="Organisation & ordre des blocs">
              <div className="space-y-1.5">
                {config.layout.contentOrder.map((blockId, idx) => (
                  <div
                    key={blockId}
                    className="flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg bg-slate-50 border border-slate-200"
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
                        className="rounded border-slate-300 text-slate-900 focus:ring-slate-400"
                      />
                      <span className="text-xs font-medium text-slate-800 truncate">{BLOCK_LABELS[blockId]}</span>
                    </label>
                    <div className="flex items-center gap-0.5 shrink-0">
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() =>
                          onChange((p) => ({
                            ...p,
                            layout: { ...p.layout, contentOrder: moveItem(p.layout.contentOrder, idx, -1) },
                          }))
                        }
                        className="p-1 rounded text-slate-500 hover:bg-slate-200 disabled:opacity-30"
                      >
                        <ArrowUp className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === config.layout.contentOrder.length - 1}
                        onClick={() =>
                          onChange((p) => ({
                            ...p,
                            layout: { ...p.layout, contentOrder: moveItem(p.layout.contentOrder, idx, 1) },
                          }))
                        }
                        className="p-1 rounded text-slate-500 hover:bg-slate-200 disabled:opacity-30"
                      >
                        <ArrowDown className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
              {config.calendar.viewMode === 'combined' && (
                <SliderRow
                  label="Proportion calendrier / agenda"
                  value={config.layout.splitRatio}
                  min={35}
                  max={75}
                  unit=" %"
                  onChange={(splitRatio) => onChange((p) => ({ ...p, layout: { ...p.layout, splitRatio } }))}
                />
              )}
            </Section>

            <Section
              title="Espacements & proportions"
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
                  className="inline-flex items-center gap-1 text-[11px] text-slate-600 hover:text-slate-900 px-2 py-0.5 rounded hover:bg-slate-100"
                >
                  {config.layout.spacing.paddingLinked ? (
                    <>
                      <Link2 className="w-3 h-3" />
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
                label="Largeur colonne semaine"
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
                label="Hauteur des lignes de dates"
                value={config.layout.spacing.rowHeight}
                min={22}
                max={46}
                unit=" px"
                onChange={(rowHeight) =>
                  onChange((p) => ({ ...p, layout: { ...p.layout, spacing: { ...p.layout.spacing, rowHeight } } }))
                }
              />
              <ToggleRow
                label="Compenser le padding du launcher"
                description="Rapproche le verre des bords Android"
                checked={config.layout.spacing.launcherPaddingCompensate}
                onChange={(launcherPaddingCompensate) =>
                  onChange((p) => ({
                    ...p,
                    layout: { ...p.layout, spacing: { ...p.layout.spacing, launcherPaddingCompensate } },
                  }))
                }
              />
            </Section>
          </>
        )}

        {/* TAB 4: DATA, SOURCES & TASKS */}
        {tab === 'data' && (
          <>
            <Section title="Sources de calendriers (par widget)">
              <div className="space-y-2">
                {CALENDAR_SOURCES.map((src) => {
                  const enabled = config.sources.enabledCalendarIds.includes(src.id);
                  return (
                    <label
                      key={src.id}
                      className="flex items-center justify-between gap-2 cursor-pointer py-1"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <input
                          type="checkbox"
                          checked={enabled}
                          onChange={(e) =>
                            onChange((p) => ({
                              ...p,
                              sources: {
                                ...p.sources,
                                enabledCalendarIds: e.target.checked
                                  ? [...p.sources.enabledCalendarIds, src.id]
                                  : p.sources.enabledCalendarIds.filter((id) => id !== src.id),
                              },
                            }))
                          }
                          className="rounded border-slate-300 text-slate-900"
                        />
                        <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: src.color }} />
                        <div className="min-w-0">
                          <span className="block text-xs font-medium text-slate-800 truncate">{src.name}</span>
                          <span className="block text-[11px] text-slate-500">{src.account}</span>
                        </div>
                      </div>
                    </label>
                  );
                })}
              </div>
            </Section>

            <Section title="Filtres d’événements">
              <div className="space-y-1.5">
                <span className="text-xs text-slate-600">Horizon temporel</span>
                <SegmentedRow
                  value={String(config.sources.horizonDays)}
                  onChange={(v) => onChange((p) => ({ ...p, sources: { ...p.sources, horizonDays: Number(v) } }))}
                  options={[
                    { value: '1', label: 'Jour' },
                    { value: '7', label: '7 j' },
                    { value: '14', label: '14 j' },
                    { value: '30', label: '30 j' },
                  ]}
                />
              </div>
              <SliderRow
                label="Nombre max d’événements"
                value={config.sources.maxEvents}
                min={1}
                max={10}
                onChange={(maxEvents) => onChange((p) => ({ ...p, sources: { ...p.sources, maxEvents } }))}
              />
              <ToggleRow
                label="Inclure « journée entière »"
                checked={config.sources.showAllDay}
                onChange={(showAllDay) => onChange((p) => ({ ...p, sources: { ...p.sources, showAllDay } }))}
              />
              <ToggleRow
                label="Inclure événements refusés"
                checked={config.sources.showDeclined}
                onChange={(showDeclined) => onChange((p) => ({ ...p, sources: { ...p.sources, showDeclined } }))}
              />
              <div className="space-y-1">
                <label className="text-xs text-slate-600" htmlFor="keyword-filter">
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
                  className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 focus:outline-none focus:border-slate-400"
                />
              </div>
            </Section>

            <Section title="Champs affichés par événement">
              <div className="space-y-1.5">
                {config.sources.fields.order.map((fid, idx) => (
                  <div
                    key={fid}
                    className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-slate-50 border border-slate-200"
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
                        className="rounded border-slate-300 text-slate-900"
                      />
                      <span className="text-xs text-slate-800 truncate">{FIELD_LABELS[fid]}</span>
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
                        className="p-1 rounded text-slate-500 hover:bg-slate-200 disabled:opacity-30"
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
                        className="p-1 rounded text-slate-500 hover:bg-slate-200 disabled:opacity-30"
                      >
                        <ArrowDown className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
              <SegmentedRow
                value={config.sources.fields.timeFormat}
                onChange={(timeFormat) =>
                  onChange((p) => ({ ...p, sources: { ...p.sources, fields: { ...p.sources.fields, timeFormat } } }))
                }
                options={[
                  { value: '24h', label: 'Format 24 h' },
                  { value: '12h', label: 'Format 12 h' },
                ]}
              />
              <SliderRow
                label="Taille texte événement"
                value={config.sources.fields.fontSize}
                min={10}
                max={15}
                unit=" px"
                onChange={(fontSize) =>
                  onChange((p) => ({ ...p, sources: { ...p.sources, fields: { ...p.sources.fields, fontSize } } }))
                }
              />
            </Section>

            <Section title="Tâches & rappels">
              <ToggleRow
                label="Activer les tâches dans ce widget"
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
                      { value: 'only', label: 'Tâches seules' },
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
            </Section>
          </>
        )}

        {/* TAB 5: PRESETS & EXPORT */}
        {tab === 'presets' && (
          <>
            <Section title="Styles Liquid Glass prédéfinis">
              <div className="space-y-2">
                {PRESET_CONFIGS.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => onChange((prev) => preset.apply(prev))}
                    className="w-full text-left px-3 py-2.5 rounded-lg border border-slate-200 hover:border-slate-400 hover:bg-slate-50 transition-colors"
                  >
                    <div className="text-xs font-semibold text-slate-900">{preset.label}</div>
                    <div className="text-[11px] text-slate-500 mt-0.5">{preset.description}</div>
                  </button>
                ))}
              </div>
            </Section>

            <Section title="Mes palettes sauvegardées">
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={paletteName}
                  onChange={(e) => setPaletteName(e.target.value)}
                  placeholder="Nom de la palette…"
                  className="flex-1 min-w-0 px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 focus:outline-none focus:border-slate-400"
                />
                <button
                  type="button"
                  onClick={() => {
                    onSavePalette(paletteName.trim() || `Palette ${savedPalettes.length + 1}`);
                    setPaletteName('');
                  }}
                  className="px-2.5 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-medium inline-flex items-center gap-1 hover:bg-slate-800 shrink-0"
                >
                  <BookmarkPlus className="w-3.5 h-3.5" />
                  Sauver
                </button>
              </div>
              <div className="space-y-1.5">
                {savedPalettes.map((pal) => (
                  <div
                    key={pal.id}
                    className="flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg border border-slate-200 hover:bg-slate-50"
                  >
                    <button
                      type="button"
                      onClick={() => onApplyPalette(pal)}
                      className="flex items-center gap-2.5 min-w-0 flex-1 text-left"
                    >
                      <div className="flex -space-x-1 shrink-0">
                        <span
                          className="w-4 h-4 rounded-full border border-white shadow-xs"
                          style={{ backgroundColor: pal.tintColor }}
                        />
                        <span
                          className="w-4 h-4 rounded-full border border-white shadow-xs"
                          style={{ backgroundColor: pal.tintColorEnd }}
                        />
                        <span
                          className="w-4 h-4 rounded-full border border-white shadow-xs"
                          style={{ backgroundColor: pal.todayColor }}
                        />
                      </div>
                      <span className="text-xs font-medium text-slate-800 truncate">{pal.name}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeletePalette(pal.id)}
                      className="p-1 text-slate-400 hover:text-rose-600 rounded"
                      aria-label={`Supprimer ${pal.name}`}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </Section>

            <Section title="Synchronisation avec l’application Android">
              <p className="text-[11px] leading-relaxed text-slate-500">
                Exportez ce réglage au format <span className="font-mono text-slate-700">widget_config.json</span> pour
                l’importer directement dans l’application Android compilée via GitHub Actions.
              </p>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={onExportJson}
                  className="py-2 px-3 rounded-lg bg-slate-900 text-white text-xs font-medium inline-flex items-center justify-center gap-1.5 hover:bg-slate-800 transition-colors"
                >
                  <Download className="w-3.5 h-3.5" />
                  Exporter JSON
                </button>
                <label className="py-2 px-3 rounded-lg border border-slate-200 bg-white text-slate-700 text-xs font-medium inline-flex items-center justify-center gap-1.5 hover:bg-slate-50 transition-colors cursor-pointer">
                  <Upload className="w-3.5 h-3.5" />
                  Importer JSON
                  <input type="file" accept="application/json" onChange={handleImportFile} className="hidden" />
                </label>
              </div>
              {importStatus && <p className="text-[11px] font-medium text-slate-700">{importStatus}</p>}
            </Section>
          </>
        )}
      </div>
    </aside>
  );
};
