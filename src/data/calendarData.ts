import {
  CalendarEventItem,
  CalendarSourceDef,
  SavedPalette,
  TaskItem,
  WallpaperOption,
  WidgetConfig,
} from '../types/widgetConfig';

export const WALLPAPERS: WallpaperOption[] = [
  {
    id: 'alpine-dusk',
    label: 'Crépuscule alpin',
    src: '/src/assets/images/wallpaper_alpine_dusk_1797856492679.jpg',
    isLight: false,
    accentHex: '#7da2d9',
    secondaryHex: '#e2a384',
  },
  {
    id: 'pearl-silk',
    label: 'Albâtre nacré',
    src: '/src/assets/images/wallpaper_pearl_silk_1797856493074.jpg',
    isLight: true,
    accentHex: '#3b5b8c',
    secondaryHex: '#7a8799',
  },
  {
    id: 'botanical-mist',
    label: 'Pins brumeux',
    src: '/src/assets/images/wallpaper_botanical_mist_1797856492709.jpg',
    isLight: false,
    accentHex: '#6ea88f',
    secondaryHex: '#b7c9c2',
  },
];

export const CALENDAR_SOURCES: CalendarSourceDef[] = [
  { id: 'personal', name: 'Personnel', account: 'Google', color: '#3b82f6', kind: 'system' },
  { id: 'work', name: 'Travail', account: 'Exchange', color: '#6366f1', kind: 'system' },
  { id: 'family', name: 'Famille', account: 'Google', color: '#10b981', kind: 'system' },
  { id: 'holidays-fr', name: 'Jours fériés France', account: 'Flux ICS', color: '#ef4444', kind: 'holiday' },
  { id: 'school-fr', name: 'Vacances scolaires (Zone C)', account: 'Éducation nat.', color: '#f59e0b', kind: 'school' },
  { id: 'birthdays', name: 'Anniversaires', account: 'Contacts', color: '#ec4899', kind: 'system' },
];

export const MONTH_NAMES_FR = [
  'Janvier',
  'Février',
  'Mars',
  'Avril',
  'Mai',
  'Juin',
  'Juillet',
  'Août',
  'Septembre',
  'Octobre',
  'Novembre',
  'Décembre',
];

export const WEEKDAY_LABELS_FR = {
  short: ['L', 'M', 'M', 'J', 'V', 'S', 'D'],
  long: ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'],
  full: ['Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi', 'Dimanche'],
};

export const BLUR_PRESET_VALUES: Record<string, number> = {
  none: 0,
  light: 6,
  medium: 14,
  strong: 24,
  max: 36,
};

export const toDateKey = (date: Date): string => {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
};

export const addDays = (date: Date, delta: number): Date => {
  const next = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  next.setDate(next.getDate() + delta);
  return next;
};

/** ISO 8601 week number (Monday = first day of week, adapted for France) */
export const getISOWeekNumber = (date: Date): number => {
  const tmp = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const dayNum = tmp.getUTCDay() || 7;
  tmp.setUTCDate(tmp.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(tmp.getUTCFullYear(), 0, 1));
  return Math.ceil(((tmp.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
};

/** Compute Easter Sunday (Gregorian Meeus/Jones/Butcher algorithm) */
function getEasterSunday(year: number): Date {
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31) - 1;
  const day = ((h + l - 7 * m + 114) % 31) + 1;
  return new Date(year, month, day);
}

export function getFrenchPublicHolidays(year: number): Record<string, string> {
  const easter = getEasterSunday(year);
  const list: Array<[Date, string]> = [
    [new Date(year, 0, 1), 'Jour de l’An'],
    [addDays(easter, 1), 'Lundi de Pâques'],
    [new Date(year, 4, 1), 'Fête du Travail'],
    [new Date(year, 4, 8), 'Victoire 1945'],
    [addDays(easter, 39), 'Ascension'],
    [addDays(easter, 50), 'Lundi de Pentecôte'],
    [new Date(year, 6, 14), 'Fête nationale'],
    [new Date(year, 7, 15), 'Assomption'],
    [new Date(year, 10, 1), 'Toussaint'],
    [new Date(year, 10, 11), 'Armistice 1918'],
    [new Date(year, 11, 25), 'Noël'],
  ];

  const map: Record<string, string> = {};
  for (const [d, name] of list) {
    map[toDateKey(d)] = name;
  }
  return map;
}

export function isFrenchSchoolHoliday(date: Date): boolean {
  const m = date.getMonth();
  const d = date.getDate();
  // Representative Zone C windows (Hiver, Printemps, Toussaint, Noël)
  if (m === 11 && d >= 19) return true;
  if (m === 0 && d <= 3) return true;
  if (m === 1 && d >= 15 && d <= 28) return true;
  if (m === 3 && d >= 12 && d <= 26) return true;
  if (m === 9 && d >= 18 && d <= 31) return true;
  if (m === 6 || m === 7) return true;
  return false;
}

export function buildSampleEvents(anchor: Date): CalendarEventItem[] {
  const year = anchor.getFullYear();
  const holidays = {
    ...getFrenchPublicHolidays(year - 1),
    ...getFrenchPublicHolidays(year),
    ...getFrenchPublicHolidays(year + 1),
  };

  const holidayEvents: CalendarEventItem[] = Object.entries(holidays).map(([dateKey, title]) => ({
    id: `hol-${dateKey}`,
    calendarId: 'holidays-fr',
    title,
    dateKey,
    allDay: true,
    specialKind: 'holiday',
    description: 'Jour férié légal en France',
  }));

  const dynamic: CalendarEventItem[] = [
    {
      id: 'ev-1',
      calendarId: 'work',
      title: 'Point produit hebdomadaire',
      dateKey: toDateKey(anchor),
      startTime: '09:30',
      endTime: '10:15',
      durationLabel: '45 min',
      location: 'Salle Verrière · Visio',
      description: 'Revue des maquettes widgets et calendrier des prochaines versions.',
    },
    {
      id: 'ev-2',
      calendarId: 'personal',
      title: 'Déjeuner avec Claire',
      dateKey: toDateKey(anchor),
      startTime: '12:30',
      endTime: '13:45',
      durationLabel: '1 h 15',
      location: 'Bistrot du Canal',
    },
    {
      id: 'ev-3',
      calendarId: 'work',
      title: 'Atelier design Android',
      dateKey: toDateKey(addDays(anchor, 1)),
      startTime: '14:00',
      endTime: '15:30',
      durationLabel: '1 h 30',
      location: 'Bureau 3B',
      description: 'Validation du rendu Liquid Glass sur écrans OLED.',
    },
    {
      id: 'ev-4',
      calendarId: 'birthdays',
      title: 'Anniversaire de Lucas',
      dateKey: toDateKey(addDays(anchor, 2)),
      allDay: true,
      specialKind: 'birthday',
      description: 'Prévoir le gâteau et le cadeau.',
    },
    {
      id: 'ev-5',
      calendarId: 'personal',
      title: 'Séance course à pied',
      dateKey: toDateKey(addDays(anchor, 2)),
      startTime: '18:30',
      endTime: '19:30',
      durationLabel: '1 h',
      location: 'Parc des Buttes',
    },
    {
      id: 'ev-6',
      calendarId: 'family',
      title: 'Dîner de famille',
      dateKey: toDateKey(addDays(anchor, 4)),
      startTime: '20:00',
      endTime: '22:30',
      durationLabel: '2 h 30',
      location: 'Lyon 6e',
    },
    {
      id: 'ev-7',
      calendarId: 'work',
      title: 'Réunion fournisseur (refusée)',
      dateKey: toDateKey(addDays(anchor, 3)),
      startTime: '16:00',
      endTime: '16:45',
      durationLabel: '45 min',
      declined: true,
    },
    {
      id: 'ev-8',
      calendarId: 'personal',
      title: 'Rendez-vous dentiste',
      dateKey: toDateKey(addDays(anchor, 6)),
      startTime: '11:00',
      endTime: '11:30',
      durationLabel: '30 min',
      location: 'Cabinet Dr. Martin',
    },
    {
      id: 'ev-9',
      calendarId: 'personal',
      title: 'Week-end à la mer',
      dateKey: toDateKey(addDays(anchor, 9)),
      allDay: true,
      specialKind: 'leave',
      location: 'Côte d’Émeraude',
      description: 'Congé posé — départ vendredi matin.',
    },
    {
      id: 'ev-10',
      calendarId: 'work',
      title: 'Revue technique APK v0.2',
      dateKey: toDateKey(addDays(anchor, -2)),
      startTime: '15:00',
      endTime: '16:00',
      durationLabel: '1 h',
      location: 'GitHub Actions',
    },
    {
      id: 'ev-11',
      calendarId: 'personal',
      title: 'Soirée cinéma',
      dateKey: toDateKey(addDays(anchor, 1)),
      startTime: '20:45',
      endTime: '23:00',
      durationLabel: '2 h 15',
      location: 'Cinéma Lumière',
    },
  ];

  return [...dynamic, ...holidayEvents];
}

export function buildSampleTasks(anchor: Date): TaskItem[] {
  return [
    {
      id: 'task-1',
      title: 'Tester la compilation APK sur GitHub Actions',
      dueDateKey: toDateKey(anchor),
      dueTime: '17:00',
      completed: false,
      overdue: false,
      priority: 'high',
    },
    {
      id: 'task-2',
      title: 'Choisir la palette verre pour le widget 4×2',
      dueDateKey: toDateKey(addDays(anchor, -1)),
      completed: false,
      overdue: true,
      priority: 'high',
    },
    {
      id: 'task-3',
      title: 'Partager la liste des vacances scolaires',
      dueDateKey: toDateKey(addDays(anchor, 2)),
      completed: true,
      overdue: false,
      priority: 'normal',
    },
  ];
}

export const DEFAULT_SAVED_PALETTES: SavedPalette[] = [
  {
    id: 'pal-crystal',
    name: 'Cristal alpin',
    tintColor: '#dce8f8',
    tintColorEnd: '#8fb0db',
    todayColor: '#3b82f6',
    headerColor: '#ffffff',
    textColor: '#f1f5f9',
  },
  {
    id: 'pal-obsidian',
    name: 'Verre fumé',
    tintColor: '#0f172a',
    tintColorEnd: '#1e293b',
    todayColor: '#e2a384',
    headerColor: '#f8fafc',
    textColor: '#cbd5e1',
  },
  {
    id: 'pal-pearl',
    name: 'Nacré clair',
    tintColor: '#ffffff',
    tintColorEnd: '#e6edf5',
    todayColor: '#1e3a5f',
    headerColor: '#0f172a',
    textColor: '#334155',
  },
  {
    id: 'pal-pine',
    name: 'Forêt brumeuse',
    tintColor: '#17302a',
    tintColorEnd: '#2e4f45',
    todayColor: '#6ee7b7',
    headerColor: '#f0fdf4',
    textColor: '#d1fae5',
  },
];

export const createDefaultWidgetConfig = (
  id = 'widget-main',
  name = 'Widget Principal'
): WidgetConfig => ({
  id,
  name,
  glass: {
    opacity: 26,
    blurPreset: 'strong',
    blurRadius: 22,
    style: 'dynamic',
    colorMode: 'gradient',
    tintColor: '#dce8f8',
    tintColorEnd: '#1e2d44',
    gradientAngle: 145,
    tintIntensity: 48,
    cornerRadius: 28,
    borderEnabled: true,
    borderColor: '#ffffff',
    borderWidth: 1.2,
    borderStyle: 'solid',
    borderGlowIntensity: 38,
    iridescent: true,
    iridescentIntensity: 45,
    shadowEnabled: true,
    shadowIntensity: 40,
    shadowAngle: 135,
    shadowSpread: 4,
    shadowSoftness: 28,
    shadowColor: '#020617',
    shadowPosition: 'both',
    reflectionEnabled: true,
    reflectionIntensity: 42,
    reflectionAngle: 130,
    bgImageOpacity: 65,
  },
  calendar: {
    viewMode: 'month',
    dates: {
      shape: 'rounded',
      cornerRadius: 9,
      bgColor: 'rgba(255,255,255,0)',
      textColor: '#f8fafc',
      fontSize: 12,
      borderEnabled: false,
      borderColor: 'rgba(255,255,255,0.2)',
      borderWidth: 1,
      weekendTextColor: '#cbd5e1',
      weekendBgColor: 'rgba(255,255,255,0.06)',
      eventDayBgColor: 'rgba(125,162,217,0.16)',
      eventDayBorderEnabled: false,
      eventDayBorderColor: '#7da2d9',
      gap: 2,
    },
    indicators: {
      showDots: true,
      showBars: false,
      showNames: false,
      showCustomBadge: true,
      dotSize: 4,
      barHeight: 2,
      position: 'bottom',
      maxPerDay: 3,
    },
    weekdays: {
      visible: true,
      format: 'long',
      fontSize: 10,
      fontWeight: 600,
      color: 'rgba(241,245,249,0.72)',
      letterSpacing: 0.6,
      align: 'center',
    },
    navigation: {
      showArrows: true,
      showTodayButton: true,
      allowMonthYearPicker: true,
      enableSwipe: true,
    },
    colors: {
      headerColor: '#ffffff',
      subtitleColor: 'rgba(226,232,240,0.78)',
      outOfMonthColor: 'rgba(203,213,225,0.34)',
      paletteSource: 'custom',
    },
    weekNumbers: {
      enabled: false,
      position: 'left',
      fontSize: 9,
      color: 'rgba(203,213,225,0.62)',
      style: 'muted',
    },
    specialDays: {
      showFrenchHolidays: true,
      frenchHolidayColor: '#fb7185',
      showBirthdays: true,
      birthdayColor: '#f472b6',
      showSchoolHolidays: false,
      schoolHolidayColor: '#fbbf24',
      showPersonalDates: true,
      personalDateColor: '#60a5fa',
      showLeaves: true,
      leaveColor: '#34d399',
    },
    today: {
      enabled: true,
      shape: 'circle',
      bgColor: '#e2a384',
      textColor: '#0f172a',
      borderEnabled: false,
      borderColor: '#ffffff',
      borderWidth: 1.5,
      glowEnabled: true,
      glowIntensity: 55,
      sizeScale: 100,
    },
  },
  layout: {
    gridCols: 4,
    gridRows: 4,
    contentOrder: ['header', 'calendar', 'events', 'tasks'],
    visibleBlocks: {
      header: true,
      calendar: true,
      events: false,
      tasks: false,
    },
    splitRatio: 58,
    spacing: {
      outerMargin: 0,
      paddingLinked: true,
      paddingTop: 4,
      paddingRight: 4,
      paddingBottom: 4,
      paddingLeft: 4,
      elementGap: 2,
      weekColWidth: 18,
      rowHeight: 52,
      launcherPaddingCompensate: true,
    },
  },
  sources: {
    enabledCalendarIds: ['personal', 'work', 'family', 'holidays-fr', 'school-fr', 'birthdays'],
    syncIntervalMinutes: 30,
    syncOnlyOnWifi: false,
    notificationsEnabled: true,
    notificationMinutesBefore: [15],
    notificationsSound: true,
    notifyAllDayHour: 9,
    horizonDays: 14,
    maxEvents: 4,
    showAllDay: true,
    showDeclined: false,
    keywordFilter: '',
    fields: {
      order: ['colorBar', 'time', 'title', 'duration', 'location', 'countdown', 'calendarName', 'description'],
      visible: {
        colorBar: true,
        time: true,
        title: true,
        duration: false,
        location: true,
        countdown: true,
        calendarName: false,
        description: false,
      },
      timeFormat: '24h',
      maxTitleLines: 1,
      showAllDayBadge: true,
      emptyMessage: 'Aucun événement prévu sur cette période',
      fontSize: 12,
      textColor: '#f8fafc',
      secondaryColor: 'rgba(226,232,240,0.72)',
    },
    tasksEnabled: true,
    tasksMode: 'section',
    hideCompletedTasks: false,
    overdueColor: '#fb7185',
  },
});

export const PRESET_CONFIGS: Array<{
  id: string;
  label: string;
  description: string;
  apply: (base: WidgetConfig) => WidgetConfig;
}> = [
  {
    id: 'liquid-dusk',
    label: 'Verre dynamique',
    description: 'Reflets, bordure irisée et agenda combiné',
    apply: (base) => ({
      ...createDefaultWidgetConfig(base.id, base.name),
      sources: { ...createDefaultWidgetConfig(base.id, base.name).sources },
    }),
  },
  {
    id: 'frosted-light',
    label: 'Verre clair givré',
    description: 'Surface lumineuse, idéal sur fond clair',
    apply: (base) => ({
      ...base,
      glass: {
        ...base.glass,
        opacity: 58,
        blurPreset: 'max',
        blurRadius: 30,
        style: 'light',
        colorMode: 'gradient',
        tintColor: '#ffffff',
        tintColorEnd: '#e6eef8',
        tintIntensity: 45,
        borderEnabled: true,
        borderColor: '#ffffff',
        iridescent: false,
        shadowIntensity: 18,
        shadowColor: '#334155',
        reflectionEnabled: true,
        reflectionIntensity: 55,
      },
      calendar: {
        ...base.calendar,
        colors: {
          ...base.calendar.colors,
          headerColor: '#0f172a',
          subtitleColor: 'rgba(51,65,85,0.78)',
          outOfMonthColor: 'rgba(71,85,105,0.38)',
        },
        weekdays: { ...base.calendar.weekdays, color: 'rgba(30,41,59,0.68)' },
        weekNumbers: { ...base.calendar.weekNumbers, color: 'rgba(51,65,85,0.58)' },
        dates: {
          ...base.calendar.dates,
          textColor: '#0f172a',
          weekendTextColor: '#475569',
          weekendBgColor: 'rgba(15,23,42,0.04)',
          eventDayBgColor: 'rgba(59,91,140,0.12)',
        },
        today: { ...base.calendar.today, bgColor: '#1e3a5f', textColor: '#ffffff', glowIntensity: 25 },
      },
      sources: {
        ...base.sources,
        fields: {
          ...base.sources.fields,
          textColor: '#0f172a',
          secondaryColor: 'rgba(51,65,85,0.72)',
        },
      },
    }),
  },
  {
    id: 'dark-smoked',
    label: 'Verre sombre fumé',
    description: 'Contraste profond et typographie nette',
    apply: (base) => ({
      ...base,
      glass: {
        ...base.glass,
        opacity: 68,
        blurPreset: 'strong',
        blurRadius: 24,
        style: 'dark',
        colorMode: 'solid',
        tintColor: '#0d1320',
        tintIntensity: 70,
        borderEnabled: true,
        borderColor: 'rgba(255,255,255,0.22)',
        borderGlowIntensity: 18,
        iridescent: false,
        shadowIntensity: 52,
        reflectionEnabled: true,
        reflectionIntensity: 22,
      },
      calendar: {
        ...base.calendar,
        colors: {
          ...base.calendar.colors,
          headerColor: '#f8fafc',
          subtitleColor: 'rgba(203,213,225,0.75)',
          outOfMonthColor: 'rgba(148,163,184,0.34)',
        },
        weekdays: { ...base.calendar.weekdays, color: 'rgba(203,213,225,0.65)' },
        weekNumbers: { ...base.calendar.weekNumbers, color: 'rgba(148,163,184,0.55)' },
        dates: {
          ...base.calendar.dates,
          textColor: '#f8fafc',
          weekendTextColor: '#94a3b8',
          weekendBgColor: 'rgba(255,255,255,0.04)',
          eventDayBgColor: 'rgba(226,163,132,0.16)',
        },
        today: { ...base.calendar.today, bgColor: '#e2a384', textColor: '#0f172a' },
      },
      sources: {
        ...base.sources,
        fields: {
          ...base.sources.fields,
          textColor: '#f8fafc',
          secondaryColor: 'rgba(203,213,225,0.68)',
        },
      },
    }),
  },
  {
    id: 'minimal-clear',
    label: 'Cristal ultra-transparent',
    description: 'Opacité minimale et contour lumineux fin',
    apply: (base) => ({
      ...base,
      glass: {
        ...base.glass,
        opacity: 10,
        blurPreset: 'light',
        blurRadius: 8,
        style: 'tinted',
        colorMode: 'solid',
        tintColor: '#ffffff',
        tintIntensity: 20,
        borderEnabled: true,
        borderColor: 'rgba(255,255,255,0.55)',
        borderWidth: 1,
        iridescent: true,
        iridescentIntensity: 62,
        shadowEnabled: false,
        reflectionEnabled: true,
        reflectionIntensity: 28,
      },
      calendar: {
        ...base.calendar,
        viewMode: 'month',
        dates: { ...base.calendar.dates, shape: 'circle', weekendBgColor: 'transparent', eventDayBgColor: 'rgba(255,255,255,0.12)' },
      },
      layout: {
        ...base.layout,
        gridCols: 4,
        gridRows: 3,
        visibleBlocks: { header: true, calendar: true, events: false, tasks: false },
      },
    }),
  },
];
