import React, { useMemo, useRef, useState } from 'react';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Plus,
  MapPin,
  Clock,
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
  expandEventsForRange,
  getFontStyleCss,
  getISOWeekNumber,
  getRandomEventColor,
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
  onOpenDayDetail?: (date: Date) => void;
  onAddEvent?: (date: Date) => void;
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
  onOpenDayDetail,
  onAddEvent,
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

  const expandedEvents = useMemo(() => {
    const rangeStart = new Date(viewDate.getFullYear(), viewDate.getMonth() - 1, 1);
    const rangeEnd = new Date(viewDate.getFullYear(), viewDate.getMonth() + 2, 15);
    return expandEventsForRange(events, rangeStart, rangeEnd);
  }, [events, viewDate]);

  const filteredEvents = useMemo(() => {
    const keyword = sources.keywordFilter.trim().toLowerCase();
    return expandedEvents.filter((ev) => {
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
  }, [expandedEvents, sources, calendar.specialDays]);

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
    if (calendar.indicators.randomColors) {
      return getRandomEventColor(`${ev.id}|${ev.title}|${ev.dateKey}|${ev.calendarId}`);
    }
    if (ev.customColor) return ev.customColor;
    if (ev.specialKind === 'holiday') return calendar.specialDays.frenchHolidayColor;
    if (ev.specialKind === 'birthday') return calendar.specialDays.birthdayColor;
    if (ev.specialKind === 'leave') return calendar.specialDays.leaveColor;
    if (ev.specialKind === 'personal') return calendar.specialDays.personalDateColor;
    return sourceMap.get(ev.calendarId)?.color || '#60a5fa';
  };

  const blurNorm = Math.min(1, Math.max(0, glass.blurRadius / 12));
  const smoothGlassFactor = blurNorm * blurNorm * (3 - 2 * blurNorm);
  const isFullyTransparent = glass.blurRadius <= 0;
  const effectiveGlass = isFullyTransparent
    ? glass
    : {
        ...glass,
        opacity: glass.opacity * smoothGlassFactor,
        shadowIntensity: glass.shadowIntensity * smoothGlassFactor,
      };
  const glassBackground = isFullyTransparent ? 'transparent' : computeGlassBackground(effectiveGlass);
  const glassShadow = isFullyTransparent ? 'none' : computeGlassShadow(effectiveGlass);
  const blurValue = isFullyTransparent
    ? 'none'
    : `blur(${glass.blurRadius.toFixed(2)}px) saturate(${100 + smoothGlassFactor * (15 + glass.tintIntensity * 0.45)}%)`;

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

    const showTodayBadge = isToday && calendar.today.enabled;
    const displayFontSize = isCompactWidth
      ? Math.max(9, calendar.dates.fontSize - 1.5)
      : calendar.dates.fontSize;
    const todayCircleSize = Math.round(displayFontSize * 1.85);

    const shapeRadius = getShapeRadius(calendar.dates.shape, calendar.dates.cornerRadius);

    let bgColor = calendar.dates.bgColor;
    if (isWeekend && calendar.dates.weekendBgColor) bgColor = calendar.dates.weekendBgColor;
    if (inSchoolHoliday) bgColor = hexToRgba(calendar.specialDays.schoolHolidayColor, 0.14);
    if (isSelected) bgColor = hexToRgba('#ffffff', 0.18);

    let textColor = isCurrentMonth ? calendar.dates.textColor : calendar.colors.outOfMonthColor;
    if (isWeekend && isCurrentMonth) textColor = calendar.dates.weekendTextColor;
    if (holidayEvent && isCurrentMonth) textColor = calendar.specialDays.frenchHolidayColor;

    let border = '1px solid transparent';
    if (calendar.dates.borderEnabled) {
      border = `${calendar.dates.borderWidth}px solid ${calendar.dates.borderColor}`;
    }
    if (hasEvents && calendar.dates.eventDayBorderEnabled) {
      border = `1px solid ${calendar.dates.eventDayBorderColor}`;
    }
    if (isSelected) {
      border = `1px solid ${hexToRgba(calendar.colors.headerColor, 0.5)}`;
    }

    const todayGlow =
      showTodayBadge && calendar.today.glowEnabled
        ? `0 0 ${6 + calendar.today.glowIntensity * 0.22}px ${hexToRgba(calendar.today.bgColor, (calendar.today.glowIntensity / 100) * 0.72)}`
        : undefined;

    const todayBorder =
      showTodayBadge && calendar.today.borderEnabled
        ? `${calendar.today.borderWidth}px solid ${calendar.today.borderColor}`
        : undefined;

    const scaleStyle = showTodayBadge ? `scale(${calendar.today.sizeScale / 100})` : undefined;

    const cellHeight = isWeekStrip ? Math.max(40, layout.spacing.rowHeight + 12) : layout.spacing.rowHeight;
    const indicatorWidth = calendar.indicators.showBars ? 8 : calendar.indicators.dotSize;
    const indicatorGap = 2;
    const approxWidgetWidth = Math.min(5, Math.max(2, layout.gridCols)) * 66;
    const weekColPx = calendar.weekNumbers.enabled && !isCompactWidth ? layout.spacing.weekColWidth : 0;
    const approxCellWidth = Math.max(
      14,
      (approxWidgetWidth - padLeft - padRight - weekColPx) / 7 - 6
    );
    const neededIndicatorsWidth =
      dayEvents.length * indicatorWidth + Math.max(0, dayEvents.length - 1) * indicatorGap;
    const showCountBubble =
      hasEvents &&
      (dayEvents.length > calendar.indicators.maxPerDay || neededIndicatorsWidth > approxCellWidth);
    const getBadgeTextColor = (hexRaw: string): string => {
      const hex = hexRaw.replace('#', '');
      const full = hex.length === 3 ? hex.split('').map((c) => c + c).join('') : hex;
      if (full.length < 6) return '#ffffff';
      const r = parseInt(full.slice(0, 2), 16) || 0;
      const g = parseInt(full.slice(2, 4), 16) || 0;
      const b = parseInt(full.slice(4, 6), 16) || 0;
      return (0.299 * r + 0.587 * g + 0.114 * b) / 255 > 0.62 ? '#0f172a' : '#ffffff';
    };
    const renderIndicatorContent = () => {
      if (showCountBubble) {
        const bubbleColor = getEventColor(dayEvents[0]);
        return (
          <span
            className="inline-flex items-center justify-center rounded-full px-1 leading-none tabular-nums font-bold"
            style={{
              minWidth: 13,
              height: 13,
              fontSize: 8.5,
              backgroundColor: bubbleColor,
              color: getBadgeTextColor(bubbleColor),
            }}
          >
            {dayEvents.length}
          </span>
        );
      }
      return dayEvents.map((ev) => (
        <span
          key={ev.id}
          style={{
            width: calendar.indicators.showBars ? 8 : calendar.indicators.dotSize,
            height: calendar.indicators.showBars ? calendar.indicators.barHeight : calendar.indicators.dotSize,
            borderRadius: 9999,
            backgroundColor: getEventColor(ev),
          }}
        />
      ));
    };

    return (
      <button
        key={key}
        type="button"
        onClick={() => {
          onSelectDate(date);
          onOpenDayDetail?.(date);
        }}
        className="relative flex flex-col items-center justify-center transition-transform duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400"
        style={{
          height: isWeekStrip ? cellHeight : '100%',
          maxHeight: cellHeight,
          minHeight: 0,
          borderRadius: shapeRadius,
          backgroundColor: bgColor,
          color: textColor,
          border,
          minWidth: 0,
        }}
        title={holidayEvent ? `${date.getDate()} — ${holidayEvent.title}` : undefined}
      >
        {/* Top indicators */}
        {hasEvents && calendar.indicators.position === 'top' && (calendar.indicators.showDots || calendar.indicators.showBars) && (
          <div className="absolute top-0.5 flex items-center justify-center gap-0.5 px-0.5 max-w-full">
            {renderIndicatorContent()}
          </div>
        )}

        {/* Day number */}
        <span
          className="inline-flex items-center justify-center leading-none tabular-nums font-medium transition-transform duration-150 shrink-0"
          style={{
            fontSize: displayFontSize,
            ...getFontStyleCss(calendar.dates.fontFamily),
            ...(showTodayBadge
              ? {
                  width: todayCircleSize,
                  height: todayCircleSize,
                  borderRadius: 9999,
                  backgroundColor: calendar.today.bgColor,
                  color: calendar.today.textColor,
                  border: todayBorder,
                  boxShadow: todayGlow,
                  transform: scaleStyle,
                }
              : {}),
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

        {/* Custom badge count (only when dots are disabled so we never duplicate the count bubble) */}
        {calendar.indicators.showCustomBadge && dayEvents.length > 2 && !calendar.indicators.showDots && !showCountBubble && (
          <span
            className="absolute top-0.5 right-0.5 rounded-full px-1 leading-tight tabular-nums font-semibold"
            style={{
              fontSize: 7.5,
              backgroundColor: getEventColor(dayEvents[0]),
              color: getBadgeTextColor(getEventColor(dayEvents[0])),
            }}
          >
            {dayEvents.length}
          </span>
        )}

        {/* Bottom indicators */}
        {hasEvents && calendar.indicators.position === 'bottom' && (calendar.indicators.showDots || calendar.indicators.showBars) && (
          <div className="flex items-center justify-center gap-0.5 mt-0.5 px-0.5 max-w-full">
            {renderIndicatorContent()}
          </div>
        )}

        {/* Side indicator */}
        {hasEvents && calendar.indicators.position === 'side' && (
          showCountBubble ? (
            <span
              className="absolute right-0.5 top-1/2 -translate-y-1/2 inline-flex items-center justify-center rounded-full px-1 leading-none tabular-nums font-bold"
              style={{
                minWidth: 12,
                height: 12,
                fontSize: 8,
                backgroundColor: getEventColor(dayEvents[0]),
                color: getBadgeTextColor(getEventColor(dayEvents[0])),
              }}
            >
              {dayEvents.length}
            </span>
          ) : (
            <span
              className="absolute right-0.5 top-1/2 -translate-y-1/2 rounded-full"
              style={{
                width: Math.max(2, calendar.indicators.dotSize - 1),
                height: Math.max(8, cellHeight * 0.42),
                backgroundColor: getEventColor(dayEvents[0]),
              }}
            />
          )
        )}
      </button>
    );
  };

  const renderHeaderBlock = () => {
    const monthLabel =
      viewDate.getMonth() === 0
        ? `${MONTH_NAMES_FR[0]} ${viewDate.getFullYear()}`
        : MONTH_NAMES_FR[viewDate.getMonth()];
    const label =
      calendar.viewMode === 'day'
        ? `${selectedDate.getDate()} ${MONTH_NAMES_FR[selectedDate.getMonth()]}`
        : monthLabel;

    return (
      <div key="header" className="relative flex items-center justify-center shrink-0 min-h-[26px]">
        <div className="flex items-center justify-center gap-1 px-12 min-w-0">
          {calendar.navigation.showArrows && (
            <button
              type="button"
              onClick={() => navigateStep(-1)}
              aria-label="Mois précédent"
              className="w-6 h-6 rounded-md flex items-center justify-center transition-all hover:bg-white/15 active:scale-90 shrink-0"
              style={{ color: calendar.colors.headerColor }}
            >
              <ChevronLeft className="w-3.5 h-3.5" />
            </button>
          )}

          {calendar.navigation.allowMonthYearPicker ? (
            <button
              type="button"
              onClick={() => setPickerOpen((o) => !o)}
              className="font-semibold tracking-tight truncate hover:opacity-80 transition-opacity text-center px-0.5"
              style={{
                fontSize: isCompactWidth ? 12.5 : 15,
                color: calendar.colors.headerColor,
                ...getFontStyleCss(calendar.colors.headerFont),
              }}
            >
              {label}
            </button>
          ) : (
            <span
              className="font-semibold tracking-tight truncate text-center px-0.5"
              style={{
                fontSize: isCompactWidth ? 12.5 : 15,
                color: calendar.colors.headerColor,
                ...getFontStyleCss(calendar.colors.headerFont),
              }}
            >
              {label}
            </span>
          )}

          {calendar.navigation.showArrows && (
            <button
              type="button"
              onClick={() => navigateStep(1)}
              aria-label="Mois suivant"
              className="w-6 h-6 rounded-md flex items-center justify-center transition-all hover:bg-white/15 active:scale-90 shrink-0"
              style={{ color: calendar.colors.headerColor }}
            >
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        <button
          type="button"
          onClick={() => onAddEvent?.(today)}
          aria-label="Ajouter un événement aujourd’hui"
          title="Ajouter un événement à la date du jour"
          className="absolute right-6 w-6 h-6 rounded-full flex items-center justify-center transition-all hover:scale-105 active:scale-90 shrink-0"
          style={{
            color: calendar.colors.headerColor,
            backgroundColor: hexToRgba(calendar.colors.headerColor, 0.16),
          }}
        >
          <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
        </button>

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
        className="flex flex-col min-h-0 overflow-hidden"
        style={{
          gap: Math.max(1, calendar.dates.gap),
          flex: '1 1 0%',
        }}
      >
        {calendar.weekdays.visible && (
          <div className="grid items-center shrink-0" style={{ gridTemplateColumns, columnGap: calendar.dates.gap }}>
            {showWeekCol && calendar.weekNumbers.position === 'left' && (
              <span
                className="text-center tabular-nums"
                style={{
                  fontSize: calendar.weekNumbers.fontSize,
                  color: calendar.weekNumbers.color,
                  ...getFontStyleCss(calendar.weekNumbers.fontFamily),
                }}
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
                  ...getFontStyleCss(calendar.weekdays.fontFamily),
                }}
              >
                {weekdayFormat === 'full' ? lbl.slice(0, 4) : lbl}
              </span>
            ))}
            {showWeekCol && calendar.weekNumbers.position === 'right' && (
              <span
                className="text-center tabular-nums"
                style={{
                  fontSize: calendar.weekNumbers.fontSize,
                  color: calendar.weekNumbers.color,
                  ...getFontStyleCss(calendar.weekNumbers.fontFamily),
                }}
              >
                S
              </span>
            )}
          </div>
        )}

        <div className="flex-1 flex flex-col min-h-0 overflow-hidden" style={{ gap: calendar.dates.gap }}>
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
                  ...getFontStyleCss(calendar.weekNumbers.fontFamily),
                }}
              >
                {String(isoWeek).padStart(2, '0')}
              </div>
            ) : null;

            return (
              <div
                key={rowIdx}
                className="grid items-stretch flex-1 min-h-0"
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
    // Event details are displayed strictly in the centered popup bubble when tapping a day.
    return null;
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
          {/* Optional custom cropped background photo */}
          {glass.bgImage && (
            <>
              <img
                src={glass.bgImage}
                alt=""
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 w-full h-full object-cover"
                style={{
                  opacity: (glass.bgImageOpacity ?? 65) / 100,
                }}
              />
              {(glass.bgAutoContrast ?? true) && (() => {
                const imgOp = (glass.bgImageOpacity ?? 65) / 100;
                const lum = typeof glass.bgImageLuminance === 'number' ? glass.bgImageLuminance : 0.5;
                const hex = (calendar.dates.textColor || '#f8fafc').replace('#', '');
                const fullHex = hex.length === 3 ? hex.split('').map((c) => c + c).join('') : hex;
                const r = parseInt(fullHex.slice(0, 2), 16) || 248;
                const g = parseInt(fullHex.slice(2, 4), 16) || 250;
                const b = parseInt(fullHex.slice(4, 6), 16) || 252;
                const textLum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
                const expectsLightText = textLum > 0.5;

                if (expectsLightText && lum > 0.42) {
                  const strength = Math.min(1, Math.max(0, (lum - 0.42) / 0.58));
                  const veil = (0.18 + strength * 0.42) * imgOp;
                  return (
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0"
                      style={{ backgroundColor: `rgba(6, 10, 18, ${veil.toFixed(3)})` }}
                    />
                  );
                }
                if (!expectsLightText && lum < 0.58) {
                  const strength = Math.min(1, Math.max(0, (0.58 - lum) / 0.58));
                  const veil = (0.2 + strength * 0.44) * imgOp;
                  return (
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0"
                      style={{ backgroundColor: `rgba(255, 255, 255, ${veil.toFixed(3)})` }}
                    />
                  );
                }
                return null;
              })()}
            </>
          )}

          {/* Specular Liquid Glass reflection sheen */}
          {!isFullyTransparent && glass.reflectionEnabled && glass.reflectionIntensity > 0 && (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0"
              style={{
                background: `linear-gradient(${glass.reflectionAngle}deg, ${hexToRgba('#ffffff', (glass.reflectionIntensity / 100) * 0.34 * smoothGlassFactor)} 0%, ${hexToRgba('#ffffff', (glass.reflectionIntensity / 100) * 0.08 * smoothGlassFactor)} 28%, transparent 55%, ${hexToRgba('#ffffff', (glass.reflectionIntensity / 100) * 0.12 * smoothGlassFactor)} 100%)`,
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
