package com.verrecal.app.widget

import android.content.Context
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.LinearGradient
import android.graphics.Paint
import android.graphics.Path
import android.graphics.RectF
import android.graphics.Shader
import android.graphics.Typeface
import com.verrecal.app.data.CalendarRepository
import com.verrecal.app.data.DeviceEvent
import com.verrecal.app.data.FrenchCalendarUtils
import com.verrecal.app.model.WidgetConfig
import java.io.File
import java.time.LocalDate
import kotlin.math.cos
import kotlin.math.max
import kotlin.math.min
import kotlin.math.sin

object GlassWidgetRenderer {

    private fun parseHexColor(raw: String, fallback: Int): Int {
        return runCatching {
            if (raw.startsWith("rgba", ignoreCase = true)) {
                fallback
            } else {
                Color.parseColor(raw)
            }
        }.getOrDefault(fallback)
    }

    private fun withAlpha(color: Int, alpha01: Float): Int {
        val a = (alpha01.coerceIn(0f, 1f) * 255).toInt()
        return Color.argb(a, Color.red(color), Color.green(color), Color.blue(color))
    }

    private fun resolveTypeface(style: String, defaultBold: Boolean = false): Typeface {
        val baseStyle = if (defaultBold) Typeface.BOLD else Typeface.NORMAL
        return when (style) {
            "sans" -> Typeface.create("sans-serif-light", Typeface.NORMAL)
            "serif" -> Typeface.create(Typeface.SERIF, baseStyle)
            "mono" -> Typeface.create(Typeface.MONOSPACE, baseStyle)
            "italic" -> Typeface.create(Typeface.SERIF, if (defaultBold) Typeface.BOLD_ITALIC else Typeface.ITALIC)
            "bold" -> Typeface.create(Typeface.SANS_SERIF, Typeface.BOLD)
            "condensed" -> Typeface.create("sans-serif-condensed", baseStyle)
            else -> Typeface.create(Typeface.DEFAULT, baseStyle)
        }
    }

    private fun computeColorLuminance(color: Int): Float {
        return (0.299f * Color.red(color) + 0.587f * Color.green(color) + 0.114f * Color.blue(color)) / 255f
    }

    private fun sampleBitmapLuminance(bitmap: Bitmap): Float {
        val steps = 12
        val sx = max(1, bitmap.width / steps)
        val sy = max(1, bitmap.height / steps)
        var sum = 0f
        var count = 0
        var y = sy / 2
        while (y < bitmap.height) {
            var x = sx / 2
            while (x < bitmap.width) {
                sum += computeColorLuminance(bitmap.getPixel(x, y))
                count++
                x += sx
            }
            y += sy
        }
        return if (count > 0) sum / count else 0.5f
    }

    private data class CachedBg(
        val key: String,
        val bitmap: Bitmap,
        val luminance: Float
    )

    @Volatile
    private var cachedBg: CachedBg? = null
    private val bgLock = Any()

    fun invalidateBgCache() {
        synchronized(bgLock) {
            cachedBg = null
        }
    }

    private fun getCachedBg(bgPath: String): CachedBg? {
        val bgFile = File(bgPath)
        if (!bgFile.exists()) return null
        val key = "$bgPath|${bgFile.lastModified()}|${bgFile.length()}"
        cachedBg?.let { existing ->
            if (existing.key == key && !existing.bitmap.isRecycled) return existing
        }
        return synchronized(bgLock) {
            cachedBg?.let { existing ->
                if (existing.key == key && !existing.bitmap.isRecycled) return@synchronized existing
            }
            val decoded = runCatching { BitmapFactory.decodeFile(bgFile.absolutePath) }.getOrNull()
                ?: return@synchronized null
            val entry = CachedBg(
                key = key,
                bitmap = decoded,
                luminance = sampleBitmapLuminance(decoded)
            )
            cachedBg = entry
            entry
        }
    }

    fun render(
        context: Context,
        config: WidgetConfig,
        widthPx: Int,
        heightPx: Int,
        monthOffset: Int,
        renderDensity: Float = context.resources.displayMetrics.density
    ): Bitmap {
        val w = max(120, widthPx)
        val h = max(100, heightPx)
        val dp = { v: Float -> v * renderDensity }

        val bitmap = Bitmap.createBitmap(w, h, Bitmap.Config.ARGB_8888)
        val canvas = Canvas(bitmap)

        val outerMargin = if (config.layout.spacing.launcherPaddingCompensate) {
            dp(max(0f, config.layout.spacing.outerMargin - 4f))
        } else {
            dp(config.layout.spacing.outerMargin)
        }

        val cardRect = RectF(outerMargin, outerMargin, w - outerMargin, h - outerMargin)
        val corner = dp(config.glass.cornerRadius)

        // Optional custom cropped background photo clipped to rounded widget card (cached in memory)
        val bgPath = config.glass.bgImagePath
        if (!bgPath.isNullOrBlank()) {
            getCachedBg(bgPath)?.let { bgEntry ->
                val bgBitmap = bgEntry.bitmap
                val clipPath = Path().apply {
                    addRoundRect(cardRect, corner, corner, Path.Direction.CW)
                }
                canvas.save()
                canvas.clipPath(clipPath)
                val scale = max(
                    cardRect.width() / bgBitmap.width.toFloat(),
                    cardRect.height() / bgBitmap.height.toFloat()
                )
                val drawW = bgBitmap.width * scale
                val drawH = bgBitmap.height * scale
                val dest = RectF(
                    cardRect.centerX() - drawW / 2f,
                    cardRect.centerY() - drawH / 2f,
                    cardRect.centerX() + drawW / 2f,
                    cardRect.centerY() + drawH / 2f
                )
                val imgOpacity01 = config.glass.bgImageOpacity.coerceIn(0f, 100f) / 100f
                val imgPaint = Paint(Paint.ANTI_ALIAS_FLAG or Paint.FILTER_BITMAP_FLAG).apply {
                    alpha = (imgOpacity01 * 255).toInt()
                }
                canvas.drawBitmap(bgBitmap, null, dest, imgPaint)

                // Adaptive auto-contrast scrim based on photo luminance vs theme text brightness
                if (config.glass.bgAutoContrast) {
                    val lum = if (config.glass.bgImageLuminance in 0f..1f) {
                        config.glass.bgImageLuminance
                    } else {
                        bgEntry.luminance
                    }
                    val textLum = computeColorLuminance(
                        parseHexColor(config.calendar.dates.textColor, Color.WHITE)
                    )
                    val expectsLightText = textLum > 0.5f
                    val scrimPaint = Paint(Paint.ANTI_ALIAS_FLAG)
                    if (expectsLightText && lum > 0.42f) {
                        val strength = ((lum - 0.42f) / 0.58f).coerceIn(0f, 1f)
                        val veilAlpha = (0.18f + strength * 0.42f) * imgOpacity01
                        scrimPaint.color = withAlpha(Color.parseColor("#060a12"), veilAlpha)
                        canvas.drawRoundRect(cardRect, corner, corner, scrimPaint)
                    } else if (!expectsLightText && lum < 0.58f) {
                        val strength = ((0.58f - lum) / 0.58f).coerceIn(0f, 1f)
                        val veilAlpha = (0.20f + strength * 0.44f) * imgOpacity01
                        scrimPaint.color = withAlpha(Color.WHITE, veilAlpha)
                        canvas.drawRoundRect(cardRect, corner, corner, scrimPaint)
                    }
                }

                canvas.restore()
            }
        }

        // Glass fill (solid or angled gradient) & specular reflection — smooth ramp from 0px (totally transparent) to 12px+
        if (config.glass.blurRadius > 0f) {
            val t = (config.glass.blurRadius / 12f).coerceIn(0f, 1f)
            val smoothGlassFactor = t * t * (3f - 2f * t)
            val baseAlpha = (config.glass.opacity / 100f).coerceIn(0f, 1f) * smoothGlassFactor
            val startColor = withAlpha(parseHexColor(config.glass.tintColor, Color.WHITE), baseAlpha)
            val endColor = withAlpha(
                parseHexColor(config.glass.tintColorEnd, Color.parseColor("#1e2d44")),
                baseAlpha * 0.85f
            )

            val fillPaint = Paint(Paint.ANTI_ALIAS_FLAG)
            if (config.glass.colorMode == "gradient") {
                val rad = Math.toRadians(config.glass.gradientAngle.toDouble())
                val dx = (cos(rad) * cardRect.width()).toFloat()
                val dy = (sin(rad) * cardRect.height()).toFloat()
                fillPaint.shader = LinearGradient(
                    cardRect.centerX() - dx / 2f,
                    cardRect.centerY() - dy / 2f,
                    cardRect.centerX() + dx / 2f,
                    cardRect.centerY() + dy / 2f,
                    startColor,
                    endColor,
                    Shader.TileMode.CLAMP
                )
            } else {
                fillPaint.color = startColor
            }
            canvas.drawRoundRect(cardRect, corner, corner, fillPaint)

            // Specular reflection overlay
            if (config.glass.reflectionEnabled && config.glass.reflectionIntensity > 0f) {
                val reflAlpha = (config.glass.reflectionIntensity / 100f) * 0.34f * smoothGlassFactor
                val reflPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
                    shader = LinearGradient(
                        cardRect.left,
                        cardRect.top,
                        cardRect.right,
                        cardRect.bottom,
                        intArrayOf(
                            withAlpha(Color.WHITE, reflAlpha),
                            Color.TRANSPARENT,
                            withAlpha(Color.WHITE, reflAlpha * 0.32f)
                        ),
                        floatArrayOf(0f, 0.45f, 1f),
                        Shader.TileMode.CLAMP
                    )
                }
                canvas.drawRoundRect(cardRect, corner, corner, reflPaint)
            }
        }

        // Border / iridescent Liquid Glass rim
        if (config.glass.borderEnabled) {
            val strokeW = dp(config.glass.borderWidth.coerceAtLeast(0.8f))
            val inset = strokeW / 2f
            val borderRect = RectF(
                cardRect.left + inset,
                cardRect.top + inset,
                cardRect.right - inset,
                cardRect.bottom - inset
            )
            val borderPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
                style = Paint.Style.STROKE
                strokeWidth = strokeW
            }
            if (config.glass.iridescent) {
                val iAlpha = (config.glass.iridescentIntensity / 100f).coerceIn(0.15f, 1f)
                borderPaint.shader = LinearGradient(
                    borderRect.left,
                    borderRect.top,
                    borderRect.right,
                    borderRect.bottom,
                    intArrayOf(
                        withAlpha(Color.parseColor("#a5f3fc"), iAlpha),
                        withAlpha(Color.parseColor("#f9a8d4"), iAlpha * 0.85f),
                        withAlpha(Color.parseColor("#fde68a"), iAlpha * 0.72f),
                        withAlpha(Color.parseColor("#93c5fd"), iAlpha)
                    ),
                    null,
                    Shader.TileMode.CLAMP
                )
            } else {
                borderPaint.color = parseHexColor(config.glass.borderColor, Color.WHITE)
            }
            canvas.drawRoundRect(borderRect, corner, corner, borderPaint)
        }

        // Calendar content geometry
        val padL = cardRect.left + dp(config.layout.spacing.paddingLeft)
        val padT = cardRect.top + dp(config.layout.spacing.paddingTop)
        val padR = cardRect.right - dp(config.layout.spacing.paddingRight)
        val padB = cardRect.bottom - dp(config.layout.spacing.paddingBottom)
        val contentW = padR - padL

        val today = LocalDate.now()
        val viewDate = today.plusMonths(monthOffset.toLong()).withDayOfMonth(1)
        val holidays = if (config.calendar.specialDays.showFrenchHolidays) {
            FrenchCalendarUtils.frenchHolidays(viewDate.year)
        } else {
            emptyMap()
        }

        val eventsEnd = viewDate.plusMonths(1).plusDays(config.sources.horizonDays.toLong())
        val deviceEvents: List<DeviceEvent> = CalendarRepository.queryEvents(
            context,
            viewDate.minusDays(7),
            eventsEnd,
            config.sources
        )
        val eventsByDay = deviceEvents.groupBy { it.date }

        val headerColor = parseHexColor(config.calendar.colors.headerColor, Color.WHITE)
        val subtitleColor = parseHexColor(config.calendar.colors.subtitleColor, Color.LTGRAY)

        // Header bar: centered [ ‹ ]  Mois (Année uniquement en janvier)  [ › ]  and [ + ] shifted slightly left
        val headerBaseline = padT + dp(18f)
        val headerCenterY = headerBaseline - dp(5f)
        val titleCenterX = (padL + padR) / 2f
        val arrowOffset = dp(62f)
        val arrowLeftX = titleCenterX - arrowOffset
        val arrowRightX = titleCenterX + arrowOffset
        val addBtnCenterX = padR - dp(39f)

        val headerPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            color = headerColor
            textSize = dp(14.5f)
            textAlign = Paint.Align.CENTER
            typeface = resolveTypeface(config.calendar.colors.headerFont, defaultBold = true)
        }
        val monthTitle = if (viewDate.monthValue == 1) {
            "${FrenchCalendarUtils.MONTH_NAMES_FR[0]} ${viewDate.year}"
        } else {
            FrenchCalendarUtils.MONTH_NAMES_FR[viewDate.monthValue - 1]
        }
        canvas.drawText(monthTitle, titleCenterX, headerBaseline, headerPaint)

        val navPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            color = headerColor
            textSize = dp(17f)
            textAlign = Paint.Align.CENTER
        }
        if (config.calendar.navigation.showArrows) {
            canvas.drawText("‹", arrowLeftX, headerBaseline, navPaint)
            canvas.drawText("›", arrowRightX, headerBaseline, navPaint)
        }

        // Small circular "+" button for adding an event on today's date
        val addBgPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            color = withAlpha(headerColor, 0.18f)
        }
        val addBtnRadius = dp(11f)
        canvas.drawCircle(addBtnCenterX, headerCenterY, addBtnRadius, addBgPaint)
        val plusPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            color = headerColor
            strokeWidth = dp(1.8f)
            strokeCap = Paint.Cap.ROUND
        }
        val plusHalf = dp(4.5f)
        canvas.drawLine(
            addBtnCenterX - plusHalf, headerCenterY,
            addBtnCenterX + plusHalf, headerCenterY,
            plusPaint
        )
        canvas.drawLine(
            addBtnCenterX, headerCenterY - plusHalf,
            addBtnCenterX, headerCenterY + plusHalf,
            plusPaint
        )

        var cursorY = padT + dp(32f)

        // Weekday row
        val showWeeks = config.calendar.weekNumbers.enabled
        val weekColW = if (showWeeks) dp(config.layout.spacing.weekColWidth) else 0f
        val dayColW = (contentW - weekColW) / 7f

        if (config.calendar.weekdays.visible) {
            val wdPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
                color = parseHexColor(config.calendar.weekdays.color, subtitleColor)
                textSize = dp(config.calendar.weekdays.fontSize)
                textAlign = Paint.Align.CENTER
                typeface = resolveTypeface(config.calendar.weekdays.fontFamily, defaultBold = true)
            }
            val labels = when (config.calendar.weekdays.format) {
                "short" -> FrenchCalendarUtils.WEEKDAYS_SHORT
                "full" -> FrenchCalendarUtils.WEEKDAYS_FULL.map { it.take(4) }
                else -> FrenchCalendarUtils.WEEKDAYS_LONG
            }
            val startX = padL + if (showWeeks && config.calendar.weekNumbers.position == "left") weekColW else 0f
            for (i in 0..6) {
                canvas.drawText(labels[i], startX + i * dayColW + dayColW / 2f, cursorY + dp(10f), wdPaint)
            }
            cursorY += dp(18f)
        }

        // Calendar grid uses full widget height; event details appear only on day tap popup
        val showEventsList = false
        val gridBottom = padB

        val firstOffset = (viewDate.dayOfWeek.value - 1) // Monday = 0
        val startDate = viewDate.minusDays(firstOffset.toLong())
        val rows = 6
        val cellH = min(dp(config.layout.spacing.rowHeight), (gridBottom - cursorY) / rows)

        val datePaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            textSize = dp(config.calendar.dates.fontSize)
            textAlign = Paint.Align.CENTER
            typeface = resolveTypeface(config.calendar.dates.fontFamily, defaultBold = false)
        }
        val weekNumPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            color = parseHexColor(config.calendar.weekNumbers.color, subtitleColor)
            textSize = dp(config.calendar.weekNumbers.fontSize)
            textAlign = Paint.Align.CENTER
            typeface = resolveTypeface(config.calendar.weekNumbers.fontFamily, defaultBold = false)
        }
        val todayBgPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            color = parseHexColor(config.calendar.today.bgColor, Color.parseColor("#e2a384"))
        }
        val dotPaint = Paint(Paint.ANTI_ALIAS_FLAG)

        val gridStartX = padL + if (showWeeks && config.calendar.weekNumbers.position == "left") weekColW else 0f

        canvas.save()
        canvas.clipRect(padL, cursorY, padR, gridBottom)

        for (r in 0 until rows) {
            val rowTop = cursorY + r * cellH
            val rowCenterY = rowTop + cellH / 2f
            val rowStart = startDate.plusDays((r * 7).toLong())

            if (showWeeks) {
                val wkX = if (config.calendar.weekNumbers.position == "left") {
                    padL + weekColW / 2f
                } else {
                    padR - weekColW / 2f
                }
                val wkLabel = FrenchCalendarUtils.isoWeekNumber(rowStart).toString().padStart(2, '0')
                canvas.drawText(wkLabel, wkX, rowCenterY + dp(3f), weekNumPaint)
            }

            for (c in 0..6) {
                val d = rowStart.plusDays(c.toLong())
                val cx = gridStartX + c * dayColW + dayColW / 2f
                val isToday = d == today && config.calendar.today.enabled
                val isMonth = d.month == viewDate.month
                val isHoliday = holidays.containsKey(d)
                val dayEvs = eventsByDay[d].orEmpty()

                if (isToday) {
                    val radius = min(
                        min(dayColW, cellH) * 0.36f,
                        dp(config.calendar.dates.fontSize) * 0.92f
                    ) * (config.calendar.today.sizeScale / 100f)
                    canvas.drawCircle(cx, rowCenterY, radius, todayBgPaint)
                }

                datePaint.color = when {
                    isToday -> parseHexColor(config.calendar.today.textColor, Color.BLACK)
                    isHoliday && isMonth -> parseHexColor(config.calendar.specialDays.frenchHolidayColor, Color.RED)
                    !isMonth -> parseHexColor(config.calendar.colors.outOfMonthColor, subtitleColor)
                    c >= 5 -> parseHexColor(config.calendar.dates.weekendTextColor, subtitleColor)
                    else -> parseHexColor(config.calendar.dates.textColor, Color.WHITE)
                }

                canvas.drawText(d.dayOfMonth.toString(), cx, rowCenterY + dp(4f), datePaint)

                // Colored event dots beneath date, or colored count bubble when too many events / not enough space
                if (dayEvs.isNotEmpty() && config.calendar.indicators.showDots && cellH >= dp(26f)) {
                    val dotR = dp(config.calendar.indicators.dotSize / 2f)
                    val gap = dp(3f)
                    val neededW = dayEvs.size * (dotR * 2) + (dayEvs.size - 1) * gap
                    val availableW = max(dp(12f), dayColW - dp(6f))
                    val showCountBubble = dayEvs.size > config.calendar.indicators.maxPerDay || neededW > availableW

                    if (showCountBubble) {
                        val badgeColor = CalendarRepository.resolveEventColor(
                            dayEvs.first(),
                            config.calendar.indicators.randomColors
                        )
                        val badgeH = max(dp(11f), dotR * 2.9f)
                        val countLabel = dayEvs.size.toString()
                        val badgeTextPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
                            color = if (computeColorLuminance(badgeColor) > 0.62f) {
                                Color.parseColor("#0f172a")
                            } else {
                                Color.WHITE
                            }
                            textSize = badgeH * 0.68f
                            textAlign = Paint.Align.CENTER
                            typeface = Typeface.create(Typeface.DEFAULT, Typeface.BOLD)
                        }
                        val badgeW = max(badgeH, badgeTextPaint.measureText(countLabel) + badgeH * 0.58f)
                        val dy = min(rowTop + cellH - badgeH / 2f - dp(1.5f), rowCenterY + dp(11f))
                        dotPaint.color = badgeColor
                        canvas.drawRoundRect(
                            RectF(cx - badgeW / 2f, dy - badgeH / 2f, cx + badgeW / 2f, dy + badgeH / 2f),
                            badgeH / 2f,
                            badgeH / 2f,
                            dotPaint
                        )
                        val textY = dy - (badgeTextPaint.descent() + badgeTextPaint.ascent()) / 2f
                        canvas.drawText(countLabel, cx, textY, badgeTextPaint)
                    } else {
                        val totalW = neededW
                        var dx = cx - totalW / 2f + dotR
                        val dy = min(rowTop + cellH - dotR - dp(1.5f), rowCenterY + dp(9f))
                        for (ev in dayEvs) {
                            dotPaint.color = CalendarRepository.resolveEventColor(
                                ev,
                                config.calendar.indicators.randomColors
                            )
                            canvas.drawCircle(dx, dy, dotR, dotPaint)
                            dx += dotR * 2 + gap
                        }
                    }
                }
            }
        }
        canvas.restore()

        // Upcoming events list in combined mode
        if (showEventsList) {
            val listTop = gridBottom + dp(config.layout.spacing.elementGap)
            val upcoming = deviceEvents
                .filter { !it.date.isBefore(today) }
                .take(config.sources.maxEvents)

            val titlePaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
                color = parseHexColor(config.sources.fields.textColor, Color.WHITE)
                textSize = dp(config.sources.fields.fontSize)
            }
            val metaPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
                color = parseHexColor(config.sources.fields.secondaryColor, subtitleColor)
                textSize = dp(max(9f, config.sources.fields.fontSize - 2f))
            }

            if (upcoming.isEmpty()) {
                canvas.drawText(config.sources.fields.emptyMessage, padL, listTop + dp(14f), metaPaint)
            } else {
                var ey = listTop
                val rowH = dp(24f)
                for (ev in upcoming) {
                    if (ey + rowH > padB) break
                    val barColor = CalendarRepository.resolveEventColor(
                        ev,
                        config.calendar.indicators.randomColors
                    )
                    dotPaint.color = barColor
                    canvas.drawRoundRect(
                        RectF(padL, ey + dp(3f), padL + dp(3f), ey + rowH - dp(5f)),
                        dp(2f), dp(2f), dotPaint
                    )
                    val timeLabel = CalendarRepository.formatTime(ev.startTime, config.sources.fields.timeFormat)
                    canvas.drawText(timeLabel, padL + dp(10f), ey + dp(15f), metaPaint)
                    canvas.drawText(ev.title, padL + dp(56f), ey + dp(15f), titlePaint)
                    ey += rowH
                }
            }
        }

        return bitmap
    }
}
