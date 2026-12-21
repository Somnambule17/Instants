import React, { useMemo, useRef, useState } from 'react';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  MapPin,
  Clock,
  Calendar as CalendarIcon,
} from 'lucide-react';
import {
  CalendarEventItem,
  ContentBlockId,
  EventFieldId,
  TaskItem,
  WidgetConfig,
} from '../types/widgetConfig';
import {
  CALENDAR_SOURCES,
  MONTH_NAMES_FR,
  WEEKDAY_LABELS_FR,
  addDays,
  getISOWeekNumber,
  isFrenchSchoolHoliday,
  toDateKey,
} from '../data/calendarData';
import {
  computeGlassBackground,
  computeGlassShadow,
  formatTimeDisplay,
  getCountdownLabel,
  getShapeRadius,
  hexToRgba,
} from '../utils/colorUtils';

interface LiquidGlassWidgetProps {
  config: WidgetConfig;
  events: CalendarEventItem[];
  tasks: TaskItem[];
  onToggleTask: (taskId: string) => void;
  viewDate: Date;
  selectedDate: Date;
  onChangeViewDate: (next: Date) => void;
  onSelectDate: (next: Date) => void;
  today: Date;
}

export const LiquidGlassWidget: React.FC<LiquidGlassWidgetProps> = ({
  config,
  events,
  tasks,
  onToggleTask,
  viewDate,
  selectedDate,
  onChangeViewDate,
  onSelectDate,
  today,
}) => {
  const { glass, calendar, layout, sources } = config;
  const [pickerOpen, setPickerOpen] = useState(false);
  const swipeStartX = useRef<number | null>(null);

  const todayKey = toDateKey(today);
  const selectedKey = toDateKey(selectedDate);

  const sourceMap = useMemo(() => {
    const map = new Map<string, { color: string; name: string }>();
    for (const s of CALENDAR_SOURCES) {
      map.set(s.id, { color: s.color, name: s.name });
    }
    return map;
  }, []);

  const filteredEvents = useMemo(() => {
    const keyword = sources.keywordFilter.trim().toLowerCase();
    return events.filter((ev) => {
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
  }, [events, sources, calendar.specialDays]);

  const eventsByDate = useMemo(() => {
    const map = new Map<string, CalendarEventItem[]>();
    for (const ev of filteredEvents) {
      const list = map.get(ev.dateKey) || [];
      list.push(ev);
      map.set(ev.dateKey, list);
    }
    return map;
  }, [filteredEvents]);

  const upcomingEvents = useMemo(() => {
    if (calendar.viewMode === 'day') {
      return (eventsByDate.get(selectedKey) || []).slice(0, sources.maxEvents);
    }
    const base = new Date(selectedDate.getFullYear(), selectedDate.getMonth(), selectedDate.getDate());
    const maxDate = addDays(base, sources.horizonDays);
    const minKey = toDateKey(base);
    const maxKey = toDateKey(maxDate);

    return filteredEvents
      .filter((ev) => ev.dateKey >= minKey && ev.dateKey <= maxKey)
      .sort((a, b) => a.dateKey.localeCompare(b.dateKey) || (a.startTime || '').localeCompare(b.startTime || ''))
      .slice(0, sources.maxEvents);
  }, [filteredEvents, eventsByDate, calendar.viewMode, selectedDate, selectedKey, sources.horizonDays, sources.maxEvents]);

  const visibleTasks = useMemo(() => {
    return tasks.filter((t) => (sources.hideCompletedTasks ? !t.completed : true));
  }, [tasks, sources.hideCompletedTasks]);

  const monthWeeks = useMemo(() => {
    const year = viewDate.getFullYear();
    const month = viewDate.getMonth();
    const firstOfMonth = new Date(year, month, 1);
    const startOffset = (firstOfMonth.getDay() + 6) % 7; // Monday = 0
    const startDate = addDays(firstOfMonth, -startOffset);
    const weeks: Date[][] = [];
    // Compact row count automatically on short heights (e.g. 2x2 or 4x2)
    const rowCount = layout.gridRows <= 2 && calendar.viewMode === 'month' ? 5 : 6;
    for (let w = 0; w < rowCount; w++) {
      const row: Date[] = [];
      for (let d = 0; d < 7; d++) {
        row.push(addDays(startDate, w * 7 + d));
      }
      if (w === 5 && row[0].getMonth() !== month) break;
      weeks.push(row);
    }
    return weeks;
  }, [viewDate, layout.gridRows, calendar.viewMode]);

  const currentWeek = useMemo(() => {
    const offset = (selectedDate.getDay() + 6) % 7;
    const monday = addDays(selectedDate, -offset);
    return Array.from({ length: 7 }, (_, i) => addDays(monday, i));
  }, [selectedDate]);

  const navigateStep = (direction: -1 | 1) => {
    if (calendar.viewMode === 'week') {
      const next = addDays(selectedDate, direction * 7);
      onSelectDate(next);
      onChangeViewDate(next);
    } else if (calendar.viewMode === 'day') {
      const next = addDays(selectedDate, direction);
      onSelectDate(next);
      onChangeViewDate(next);
    } else {
      onChangeViewDate(new Date(viewDate.getFullYear(), viewDate.getMonth() + direction, 1));
    }
  };

  const handlePointerDown = (e: React.PointerEvent) => {
    if (!calendar.navigation.enableSwipe) return;
    swipeStartX.current = e.clientX;
  };

  const handlePointerUp = (e: React.PointerEvent) => {
    if (!calendar.navigation.enableSwipe || swipeStartX.current === null) return;
    const delta = e.clientX - swipeStartX.current;
    swipeStartX.current = null;
    if (Math.abs(delta) > 48) {
      navigateStep(delta < 0 ? 1 : -1);
    }
  };

  const getEventColor = (ev: CalendarEventItem): string => {
    if (ev.specialKind === 'holiday') return calendar.specialDays.frenchHolidayColor;
    if (ev.specialKind === 'birthday') return calendar.specialDays.birthdayColor;
    if (ev.specialKind === 'leave') return calendar.specialDays.leaveColor;
    if (ev.specialKind === 'personal') return calendar.specialDays.personalDateColor;
    return sourceMap.get(ev.calendarId)?.color || '#60a5fa';
  };

  const glassBackground = computeGlassBackground(glass);
  const glassShadow = computeGlassShadow(glass);
  const blurValue = glass.blurRadius > 0 ? `blur(${glass.blurRadius}px) saturate(${115 + glass.tintIntensity * 0.45}%)` : 'none';

  const padTop = layout.spacing.paddingTop;
  const padRight = layout.spacing.paddingRight;
  const padBottom = layout.spacing.paddingBottom;
  const padLeft = layout.spacing.paddingLeft;
  const effectiveOuterMargin = layout.spacing.launcherPaddingCompensate
    ? Math.max(0, layout.spacing.outerMargin - 4)
    : layout.spacing.outerMargin;

  const isCompactWidth = layout.gridCols <= 2;
  const isCompactHeight = layout.gridRows <= 2;

  const renderEventFields = (ev: CalendarEventItem) => {
    const color = getEventColor(ev);
    const sourceName = sourceMap.get(ev.calendarId)?.name || 'Agenda';
    const timeText = ev.allDay
      ? sources.fields.showAllDayBadge
        ? 'Journée entière'
        : ''
      : `${formatTimeDisplay(ev.startTime, sources.fields.timeFormat)}`;

    const renderField = (field: EventFieldId) => {
      if (!sources.fields.visible[field]) return null;
      switch (field) {
        case 'colorBar':
          return (
            <span
              key={field}
              className="shrink-0 rounded-full"
              style={{ width: 3, alignSelf: 'stretch', minHeight: 14, backgroundColor: color }}
            />
          );
        case 'time':
          return timeText ? (
            <span
              key={field}
              className="shrink-0 tabular-nums font-medium"
              style={{ fontSize: Math.max(9, sources.fields.fontSize - 1.5), color: sources.fields.secondaryColor }}
            >
              {timeText}
            </span>
          ) : null;
        case 'title':
          return (
            <span
              key={field}
              className={`font-medium leading-tight ${sources.fields.maxTitleLines === 1 ? 'truncate' : 'line-clamp-2'}`}
              style={{ fontSize: sources.fields.fontSize, color: sources.fields.textColor }}
            >
              {ev.title}
            </span>
          );
        case 'duration':
          return ev.durationLabel ? (
            <span
              key={field}
              className="inline-flex items-center gap-0.5 tabular-nums shrink-0"
              style={{ fontSize: Math.max(9, sources.fields.fontSize - 2), color: sources.fields.secondaryColor }}
            >
              <Clock className="w-2.5 h-2.5" />
              {ev.durationLabel}
            </span>
          ) : null;
        case 'location':
          return ev.location ? (
            <span
              key={field}
              className="inline-flex items-center gap-0.5 truncate"
              style={{ fontSize: Math.max(9, sources.fields.fontSize - 2), color: sources.fields.secondaryColor }}
            >
              <MapPin className="w-2.5 h-2.5 shrink-0" />
              <span className="truncate">{ev.location}</span>
            </span>
          ) : null;
        case 'description':
          return ev.description ? (
            <span
              key={field}
              className="truncate"
              style={{ fontSize: Math.max(9, sources.fields.fontSize - 2), color: sources.fields.secondaryColor }}
            >
              {ev.description}
            </span>
          ) : null;
        case 'calendarName':
          return (
            <span
              key={field}
              className="truncate"
              style={{ fontSize: Math.max(9, sources.fields.fontSize - 2), color }}
            >
              {sourceName}
            </span>
          );
        case 'countdown':
          return (
            <span
              key={field}
              className="shrink-0 tabular-nums"
              style={{ fontSize: Math.max(9, sources.fields.fontSize - 2), color: sources.fields.secondaryColor }}
            >
              {getCountdownLabel(ev.dateKey, today)}
            </span>
          );
        default:
          return null;
      }
    };

    const hasColorBar = sources.fields.visible.colorBar;
    const inlineOrder = sources.fields.order.filter((f) => f !== 'colorBar' && f !== 'title' && f !== 'countdown');
    const titleFirst = sources.fields.order.indexOf('title') < sources.fields.order.indexOf('time');

    return (
      <div
        key={ev.id}
        onClick={() => {
          const [y, m, d] = ev.dateKey.split('-').map(Number);
          onSelectDate(new Date(y, m - 1, d));
        }}
        className="flex items-start gap-2 rounded-lg px-2 py-1.5 transition-colors cursor-pointer"
        style={{ backgroundColor: hexToRgba(color, 0.08) }}
      >
        {hasColorBar && renderField('colorBar')}
        <div className="min-w-0 flex-1 flex flex-col gap-0.5">
          <div className="flex items-baseline justify-between gap-2 min-w-0">
            <div className="flex items-baseline gap-1.5 min-w-0">
              {!titleFirst && renderField('time')}
              {renderField('title')}
              {titleFirst && renderField('time')}
            </div>
            {renderField('countdown')}
          </div>
          {inlineOrder.some((f) => f !== 'time' && sources.fields.visible[f]) && (
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 min-w-0">
              {inlineOrder
                .filter((f) => f !== 'time')
                .map((f) => renderField(f))}
            </div>
          )}
        </div>
      </div>
    );
  };

  const renderDateCell = (date: Date, isCurrentMonth: boolean, isWeekStrip = false) => {
    const key = toDateKey(date);
    const isToday = key === todayKey;
    const isSelected = key === selectedKey && !isToday;
    const dayOfWeek = (date.getDay() + 6) % 7;
    const isWeekend = dayOfWeek >= 5;
    const dayEvents = eventsByDate.get(key) || [];
    const hasEvents = dayEvents.length > 0;
    const holidayEvent = dayEvents.find((e) => e.specialKind === 'holiday');
    const inSchoolHoliday = calendar.specialDays.showSchoolHolidays && isFrenchSchoolHoliday(date);

    const shapeRadius =
      isToday && calendar.today.enabled
        ? getShapeRadius(calendar.today.shape, calendar.dates.cornerRadius)
        : getShapeRadius(calendar.dates.shape, calendar.dates.cornerRadius);

    let bgColor = calendar.dates.bgColor;
    if (isWeekend && calendar.dates.weekendBgColor) bgColor = calendar.dates.weekendBgColor;
    if (inSchoolHoliday) bgColor = hexToRgba(calendar.specialDays.schoolHolidayColor, 0.14);
    if (hasEvents && calendar.dates.eventDayBgColor) bgColor = calendar.dates.eventDayBgColor;
    if (isSelected) bgColor = hexToRgba('#ffffff', 0.18);
    if (isToday && calendar.today.enabled) bgColor = calendar.today.bgColor;

    let textColor = isCurrentMonth ? calendar.dates.textColor : calendar.colors.outOfMonthColor;
    if (isWeekend && isCurrentMonth) textColor = calendar.dates.weekendTextColor;
    if (holidayEvent && isCurrentMonth) textColor = calendar.specialDays.frenchHolidayColor;
    if (isToday && calendar.today.enabled) textColor = calendar.today.textColor;

    let border = '1px solid transparent';
    if (calendar.dates.borderEnabled) {
      border = `${calendar.dates.borderWidth}px solid ${calendar.dates.borderColor}`;
    }
    if (hasEvents && calendar.dates.eventDayBorderEnabled) {
      border = `1px solid ${calendar.dates.eventDayBorderColor}`;
    }
    if (isToday && calendar.today.enabled && calendar.today.borderEnabled) {
      border = `${calendar.today.borderWidth}px solid ${calendar.today.borderColor}`;
    }
    if (isSelected) {
      border = `1px solid ${hexToRgba(calendar.colors.headerColor, 0.5)}`;
    }

    const todayGlow =
      isToday && calendar.today.enabled && calendar.today.glowEnabled
        ? `0 0 ${6 + calendar.today.glowIntensity * 0.22}px ${hexToRgba(calendar.today.bgColor, (calendar.today.glowIntensity / 100) * 0.72)}`
        : undefined;

    const scaleStyle =
      isToday && calendar.today.enabled ? `scale(${calendar.today.sizeScale / 100})` : undefined;

    const cellHeight = isWeekStrip ? Math.max(40, layout.spacing.rowHeight + 12) : layout.spacing.rowHeight;
    const shownIndicators = dayEvents.slice(0, calendar.indicators.maxPerDay);

    return (
      <button
        key={key}
        type="button"
        onClick={() => onSelectDate(date)}
        className="relative flex flex-col items-center justify-center transition-transform duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400"
        style={{
          height: cellHeight,
          borderRadius: shapeRadius,
          backgroundColor: bgColor,
          color: textColor,
          border,
          boxShadow: todayGlow,
          transform: scaleStyle,
          minWidth: 0,
        }}
        title={holidayEvent ? `${date.getDate()} — ${holidayEvent.title}` : undefined}
      >
        {/* Top indicators */}
        {hasEvents && calendar.indicators.position === 'top' && (calendar.indicators.showDots || calendar.indicators.showBars) && (
          <div className="absolute top-0.5 flex items-center justify-center gap-0.5 px-0.5 max-w-full">
            {shownIndicators.map((ev) => (
              <span
                key={ev.id}
                style={{
                  width: calendar.indicators.showBars ? 8 : calendar.indicators.dotSize,
                  height: calendar.indicators.showBars ? calendar.indicators.barHeight : calendar.indicators.dotSize,
                  borderRadius: 9999,
                  backgroundColor: getEventColor(ev),
                }}
              />
            ))}
          </div>
        )}

        {/* Day number */}
        <span
          className="leading-none tabular-nums font-medium"
          style={{
            fontSize: isCompactWidth ? Math.max(9, calendar.dates.fontSize - 1.5) : calendar.dates.fontSize,
          }}
        >
          {date.getDate()}
        </span>

        {/* Optional mini event name on tall cells */}
        {calendar.indicators.showNames && hasEvents && !isCompactWidth && cellHeight >= 34 && (
          <span
            className="truncate max-w-full px-0.5 mt-0.5 leading-none"
            style={{ fontSize: 7.5, color: getEventColor(dayEvents[0]) }}
          >
            {dayEvents[0].title}
          </span>
        )}

        {/* Custom badge count */}
        {calendar.indicators.showCustomBadge && dayEvents.length > 2 && !calendar.indicators.showDots && (
          <span
            className="absolute top-0.5 right-0.5 rounded-full px-1 leading-tight tabular-nums font-semibold"
            style={{
              fontSize: 7.5,
              backgroundColor: getEventColor(dayEvents[0]),
              color: '#ffffff',
            }}
          >
            {dayEvents.length}
          </span>
        )}

        {/* Bottom indicators */}
        {hasEvents && calendar.indicators.position === 'bottom' && (calendar.indicators.showDots || calendar.indicators.showBars) && (
          <div className="flex items-center justify-center gap-0.5 mt-0.5 px-0.5 max-w-full">
            {shownIndicators.map((ev) => (
              <span
                key={ev.id}
                style={{
                  width: calendar.indicators.showBars ? 8 : calendar.indicators.dotSize,
                  height: calendar.indicators.showBars ? calendar.indicators.barHeight : calendar.indicators.dotSize,
                  borderRadius: 9999,
                  backgroundColor: getEventColor(ev),
                }}
              />
            ))}
          </div>
        )}

        {/* Side indicator */}
        {hasEvents && calendar.indicators.position === 'side' && (
          <span
            className="absolute right-0.5 top-1/2 -translate-y-1/2 rounded-full"
            style={{
              width: Math.max(2, calendar.indicators.dotSize - 1),
              height: Math.max(8, cellHeight * 0.42),
              backgroundColor: getEventColor(dayEvents[0]),
            }}
          />
        )}
      </button>
    );
  };

  const renderHeaderBlock = () => {
    const label =
      calendar.viewMode === 'day'
        ? `${selectedDate.getDate()} ${MONTH_NAMES_FR[selectedDate.getMonth()]}`
        : `${MONTH_NAMES_FR[viewDate.getMonth()]} ${viewDate.getFullYear()}`;
    const subLabel =
      calendar.viewMode === 'week'
        ? `Semaine ${getISOWeekNumber(selectedDate)}`
        : calendar.viewMode === 'day'
          ? WEEKDAY_LABELS_FR.full[(selectedDate.getDay() + 6) % 7]
          : `S${getISOWeekNumber(viewDate)}`;

    return (
      <div key="header" className="relative flex items-center justify-between gap-2 shrink-0">
        <div className="min-w-0 flex items-baseline gap-2">
          {calendar.navigation.allowMonthYearPicker ? (
            <button
              type="button"
              onClick={() => setPickerOpen((o) => !o)}
              className="font-display font-semibold tracking-tight truncate hover:opacity-80 transition-opacity text-left"
              style={{
                fontSize: isCompactWidth ? 13 : 16,
                color: calendar.colors.headerColor,
              }}
            >
              {label}
            </button>
          ) : (
            <span
              className="font-display font-semibold tracking-tight truncate"
              style={{
                fontSize: isCompactWidth ? 13 : 16,
                color: calendar.colors.headerColor,
              }}
            >
              {label}
            </span>
          )}
          {!isCompactWidth && (
            <span
              className="text-[11px] tabular-nums whitespace-nowrap shrink-0"
              style={{ color: calendar.colors.subtitleColor }}
            >
              {subLabel}
            </span>
          )}
        </div>

        <div className="flex items-center gap-1 shrink-0">
          {calendar.navigation.showTodayButton && !isCompactWidth && (
            <button
              type="button"
              onClick={() => {
                onChangeViewDate(today);
                onSelectDate(today);
                setPickerOpen(false);
              }}
              className="px-2 py-0.5 rounded-md text-[10px] font-medium transition-colors whitespace-nowrap shrink-0"
              style={{
                color: calendar.colors.headerColor,
                backgroundColor: hexToRgba(calendar.colors.headerColor, 0.12),
              }}
            >
              Aujourd’hui
            </button>
          )}
          {calendar.navigation.showArrows && (
            <>
              <button
                type="button"
                onClick={() => navigateStep(-1)}
                aria-label="Période précédente"
                className="w-6 h-6 rounded-md flex items-center justify-center transition-colors hover:bg-white/15"
                style={{ color: calendar.colors.headerColor }}
              >
                <ChevronLeft className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => navigateStep(1)}
                aria-label="Période suivante"
                className="w-6 h-6 rounded-md flex items-center justify-center transition-colors hover:bg-white/15"
                style={{ color: calendar.colors.headerColor }}
              >
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </>
          )}
        </div>

        {/* Direct month/year picker popover */}
        {pickerOpen && calendar.navigation.allowMonthYearPicker && (
          <div
            className="absolute left-0 top-full mt-1.5 z-30 rounded-xl p-2.5 w-52 shadow-xl border border-white/20"
            style={{
              backgroundColor: 'rgba(15, 23, 42, 0.92)',
              backdropFilter: 'blur(18px)',
            }}
          >
            <div className="flex items-center justify-between mb-2">
              <button
                type="button"
                onClick={() => onChangeViewDate(new Date(viewDate.getFullYear() - 1, viewDate.getMonth(), 1))}
                className="p-1 rounded hover:bg-white/10 text-white"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
              </button>
              <span className="text-xs font-semibold text-white tabular-nums">{viewDate.getFullYear()}</span>
              <button
                type="button"
                onClick={() => onChangeViewDate(new Date(viewDate.getFullYear() + 1, viewDate.getMonth(), 1))}
                className="p-1 rounded hover:bg-white/10 text-white"
              >
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className="grid grid-cols-3 gap-1">
              {MONTH_NAMES_FR.map((mName, idx) => (
                <button
                  key={mName}
                  type="button"
                  onClick={() => {
                    onChangeViewDate(new Date(viewDate.getFullYear(), idx, 1));
                    setPickerOpen(false);
                  }}
                  className={`px-1 py-1 rounded text-[10px] font-medium transition-colors ${
                    idx === viewDate.getMonth()
                      ? 'bg-white text-slate-900'
                      : 'text-slate-200 hover:bg-white/15'
                  }`}
                >
                  {mName.slice(0, 4)}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    );
  };

  const renderCalendarBlock = () => {
    if (calendar.viewMode === 'day') {
      return (
        <div
          key="calendar"
          className="flex items-center gap-3 rounded-xl px-3 py-2.5 shrink-0"
          style={{ backgroundColor: hexToRgba(calendar.colors.headerColor, 0.08) }}
        >
          <div
            className="w-12 h-12 rounded-xl flex flex-col items-center justify-center shrink-0 tabular-nums"
            style={{
              backgroundColor: calendar.today.enabled ? calendar.today.bgColor : hexToRgba('#ffffff', 0.15),
              color: calendar.today.enabled ? calendar.today.textColor : calendar.colors.headerColor,
            }}
          >
            <span className="text-[9px] font-semibold uppercase">
              {WEEKDAY_LABELS_FR.long[(selectedDate.getDay() + 6) % 7]}
            </span>
            <span className="text-xl font-bold leading-none">{selectedDate.getDate()}</span>
          </div>
          <div className="min-w-0">
            <div className="text-xs font-semibold truncate" style={{ color: calendar.colors.headerColor }}>
              {WEEKDAY_LABELS_FR.full[(selectedDate.getDay() + 6) % 7]} {selectedDate.getDate()}{' '}
              {MONTH_NAMES_FR[selectedDate.getMonth()]}
            </div>
            <div className="text-[11px] tabular-nums" style={{ color: calendar.colors.subtitleColor }}>
              Semaine {getISOWeekNumber(selectedDate)} · {upcomingEvents.length} événement
              {upcomingEvents.length > 1 ? 's' : ''}
            </div>
          </div>
        </div>
      );
    }

    const weekdayFormat = isCompactWidth ? 'short' : calendar.weekdays.format;
    const labels = WEEKDAY_LABELS_FR[weekdayFormat];
    const showWeekCol = calendar.weekNumbers.enabled && !isCompactWidth;
    const gridTemplateColumns = showWeekCol
      ? calendar.weekNumbers.position === 'left'
        ? `${layout.spacing.weekColWidth}px repeat(7, minmax(0, 1fr))`
        : `repeat(7, minmax(0, 1fr)) ${layout.spacing.weekColWidth}px`
      : 'repeat(7, minmax(0, 1fr))';

    const rowsToRender = calendar.viewMode === 'week' ? [currentWeek] : monthWeeks;

    return (
      <div
        key="calendar"
        className="flex flex-col min-h-0"
        style={{
          gap: Math.max(1, calendar.dates.gap),
          flex: calendar.viewMode === 'combined' ? `${layout.splitRatio} 1 0%` : '1 1 auto',
        }}
      >
        {calendar.weekdays.visible && (
          <div className="grid items-center shrink-0" style={{ gridTemplateColumns, columnGap: calendar.dates.gap }}>
            {showWeekCol && calendar.weekNumbers.position === 'left' && (
              <span
                className="text-center tabular-nums"
                style={{ fontSize: calendar.weekNumbers.fontSize, color: calendar.weekNumbers.color }}
              >
                S
              </span>
            )}
            {labels.map((lbl, idx) => (
              <span
                key={`${lbl}-${idx}`}
                className="truncate"
                style={{
                  fontSize: isCompactWidth ? 9 : calendar.weekdays.fontSize,
                  fontWeight: calendar.weekdays.fontWeight,
                  color: calendar.weekdays.color,
                  letterSpacing: `${calendar.weekdays.letterSpacing}px`,
                  textAlign: calendar.weekdays.align,
                }}
              >
                {weekdayFormat === 'full' ? lbl.slice(0, 4) : lbl}
              </span>
            ))}
            {showWeekCol && calendar.weekNumbers.position === 'right' && (
              <span
                className="text-center tabular-nums"
                style={{ fontSize: calendar.weekNumbers.fontSize, color: calendar.weekNumbers.color }}
              >
                S
              </span>
            )}
          </div>
        )}

        <div className="flex flex-col min-h-0" style={{ gap: calendar.dates.gap }}>
          {rowsToRender.map((week, rowIdx) => {
            const isoWeek = getISOWeekNumber(week[0]);
            const weekCell = showWeekCol ? (
              <div
                key={`w-${isoWeek}`}
                className="flex items-center justify-center tabular-nums shrink-0"
                style={{
                  fontSize: calendar.weekNumbers.fontSize,
                  color: calendar.weekNumbers.color,
                  backgroundColor:
                    calendar.weekNumbers.style === 'boxed' ? hexToRgba(calendar.weekNumbers.color, 0.14) : 'transparent',
                  borderRadius: 6,
                  opacity: calendar.weekNumbers.style === 'muted' ? 0.75 : 1,
                }}
              >
                {String(isoWeek).padStart(2, '0')}
              </div>
            ) : null;

            return (
              <div
                key={rowIdx}
                className="grid items-stretch"
                style={{ gridTemplateColumns, columnGap: calendar.dates.gap }}
              >
                {showWeekCol && calendar.weekNumbers.position === 'left' && weekCell}
                {week.map((day) =>
                  renderDateCell(day, day.getMonth() === viewDate.getMonth(), calendar.viewMode === 'week')
                )}
                {showWeekCol && calendar.weekNumbers.position === 'right' && weekCell}
              </div>
            );
          })}
        </div>
      </div>
    );
  };

  const renderEventsBlock = () => {
    if (isCompactHeight && calendar.viewMode === 'month') return null;
    return (
      <div
        key="events"
        className="flex flex-col gap-1.5 min-h-0 overflow-hidden"
        style={{
          flex: calendar.viewMode === 'combined' ? `${100 - layout.splitRatio} 1 0%` : '0 1 auto',
        }}
      >
        {upcomingEvents.length === 0 ? (
          <div
            className="flex items-center gap-2 px-2 py-2 rounded-lg text-[11px]"
            style={{
              color: sources.fields.secondaryColor,
              backgroundColor: hexToRgba(calendar.colors.headerColor, 0.05),
            }}
          >
            <CalendarIcon className="w-3.5 h-3.5 shrink-0 opacity-70" />
            <span>{sources.fields.emptyMessage}</span>
          </div>
        ) : (
          <div className="flex flex-col gap-1 overflow-hidden">
            {upcomingEvents.map((ev) => renderEventFields(ev))}
          </div>
        )}
      </div>
    );
  };

  const renderTasksBlock = () => {
    if (!sources.tasksEnabled || visibleTasks.length === 0 || isCompactHeight) return null;
    return (
      <div
        key="tasks"
        className="flex flex-col gap-1 pt-1.5 shrink-0"
        style={{ borderTop: `1px solid ${hexToRgba(calendar.colors.headerColor, 0.12)}` }}
      >
        {visibleTasks.slice(0, 2).map((task) => (
          <button
            key={task.id}
            type="button"
            onClick={() => onToggleTask(task.id)}
            className="flex items-center gap-2 text-left rounded-md px-1.5 py-0.5 transition-colors hover:bg-white/10"
          >
            <span
              className="w-3.5 h-3.5 rounded flex items-center justify-center shrink-0 transition-colors"
              style={{
                border: `1.5px solid ${task.completed ? '#34d399' : task.overdue ? sources.overdueColor : hexToRgba(calendar.colors.headerColor, 0.45)}`,
                backgroundColor: task.completed ? '#34d399' : 'transparent',
              }}
            >
              {task.completed && <Check className="w-2.5 h-2.5 text-slate-950 stroke-[3]" />}
            </span>
            <span
              className={`text-[11px] truncate flex-1 ${task.completed ? 'line-through opacity-55' : ''}`}
              style={{
                color: task.overdue && !task.completed ? sources.overdueColor : sources.fields.textColor,
              }}
            >
              {task.title}
            </span>
          </button>
        ))}
      </div>
    );
  };

  const renderBlock = (id: ContentBlockId) => {
    if (!layout.visibleBlocks[id]) return null;
    if (sources.tasksEnabled && sources.tasksMode === 'only' && id !== 'header' && id !== 'tasks') {
      return null;
    }
    switch (id) {
      case 'header':
        return renderHeaderBlock();
      case 'calendar':
        return renderCalendarBlock();
      case 'events':
        return renderEventsBlock();
      case 'tasks':
        return renderTasksBlock();
      default:
        return null;
    }
  };

  const outerRingActive = glass.borderEnabled && glass.iridescent;

  return (
    <div
      className="w-full h-full select-none"
      style={{ padding: effectiveOuterMargin }}
      onPointerDown={handlePointerDown}
      onPointerUp={handlePointerUp}
    >
      {/* Outer wrapper supports animated iridescent Liquid Glass border */}
      <div
        className={`relative w-full h-full ${outerRingActive ? 'iridescent-ring' : ''}`}
        style={{
          borderRadius: glass.cornerRadius,
          padding: outerRingActive ? Math.max(1, glass.borderWidth) : 0,
          background: outerRingActive
            ? `linear-gradient(125deg, ${hexToRgba('#a5f3fc', glass.iridescentIntensity / 100)}, ${hexToRgba('#f9a8d4', (glass.iridescentIntensity / 100) * 0.8)}, ${hexToRgba('#fde68a', (glass.iridescentIntensity / 100) * 0.72)}, ${hexToRgba('#93c5fd', glass.iridescentIntensity / 100)})`
            : 'transparent',
          boxShadow: glassShadow,
          transition: 'border-radius 180ms cubic-bezier(0.16, 1, 0.3, 1)',
        }}
      >
        <div
          className="relative w-full h-full overflow-hidden flex flex-col"
          style={{
            borderRadius: outerRingActive
              ? Math.max(0, glass.cornerRadius - glass.borderWidth)
              : glass.cornerRadius,
            background: glassBackground,
            backdropFilter: blurValue,
            WebkitBackdropFilter: blurValue,
            border:
              glass.borderEnabled && !glass.iridescent
                ? `${glass.borderWidth}px ${glass.borderStyle === 'glow' ? 'solid' : glass.borderStyle} ${glass.borderColor}`
                : 'none',
            paddingTop: padTop,
            paddingRight: padRight,
            paddingBottom: padBottom,
            paddingLeft: padLeft,
            gap: layout.spacing.elementGap,
          }}
        >
          {/* Specular Liquid Glass reflection sheen */}
          {glass.reflectionEnabled && glass.reflectionIntensity > 0 && (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0"
              style={{
                background: `linear-gradient(${glass.reflectionAngle}deg, ${hexToRgba('#ffffff', (glass.reflectionIntensity / 100) * 0.34)} 0%, ${hexToRgba('#ffffff', (glass.reflectionIntensity / 100) * 0.08)} 28%, transparent 55%, ${hexToRgba('#ffffff', (glass.reflectionIntensity / 100) * 0.12)} 100%)`,
              }}
            />
          )}

          {/* Ordered modular content blocks */}
          <div
            className="relative z-10 flex flex-col w-full h-full min-h-0"
            style={{ gap: layout.spacing.elementGap }}
          >
            {layout.contentOrder.map((blockId) => renderBlock(blockId))}
          </div>
        </div>
      </div>
    </div>
  );
};
