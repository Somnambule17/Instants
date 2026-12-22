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

export const RECURRENCE_LABELS: Record<string, string> = {
  none: 'Aucune',
  daily: 'Chaque jour',
  weekly: 'Chaque semaine',
  monthly: 'Chaque mois',
  yearly: 'Chaque année',
};

/** Remove any email address or mailto link from displayed calendar text. */
export function stripEmailAddresses(raw?: string): string {
  if (!raw) return '';
  return raw
    .replace(/(?:mailto:)?[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, '')
    .replace(/[<>()]\s*[<>()]/g, '')
    .replace(/\s{2,}/g, ' ')
    .replace(/^[\s·\-,;]+|[\s·\-,;]+$/g, '');
}

/** Extract only a clean first name from a Google display name or email address (never returns full email). */
export function extractFirstName(raw?: string): string | null {
  const trimmed = (raw || '').trim();
  if (!trimmed) return null;

  const ignored = new Set([
    'unknown', 'noreply', 'no-reply', 'admin', 'calendar',
    'agenda', 'contact', 'info', 'owner', 'local', 'calendrier',
  ]);

  let candidate = '';
  if (trimmed.includes('@')) {
    const atIdx = trimmed.indexOf('@');
    const localPart = trimmed.slice(0, atIdx).trim();
    const domain = trimmed.slice(atIdx + 1).toLowerCase();
    if (
      domain.endsWith('group.calendar.google.com') ||
      domain.endsWith('holiday.calendar.google.com') ||
      domain.endsWith('import.calendar.google.com') ||
      domain.endsWith('resource.calendar.google.com') ||
      domain.endsWith('calendar.google.com') ||
      domain === 'local' ||
      domain === 'localhost'
    ) {
      return null;
    }
    if (ignored.has(localPart.toLowerCase())) return null;
    candidate = localPart.split(/[._+\s]+/)[0] || '';
  } else {
    const firstWord = trimmed.split(/\s+/)[0] || '';
    if (ignored.has(firstWord.toLowerCase())) return null;
    candidate = firstWord;
  }

  const cleaned = candidate.replace(/\d+/g, '').replace(/^[-'\s]+|[-'\s]+$/g, '');
  if (cleaned.length < 2 || cleaned.length > 24) return null;
  if (!/^[\p{L}'-]+$/u.test(cleaned)) return null;

  return cleaned
    .split('-')
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1).toLowerCase())
    .join('-');
}

/** Expand recurring events (daily, weekly, monthly, yearly) into occurrences within [rangeStart, rangeEnd] */
export function expandEventsForRange(
  events: CalendarEventItem[],
  rangeStart: Date,
  rangeEnd: Date
): CalendarEventItem[] {
  const startDay = new Date(rangeStart.getFullYear(), rangeStart.getMonth(), rangeStart.getDate());
  const endDay = new Date(rangeEnd.getFullYear(), rangeEnd.getMonth(), rangeEnd.getDate());
  const startKey = toDateKey(startDay);
  const endKey = toDateKey(endDay);
  const out: CalendarEventItem[] = [];

  for (const ev of events) {
    const rec = ev.recurrence || 'none';
    if (rec === 'none') {
      if (ev.dateKey >= startKey && ev.dateKey <= endKey) {
        out.push(ev);
      }
      continue;
    }

    const [sy, sm, sd] = ev.dateKey.split('-').map(Number);
    if (!sy || !sm || !sd) continue;
    const origin = new Date(sy, sm - 1, sd);
    if (origin > endDay) continue;

    if (rec === 'daily') {
      const first = origin > startDay ? origin : startDay;
      let cursor = new Date(first.getFullYear(), first.getMonth(), first.getDate());
      let guard = 0;
      while (cursor <= endDay && guard < 400) {
        const key = toDateKey(cursor);
        out.push(key === ev.dateKey ? ev : { ...ev, id: `${ev.id}::${key}`, baseId: ev.id, dateKey: key });
        cursor = addDays(cursor, 1);
        guard++;
      }
    } else if (rec === 'weekly') {
      let cursor = new Date(origin.getFullYear(), origin.getMonth(), origin.getDate());
      if (cursor < startDay) {
        const diffDays = Math.floor((startDay.getTime() - cursor.getTime()) / 86400000);
        const weeksToSkip = Math.ceil(diffDays / 7);
        cursor = addDays(cursor, weeksToSkip * 7);
      }
      let guard = 0;
      while (cursor <= endDay && guard < 120) {
        const key = toDateKey(cursor);
        out.push(key === ev.dateKey ? ev : { ...ev, id: `${ev.id}::${key}`, baseId: ev.id, dateKey: key });
        cursor = addDays(cursor, 7);
        guard++;
      }
    } else if (rec === 'monthly') {
      let y = origin.getFullYear();
      let m = origin.getMonth();
      if (y < startDay.getFullYear() || (y === startDay.getFullYear() && m < startDay.getMonth())) {
        y = startDay.getFullYear();
        m = startDay.getMonth();
      }
      let guard = 0;
      while (guard < 36) {
        const maxDay = new Date(y, m + 1, 0).getDate();
        const candidate = new Date(y, m, Math.min(sd, maxDay));
        if (candidate > endDay) break;
        if (candidate >= origin && candidate >= startDay) {
          const key = toDateKey(candidate);
          out.push(key === ev.dateKey ? ev : { ...ev, id: `${ev.id}::${key}`, baseId: ev.id, dateKey: key });
        }
        m += 1;
        if (m > 11) {
          m = 0;
          y += 1;
        }
        guard++;
      }
    } else if (rec === 'yearly') {
      const startYear = Math.max(origin.getFullYear(), startDay.getFullYear());
      for (let y = startYear; y <= endDay.getFullYear(); y++) {
        const maxDay = new Date(y, sm, 0).getDate();
        const candidate = new Date(y, sm - 1, Math.min(sd, maxDay));
        if (candidate >= origin && candidate >= startDay && candidate <= endDay) {
          const key = toDateKey(candidate);
          out.push(key === ev.dateKey ? ev : { ...ev, id: `${ev.id}::${key}`, baseId: ev.id, dateKey: key });
        }
      }
    }
  }

  return out;
}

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
      creator: 'sophie.leroy@gmail.com',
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
      creator: 'claire.martin@gmail.com',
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
      creator: 'thomas.bernard@gmail.com',
    },
    {
      id: 'ev-4',
      calendarId: 'birthdays',
      title: 'Anniversaire de Lucas',
      dateKey: toDateKey(addDays(anchor, 2)),
      allDay: true,
      recurrence: 'yearly',
      specialKind: 'birthday',
      description: 'Prévoir le gâteau et le cadeau.',
      creator: 'emma.dupont@gmail.com',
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
      creator: 'lucas.moreau@gmail.com',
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
      creator: 'camille.laurent@gmail.com',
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
      creator: 'nicolas.petit@gmail.com',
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
      creator: 'claire.martin@gmail.com',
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
      creator: 'camille.laurent@gmail.com',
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
      creator: 'thomas.bernard@gmail.com',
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
      creator: 'claire.martin@gmail.com',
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
    bgAutoContrast: true,
  },
  calendar: {
    viewMode: 'month',
    dates: {
      shape: 'rounded',
      cornerRadius: 9,
      bgColor: 'rgba(255,255,255,0)',
      textColor: '#f8fafc',
      fontSize: 12,
      fontFamily: 'default',
      borderEnabled: false,
      borderColor: 'rgba(255,255,255,0.2)',
      borderWidth: 1,
      weekendTextColor: '#cbd5e1',
      weekendBgColor: 'rgba(255,255,255,0.06)',
      eventDayBgColor: 'transparent',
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
      randomColors: false,
    },
    weekdays: {
      visible: true,
      format: 'long',
      fontSize: 10,
      fontWeight: 600,
      fontFamily: 'default',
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
      headerFont: 'default',
      subtitleColor: 'rgba(226,232,240,0.78)',
      outOfMonthColor: 'rgba(203,213,225,0.34)',
      paletteSource: 'custom',
    },
    weekNumbers: {
      enabled: false,
      position: 'left',
      fontSize: 9,
      fontFamily: 'default',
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
  swatchA: string;
  swatchB: string;
  accent: string;
  apply: (base: WidgetConfig) => WidgetConfig;
}> = [
  {
    id: 'frosted',
    label: 'Verre givré',
    description: 'Clair, lumineux et contrasté',
    swatchA: '#ffffff',
    swatchB: '#dce8f8',
    accent: '#1e3a5f',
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
        shadowEnabled: true,
        shadowIntensity: 20,
        shadowColor: '#334155',
        reflectionEnabled: true,
        reflectionIntensity: 52,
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
          eventDayBgColor: 'transparent',
        },
        today: {
          ...base.calendar.today,
          bgColor: '#1e3a5f',
          textColor: '#ffffff',
          glowEnabled: true,
          glowIntensity: 25,
        },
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
    id: 'obsidian',
    label: 'Obsidienne',
    description: 'Verre fumé sombre et accent cuivré',
    swatchA: '#0b0f17',
    swatchB: '#1a2232',
    accent: '#e2a384',
    apply: (base) => ({
      ...base,
      glass: {
        ...base.glass,
        opacity: 72,
        blurPreset: 'strong',
        blurRadius: 24,
        style: 'dark',
        colorMode: 'gradient',
        tintColor: '#0b0f17',
        tintColorEnd: '#1a2232',
        tintIntensity: 72,
        borderEnabled: true,
        borderColor: 'rgba(255,255,255,0.22)',
        borderGlowIntensity: 18,
        iridescent: false,
        shadowEnabled: true,
        shadowIntensity: 52,
        shadowColor: '#020617',
        reflectionEnabled: true,
        reflectionIntensity: 24,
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
          eventDayBgColor: 'transparent',
        },
        today: {
          ...base.calendar.today,
          bgColor: '#e2a384',
          textColor: '#0f172a',
          glowEnabled: true,
          glowIntensity: 48,
        },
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
    id: 'minimal',
    label: 'Minimaliste',
    description: 'Ultra-transparent et épuré',
    swatchA: '#1e293b',
    swatchB: '#334155',
    accent: '#f8fafc',
    apply: (base) => ({
      ...base,
      glass: {
        ...base.glass,
        opacity: 10,
        blurPreset: 'light',
        blurRadius: 6,
        style: 'tinted',
        colorMode: 'solid',
        tintColor: '#ffffff',
        tintIntensity: 18,
        borderEnabled: true,
        borderColor: 'rgba(255,255,255,0.42)',
        borderWidth: 1,
        iridescent: false,
        shadowEnabled: false,
        reflectionEnabled: true,
        reflectionIntensity: 20,
      },
      calendar: {
        ...base.calendar,
        colors: {
          ...base.calendar.colors,
          headerColor: '#ffffff',
          subtitleColor: 'rgba(226,232,240,0.78)',
          outOfMonthColor: 'rgba(203,213,225,0.34)',
        },
        weekdays: { ...base.calendar.weekdays, color: 'rgba(241,245,249,0.72)' },
        dates: {
          ...base.calendar.dates,
          shape: 'circle',
          textColor: '#f8fafc',
          weekendTextColor: '#cbd5e1',
          weekendBgColor: 'transparent',
          eventDayBgColor: 'transparent',
        },
        today: {
          ...base.calendar.today,
          bgColor: '#ffffff',
          textColor: '#0f172a',
          glowEnabled: false,
        },
      },
      sources: {
        ...base.sources,
        fields: {
          ...base.sources.fields,
          textColor: '#f8fafc',
          secondaryColor: 'rgba(226,232,240,0.72)',
        },
      },
    }),
  },
  {
    id: 'pastel',
    label: 'Pastel',
    description: 'Dégradé lavande et ciel irisé',
    swatchA: '#f5d0fe',
    swatchB: '#bae6fd',
    accent: '#f472b6',
    apply: (base) => ({
      ...base,
      glass: {
        ...base.glass,
        opacity: 44,
        blurPreset: 'strong',
        blurRadius: 22,
        style: 'tinted',
        colorMode: 'gradient',
        tintColor: '#f5d0fe',
        tintColorEnd: '#bae6fd',
        gradientAngle: 135,
        tintIntensity: 52,
        borderEnabled: true,
        borderColor: 'rgba(255,255,255,0.65)',
        iridescent: true,
        iridescentIntensity: 55,
        shadowEnabled: true,
        shadowIntensity: 26,
        shadowColor: '#312e81',
        reflectionEnabled: true,
        reflectionIntensity: 48,
      },
      calendar: {
        ...base.calendar,
        colors: {
          ...base.calendar.colors,
          headerColor: '#1e1b4b',
          subtitleColor: 'rgba(49,46,129,0.72)',
          outOfMonthColor: 'rgba(76,29,149,0.36)',
        },
        weekdays: { ...base.calendar.weekdays, color: 'rgba(55,48,163,0.68)' },
        dates: {
          ...base.calendar.dates,
          textColor: '#1e1b4b',
          weekendTextColor: '#5b21b6',
          weekendBgColor: 'rgba(255,255,255,0.1)',
          eventDayBgColor: 'transparent',
        },
        today: {
          ...base.calendar.today,
          bgColor: '#f472b6',
          textColor: '#ffffff',
          glowEnabled: true,
          glowIntensity: 42,
        },
      },
      sources: {
        ...base.sources,
        fields: {
          ...base.sources.fields,
          textColor: '#1e1b4b',
          secondaryColor: 'rgba(67,56,202,0.72)',
        },
      },
    }),
  },
];

export const RANDOM_EVENT_PALETTE: string[] = [
  '#ff3b30',
  '#ff6b35',
  '#ff9500',
  '#facc15',
  '#a3e635',
  '#22c55e',
  '#10b981',
  '#14b8a6',
  '#06b6d4',
  '#0ea5e9',
  '#3b82f6',
  '#6366f1',
  '#8b5cf6',
  '#a855f7',
  '#ec4899',
  '#f43f5e',
];

export function getRandomEventColor(seedKey: string): string {
  let hash = 2166136261;
  for (let i = 0; i < seedKey.length; i++) {
    hash ^= seedKey.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const idx = (hash >>> 0) % RANDOM_EVENT_PALETTE.length;
  return RANDOM_EVENT_PALETTE[idx];
}

export interface FontStyleOption {
  id: 'default' | 'sans' | 'serif' | 'mono' | 'italic' | 'bold' | 'condensed';
  label: string;
  fontFamily: string;
  fontStyle?: 'normal' | 'italic';
  fontWeight?: number;
  letterSpacing?: string;
}

export const FONT_STYLE_OPTIONS: FontStyleOption[] = [
  { id: 'default', label: 'Moderne', fontFamily: 'var(--font-display), ui-sans-serif, system-ui, sans-serif' },
  { id: 'sans', label: 'Épurée', fontFamily: 'var(--font-sans), ui-sans-serif, system-ui, sans-serif', fontWeight: 300 },
  { id: 'serif', label: 'Classique', fontFamily: 'Georgia, "Times New Roman", serif' },
  { id: 'mono', label: 'Machine', fontFamily: 'var(--font-mono), ui-monospace, monospace' },
  { id: 'italic', label: 'Italique', fontFamily: 'Georgia, "Times New Roman", serif', fontStyle: 'italic' },
  { id: 'bold', label: 'Gras', fontFamily: 'var(--font-display), ui-sans-serif, system-ui, sans-serif', fontWeight: 800 },
  { id: 'condensed', label: 'Condensée', fontFamily: '"Roboto Condensed", "Arial Narrow", ui-sans-serif, sans-serif', letterSpacing: '-0.03em' },
];

export function getFontStyleCss(id?: string): {
  fontFamily: string;
  fontStyle?: 'normal' | 'italic';
  fontWeight?: number;
  letterSpacing?: string;
} {
  const opt = FONT_STYLE_OPTIONS.find((item) => item.id === id) || FONT_STYLE_OPTIONS[0];
  return {
    fontFamily: opt.fontFamily,
    ...(opt.fontStyle ? { fontStyle: opt.fontStyle } : {}),
    ...(opt.fontWeight ? { fontWeight: opt.fontWeight } : {}),
    ...(opt.letterSpacing ? { letterSpacing: opt.letterSpacing } : {}),
  };
}


