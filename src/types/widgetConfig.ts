export type GlassStyle = 'light' | 'dark' | 'tinted' | 'dynamic';
export type BlurPreset = 'none' | 'light' | 'medium' | 'strong' | 'max';
export type GlassColorMode = 'solid' | 'gradient';
export type BorderStyleMode = 'solid' | 'dashed' | 'double' | 'glow';
export type ShadowPosition = 'outer' | 'inner' | 'both';

export type CalendarViewMode = 'month' | 'week' | 'day' | 'combined';
export type DateShape = 'circle' | 'square' | 'rounded' | 'rect';
export type WeekdayFormat = 'short' | 'long' | 'full';
export type TextAlignMode = 'left' | 'center' | 'right';
export type WeekNumberStyle = 'plain' | 'muted' | 'boxed';
export type WeekNumberPosition = 'left' | 'right';
export type IndicatorPosition = 'bottom' | 'top' | 'side';
export type PaletteSource = 'custom' | 'preset' | 'wallpaper';
export type TimeFormatMode = '24h' | '12h';
export type TasksDisplayMode = 'section' | 'inline' | 'only';

export type ContentBlockId = 'header' | 'calendar' | 'events' | 'tasks';
export type EventFieldId =
  | 'colorBar'
  | 'time'
  | 'title'
  | 'duration'
  | 'location'
  | 'description'
  | 'calendarName'
  | 'countdown';

export interface GlassConfig {
  opacity: number; // 0-100
  blurPreset: BlurPreset;
  blurRadius: number; // 0-40 px
  style: GlassStyle;
  colorMode: GlassColorMode;
  tintColor: string;
  tintColorEnd: string;
  gradientAngle: number;
  tintIntensity: number; // 0-100
  cornerRadius: number; // 0-40 px
  borderEnabled: boolean;
  borderColor: string;
  borderWidth: number; // 0.5-5 px
  borderStyle: BorderStyleMode;
  borderGlowIntensity: number; // 0-100
  iridescent: boolean;
  iridescentIntensity: number; // 0-100
  shadowEnabled: boolean;
  shadowIntensity: number; // 0-100
  shadowAngle: number; // 0-360 deg
  shadowSpread: number; // 0-24 px
  shadowSoftness: number; // 0-60 px
  shadowColor: string;
  shadowPosition: ShadowPosition;
  reflectionEnabled: boolean;
  reflectionIntensity: number; // 0-100
  reflectionAngle: number; // 0-360 deg
  bgImage?: string; // Cropped data URL
  bgImageOpacity?: number; // 0-100
  bgAutoContrast?: boolean;
  bgImageLuminance?: number; // 0-1 average perceived brightness
}

export type FontStylePreset =
  | 'default'
  | 'sans'
  | 'serif'
  | 'mono'
  | 'italic'
  | 'bold'
  | 'condensed';

export interface DateAppearanceConfig {
  shape: DateShape;
  cornerRadius: number;
  bgColor: string;
  textColor: string;
  fontSize: number; // 10-18 px
  fontFamily?: FontStylePreset;
  borderEnabled: boolean;
  borderColor: string;
  borderWidth: number;
  weekendTextColor: string;
  weekendBgColor: string;
  eventDayBgColor: string;
  eventDayBorderEnabled: boolean;
  eventDayBorderColor: string;
  gap: number; // 0-10 px
}

export interface EventIndicatorsConfig {
  showDots: boolean;
  showBars: boolean;
  showNames: boolean;
  showCustomBadge: boolean;
  dotSize: number; // 3-8 px
  barHeight: number; // 2-6 px
  position: IndicatorPosition;
  maxPerDay: number; // 1-4
  randomColors?: boolean;
}

export interface WeekdayHeaderConfig {
  visible: boolean;
  format: WeekdayFormat;
  fontSize: number; // 8-14 px
  fontWeight: 400 | 500 | 600 | 700;
  fontFamily?: FontStylePreset;
  color: string;
  letterSpacing: number; // 0-3 px
  align: TextAlignMode;
}

export interface NavigationConfig {
  showArrows: boolean;
  showTodayButton: boolean;
  allowMonthYearPicker: boolean;
  enableSwipe: boolean;
}

export interface WeekNumbersConfig {
  enabled: boolean;
  position: WeekNumberPosition;
  fontSize: number; // 8-12 px
  fontFamily?: FontStylePreset;
  color: string;
  style: WeekNumberStyle;
}

export interface SpecialDaysConfig {
  showFrenchHolidays: boolean;
  frenchHolidayColor: string;
  showBirthdays: boolean;
  birthdayColor: string;
  showSchoolHolidays: boolean;
  schoolHolidayColor: string;
  showPersonalDates: boolean;
  personalDateColor: string;
  showLeaves: boolean;
  leaveColor: string;
}

export interface TodayHighlightConfig {
  enabled: boolean;
  shape: DateShape;
  bgColor: string;
  textColor: string;
  borderEnabled: boolean;
  borderColor: string;
  borderWidth: number;
  glowEnabled: boolean;
  glowIntensity: number; // 0-100
  sizeScale: number; // 80-120 %
}

export interface CalendarColorsConfig {
  headerColor: string;
  headerFont?: FontStylePreset;
  subtitleColor: string;
  outOfMonthColor: string;
  paletteSource: PaletteSource;
}

export interface CalendarConfig {
  viewMode: CalendarViewMode;
  dates: DateAppearanceConfig;
  indicators: EventIndicatorsConfig;
  weekdays: WeekdayHeaderConfig;
  navigation: NavigationConfig;
  colors: CalendarColorsConfig;
  weekNumbers: WeekNumbersConfig;
  specialDays: SpecialDaysConfig;
  today: TodayHighlightConfig;
}

export interface SpacingConfig {
  outerMargin: number; // 0-24 px
  paddingLinked: boolean;
  paddingTop: number; // 4-32 px
  paddingRight: number;
  paddingBottom: number;
  paddingLeft: number;
  elementGap: number; // 2-20 px
  weekColWidth: number; // 18-38 px
  rowHeight: number; // 24-52 px
  launcherPaddingCompensate: boolean;
}

export interface LayoutConfig {
  gridCols: number; // 2-5
  gridRows: number; // 1-5
  contentOrder: ContentBlockId[];
  visibleBlocks: Record<ContentBlockId, boolean>;
  splitRatio: number; // 30-75 % height allocated to calendar in combined mode
  spacing: SpacingConfig;
}

export interface EventFieldsConfig {
  order: EventFieldId[];
  visible: Record<EventFieldId, boolean>;
  timeFormat: TimeFormatMode;
  maxTitleLines: 1 | 2;
  showAllDayBadge: boolean;
  emptyMessage: string;
  fontSize: number; // 10-15 px
  textColor: string;
  secondaryColor: string;
}

export interface SourcesConfig {
  enabledCalendarIds: string[];
  syncIntervalMinutes: number; // 0 = realtime, 15, 30, 60, 360, -1 = manual
  syncOnlyOnWifi: boolean;
  notificationsEnabled?: boolean;
  notificationMinutesBefore?: number[]; // Multi-select reminder offsets (e.g. [0, 15, 60, 1440])
  notificationsSound?: boolean;
  notifyAllDayHour?: number; // 0-23 hour for all-day event reminders
  horizonDays: number; // 1 | 7 | 14 | 30
  maxEvents: number; // 1-12
  showAllDay: boolean;
  showDeclined: boolean;
  keywordFilter: string;
  fields: EventFieldsConfig;
  tasksEnabled: boolean;
  tasksMode: TasksDisplayMode;
  hideCompletedTasks: boolean;
  overdueColor: string;
}

export interface WidgetConfig {
  id: string;
  name: string;
  glass: GlassConfig;
  calendar: CalendarConfig;
  layout: LayoutConfig;
  sources: SourcesConfig;
}

export interface SavedPalette {
  id: string;
  name: string;
  tintColor: string;
  tintColorEnd: string;
  todayColor: string;
  headerColor: string;
  textColor: string;
}

export type WallpaperId = 'alpine-dusk' | 'pearl-silk' | 'botanical-mist';

export interface WallpaperOption {
  id: WallpaperId;
  label: string;
  src: string;
  isLight: boolean;
  accentHex: string;
  secondaryHex: string;
}

export interface CalendarSourceDef {
  id: string;
  name: string;
  account: string;
  color: string;
  kind: 'system' | 'ics' | 'holiday' | 'school';
}

export type EventRecurrence = 'none' | 'daily' | 'weekly' | 'monthly' | 'yearly';

export interface CalendarEventItem {
  id: string;
  baseId?: string;
  calendarId: string;
  title: string;
  dateKey: string; // YYYY-MM-DD
  startTime?: string; // HH:mm
  endTime?: string; // HH:mm
  durationLabel?: string;
  location?: string;
  description?: string;
  allDay?: boolean;
  declined?: boolean;
  customColor?: string;
  recurrence?: EventRecurrence;
  creator?: string;
  specialKind?: 'holiday' | 'birthday' | 'school' | 'personal' | 'leave';
}

export interface TaskItem {
  id: string;
  title: string;
  dueDateKey: string; // YYYY-MM-DD
  dueTime?: string;
  completed: boolean;
  overdue?: boolean;
  priority: 'high' | 'normal';
}
