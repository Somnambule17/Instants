package com.verrecal.app.model

import kotlinx.serialization.Serializable

@Serializable
data class WidgetConfig(
    val id: String = "widget-main",
    val name: String = "Agenda Principal",
    val glass: GlassConfig = GlassConfig(),
    val calendar: CalendarConfig = CalendarConfig(),
    val layout: LayoutConfig = LayoutConfig(),
    val sources: SourcesConfig = SourcesConfig()
)

@Serializable
data class GlassConfig(
    val opacity: Float = 26f,
    val blurPreset: String = "strong",
    val blurRadius: Float = 22f,
    val style: String = "dynamic",
    val colorMode: String = "gradient",
    val tintColor: String = "#dce8f8",
    val tintColorEnd: String = "#1e2d44",
    val gradientAngle: Float = 145f,
    val tintIntensity: Float = 48f,
    val cornerRadius: Float = 28f,
    val borderEnabled: Boolean = true,
    val borderColor: String = "#ffffff",
    val borderWidth: Float = 1.2f,
    val borderStyle: String = "solid",
    val borderGlowIntensity: Float = 38f,
    val iridescent: Boolean = true,
    val iridescentIntensity: Float = 45f,
    val shadowEnabled: Boolean = true,
    val shadowIntensity: Float = 40f,
    val shadowAngle: Float = 135f,
    val shadowSpread: Float = 4f,
    val shadowSoftness: Float = 28f,
    val shadowColor: String = "#020617",
    val shadowPosition: String = "both",
    val reflectionEnabled: Boolean = true,
    val reflectionIntensity: Float = 42f,
    val reflectionAngle: Float = 130f,
    val bgImagePath: String? = null,
    val bgImageOpacity: Float = 65f,
    val bgAutoContrast: Boolean = true,
    val bgImageLuminance: Float = -1f
)

@Serializable
data class DateAppearanceConfig(
    val shape: String = "rounded",
    val cornerRadius: Float = 9f,
    val bgColor: String = "#00000000",
    val textColor: String = "#f8fafc",
    val fontSize: Float = 12f,
    val fontFamily: String = "default",
    val borderEnabled: Boolean = false,
    val borderColor: String = "#33ffffff",
    val borderWidth: Float = 1f,
    val weekendTextColor: String = "#cbd5e1",
    val weekendBgColor: String = "#10ffffff",
    val eventDayBgColor: String = "#00000000",
    val eventDayBorderEnabled: Boolean = false,
    val eventDayBorderColor: String = "#7da2d9",
    val gap: Float = 2f
)

@Serializable
data class EventIndicatorsConfig(
    val showDots: Boolean = true,
    val showBars: Boolean = false,
    val showNames: Boolean = false,
    val showCustomBadge: Boolean = true,
    val dotSize: Float = 4f,
    val barHeight: Float = 2f,
    val position: String = "bottom",
    val maxPerDay: Int = 3,
    val randomColors: Boolean = false
)

@Serializable
data class WeekdayHeaderConfig(
    val visible: Boolean = true,
    val format: String = "long",
    val fontSize: Float = 10f,
    val fontWeight: Int = 600,
    val fontFamily: String = "default",
    val color: String = "#b8f1f5f9",
    val letterSpacing: Float = 0.6f,
    val align: String = "center"
)

@Serializable
data class NavigationConfig(
    val showArrows: Boolean = true,
    val showTodayButton: Boolean = true,
    val allowMonthYearPicker: Boolean = true,
    val enableSwipe: Boolean = true
)

@Serializable
data class CalendarColorsConfig(
    val headerColor: String = "#ffffff",
    val headerFont: String = "default",
    val subtitleColor: String = "#c7e2e8f0",
    val outOfMonthColor: String = "#57cbd5e1",
    val paletteSource: String = "custom"
)

@Serializable
data class WeekNumbersConfig(
    val enabled: Boolean = false,
    val position: String = "left",
    val fontSize: Float = 9f,
    val fontFamily: String = "default",
    val color: String = "#9ecbd5e1",
    val style: String = "muted"
)

@Serializable
data class SpecialDaysConfig(
    val showFrenchHolidays: Boolean = true,
    val frenchHolidayColor: String = "#fb7185",
    val showBirthdays: Boolean = true,
    val birthdayColor: String = "#f472b6",
    val showSchoolHolidays: Boolean = false,
    val schoolHolidayColor: String = "#fbbf24",
    val showPersonalDates: Boolean = true,
    val personalDateColor: String = "#60a5fa",
    val showLeaves: Boolean = true,
    val leaveColor: String = "#34d399"
)

@Serializable
data class TodayHighlightConfig(
    val enabled: Boolean = true,
    val shape: String = "circle",
    val bgColor: String = "#e2a384",
    val textColor: String = "#0f172a",
    val borderEnabled: Boolean = false,
    val borderColor: String = "#ffffff",
    val borderWidth: Float = 1.5f,
    val glowEnabled: Boolean = true,
    val glowIntensity: Float = 55f,
    val sizeScale: Float = 100f
)

@Serializable
data class CalendarConfig(
    val viewMode: String = "month",
    val dates: DateAppearanceConfig = DateAppearanceConfig(),
    val indicators: EventIndicatorsConfig = EventIndicatorsConfig(),
    val weekdays: WeekdayHeaderConfig = WeekdayHeaderConfig(),
    val navigation: NavigationConfig = NavigationConfig(),
    val colors: CalendarColorsConfig = CalendarColorsConfig(),
    val weekNumbers: WeekNumbersConfig = WeekNumbersConfig(),
    val specialDays: SpecialDaysConfig = SpecialDaysConfig(),
    val today: TodayHighlightConfig = TodayHighlightConfig()
)

@Serializable
data class SpacingConfig(
    val outerMargin: Float = 0f,
    val paddingLinked: Boolean = true,
    val paddingTop: Float = 4f,
    val paddingRight: Float = 4f,
    val paddingBottom: Float = 4f,
    val paddingLeft: Float = 4f,
    val elementGap: Float = 2f,
    val weekColWidth: Float = 18f,
    val rowHeight: Float = 52f,
    val launcherPaddingCompensate: Boolean = true
)

@Serializable
data class LayoutConfig(
    val gridCols: Int = 4,
    val gridRows: Int = 4,
    val splitRatio: Float = 58f,
    val spacing: SpacingConfig = SpacingConfig()
)

@Serializable
data class EventFieldsConfig(
    val timeFormat: String = "24h",
    val maxTitleLines: Int = 1,
    val showAllDayBadge: Boolean = true,
    val emptyMessage: String = "Aucun événement prévu sur cette période",
    val fontSize: Float = 12f,
    val textColor: String = "#f8fafc",
    val secondaryColor: String = "#b8e2e8f0"
)

@Serializable
data class SourcesConfig(
    val enabledCalendarIds: List<String> = emptyList(),
    val syncIntervalMinutes: Int = 30, // 0 = realtime, 15, 30, 60, 360, -1 = manual
    val syncOnlyOnWifi: Boolean = false,
    val horizonDays: Int = 14,
    val maxEvents: Int = 4,
    val showAllDay: Boolean = true,
    val showDeclined: Boolean = false,
    val keywordFilter: String = "",
    val fields: EventFieldsConfig = EventFieldsConfig(),
    val tasksEnabled: Boolean = true,
    val notificationsEnabled: Boolean = true,
    val notificationMinutesBefore: List<Int> = listOf(15),
    val notificationsSound: Boolean = true,
    val notifyAllDayHour: Int = 9
)
