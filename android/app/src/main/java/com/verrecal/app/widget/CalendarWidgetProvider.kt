package com.verrecal.app.widget

import android.app.AlarmManager
import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.content.res.Configuration
import android.os.Build
import android.os.Bundle
import android.os.SystemClock
import android.util.SizeF
import android.widget.RemoteViews
import com.verrecal.app.DayDetailActivity
import com.verrecal.app.R
import com.verrecal.app.data.ConfigStore
import com.verrecal.app.model.WidgetConfig
import java.time.LocalDate
import kotlin.math.max
import kotlin.math.min
import kotlin.math.roundToInt
import kotlin.math.sqrt

class CalendarWidgetProvider : AppWidgetProvider() {

    companion object {
        const val ACTION_PREV_MONTH = "com.verrecal.app.ACTION_PREV_MONTH"
        const val ACTION_NEXT_MONTH = "com.verrecal.app.ACTION_NEXT_MONTH"
        const val ACTION_TODAY = "com.verrecal.app.ACTION_TODAY"
        const val ACTION_SYNC_TICK = "com.verrecal.app.ACTION_SYNC_TICK"

        private val DAY_CELL_IDS = intArrayOf(
            R.id.cell_0, R.id.cell_1, R.id.cell_2, R.id.cell_3, R.id.cell_4, R.id.cell_5, R.id.cell_6,
            R.id.cell_7, R.id.cell_8, R.id.cell_9, R.id.cell_10, R.id.cell_11, R.id.cell_12, R.id.cell_13,
            R.id.cell_14, R.id.cell_15, R.id.cell_16, R.id.cell_17, R.id.cell_18, R.id.cell_19, R.id.cell_20,
            R.id.cell_21, R.id.cell_22, R.id.cell_23, R.id.cell_24, R.id.cell_25, R.id.cell_26, R.id.cell_27,
            R.id.cell_28, R.id.cell_29, R.id.cell_30, R.id.cell_31, R.id.cell_32, R.id.cell_33, R.id.cell_34,
            R.id.cell_35, R.id.cell_36, R.id.cell_37, R.id.cell_38, R.id.cell_39, R.id.cell_40, R.id.cell_41
        )

        fun updateAllWidgets(context: Context) {
            val manager = AppWidgetManager.getInstance(context)
            val ids = manager.getAppWidgetIds(
                ComponentName(context, CalendarWidgetProvider::class.java)
            )
            for (id in ids) {
                updateWidget(context, manager, id)
            }
            schedulePeriodicSync(context)
            NotificationScheduler.scheduleUpcoming(context, ConfigStore.loadConfig(context))
        }

        fun schedulePeriodicSync(context: Context) {
            val config = ConfigStore.loadConfig(context)
            val intervalMin = config.sources.syncIntervalMinutes
            val alarmManager = context.getSystemService(Context.ALARM_SERVICE) as AlarmManager
            val intent = Intent(context, CalendarWidgetProvider::class.java).apply {
                action = ACTION_SYNC_TICK
            }
            val pending = PendingIntent.getBroadcast(
                context,
                9901,
                intent,
                PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
            )
            alarmManager.cancel(pending)

            if (intervalMin > 0) {
                val intervalMs = intervalMin * 60_000L
                alarmManager.setInexactRepeating(
                    AlarmManager.ELAPSED_REALTIME,
                    SystemClock.elapsedRealtime() + intervalMs,
                    intervalMs,
                    pending
                )
            }
        }

        private const val MAX_BITMAP_SIDE_PX = 1280f
        private const val MAX_PIXELS_SINGLE = 1_200_000f
        private const val MAX_PIXELS_MULTI = 850_000f

        fun updateWidget(
            context: Context,
            manager: AppWidgetManager,
            widgetId: Int,
            overrideOptions: Bundle? = null
        ) {
            val options = overrideOptions ?: manager.getAppWidgetOptions(widgetId)
            val config = ConfigStore.loadConfig(context)
            val offset = ConfigStore.getMonthOffset(context, widgetId)

            val responsiveSizes = extractResponsiveSizes(options)
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S && responsiveSizes.isNotEmpty()) {
                val maxPixels = if (responsiveSizes.size > 1) MAX_PIXELS_MULTI else MAX_PIXELS_SINGLE
                val sizeMap = linkedMapOf<SizeF, RemoteViews>()
                for (size in responsiveSizes) {
                    sizeMap[size] = buildRemoteViewsForSize(
                        context = context,
                        widgetId = widgetId,
                        config = config,
                        offset = offset,
                        widthDp = size.width,
                        heightDp = size.height,
                        maxPixels = maxPixels
                    )
                }
                manager.updateAppWidget(widgetId, RemoteViews(sizeMap))
                return
            }

            // Correct Android orientation pairing:
            // Portrait uses (MIN_WIDTH, MAX_HEIGHT); Landscape uses (MAX_WIDTH, MIN_HEIGHT).
            val minW = options.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_WIDTH, 0)
            val minH = options.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_HEIGHT, 0)
            val maxW = options.getInt(AppWidgetManager.OPTION_APPWIDGET_MAX_WIDTH, 0)
            val maxH = options.getInt(AppWidgetManager.OPTION_APPWIDGET_MAX_HEIGHT, 0)
            val isLandscape = context.resources.configuration.orientation == Configuration.ORIENTATION_LANDSCAPE

            val widthDp = (if (isLandscape) {
                if (maxW > 0) maxW else minW
            } else {
                if (minW > 0) minW else maxW
            }).let { if (it > 0) it.toFloat() else 280f }

            val heightDp = (if (isLandscape) {
                if (minH > 0) minH else maxH
            } else {
                if (maxH > 0) maxH else minH
            }).let { if (it > 0) it.toFloat() else 280f }

            val views = buildRemoteViewsForSize(
                context = context,
                widgetId = widgetId,
                config = config,
                offset = offset,
                widthDp = widthDp,
                heightDp = heightDp,
                maxPixels = MAX_PIXELS_SINGLE
            )
            manager.updateAppWidget(widgetId, views)
        }

        private fun extractResponsiveSizes(options: Bundle): List<SizeF> {
            if (Build.VERSION.SDK_INT < Build.VERSION_CODES.S) return emptyList()
            val rawList: List<SizeF>? = runCatching {
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                    options.getParcelableArrayList(AppWidgetManager.OPTION_APPWIDGET_SIZES, SizeF::class.java)
                } else {
                    @Suppress("DEPRECATION")
                    options.getParcelableArrayList<SizeF>(AppWidgetManager.OPTION_APPWIDGET_SIZES)
                }
            }.getOrNull()
            if (rawList.isNullOrEmpty()) return emptyList()

            val unique = linkedMapOf<Pair<Int, Int>, SizeF>()
            for (s in rawList) {
                if (s.width.isFinite() && s.height.isFinite() && s.width >= 60f && s.height >= 60f) {
                    val key = s.width.roundToInt() to s.height.roundToInt()
                    if (!unique.containsKey(key)) {
                        unique[key] = s
                    }
                }
                if (unique.size >= 4) break
            }
            return unique.values.toList()
        }

        private fun buildRemoteViewsForSize(
            context: Context,
            widgetId: Int,
            config: WidgetConfig,
            offset: Int,
            widthDp: Float,
            heightDp: Float,
            maxPixels: Float
        ): RemoteViews {
            val density = context.resources.displayMetrics.density
            val realWidthPx = (widthDp * density).coerceAtLeast(120f)
            val realHeightPx = (heightDp * density).coerceAtLeast(100f)

            // Cap bitmap resolution strictly preserving exact aspect ratio (prevents Binder errors on large grids)
            val pixelScale = sqrt(maxPixels / (realWidthPx * realHeightPx))
            val sideScale = min(MAX_BITMAP_SIDE_PX / realWidthPx, MAX_BITMAP_SIDE_PX / realHeightPx)
            val scaleFactor = min(1f, min(pixelScale, sideScale))

            val renderWidthPx = (realWidthPx * scaleFactor).roundToInt().coerceAtLeast(120)
            val renderHeightPx = (realHeightPx * scaleFactor).roundToInt().coerceAtLeast(100)
            val renderDensity = min(renderWidthPx / widthDp, renderHeightPx / heightDp)

            val bitmap = GlassWidgetRenderer.render(
                context = context,
                config = config,
                widthPx = renderWidthPx,
                heightPx = renderHeightPx,
                monthOffset = offset,
                renderDensity = renderDensity
            )

            val views = RemoteViews(context.packageName, R.layout.widget_calendar)
            views.setImageViewBitmap(R.id.widget_canvas_image, bitmap)

            // Match exact GlassWidgetRenderer geometry using real launcher pixels for touch hitboxes
            val dp = { v: Float -> v * density }
            val outerMargin = if (config.layout.spacing.launcherPaddingCompensate) {
                dp(max(0f, config.layout.spacing.outerMargin - 4f))
            } else {
                dp(config.layout.spacing.outerMargin)
            }
            val padL = outerMargin + dp(config.layout.spacing.paddingLeft)
            val padT = outerMargin + dp(config.layout.spacing.paddingTop)
            val padR = realWidthPx - outerMargin - dp(config.layout.spacing.paddingRight)
            val padB = realHeightPx - outerMargin - dp(config.layout.spacing.paddingBottom)

            views.setViewPadding(
                R.id.widget_header_bar,
                padL.toInt().coerceAtLeast(0),
                padT.toInt().coerceAtLeast(0),
                (realWidthPx - padR).toInt().coerceAtLeast(0),
                0
            )

            val showWeeks = config.calendar.weekNumbers.enabled
            val weekColW = if (showWeeks) dp(config.layout.spacing.weekColWidth) else 0f
            val gridLeft = padL + if (showWeeks && config.calendar.weekNumbers.position == "left") weekColW else 0f
            val gridRightPad = (realWidthPx - padR) +
                if (showWeeks && config.calendar.weekNumbers.position == "right") weekColW else 0f
            val gridTop = padT + dp(32f) + if (config.calendar.weekdays.visible) dp(18f) else 0f
            val cellH = min(dp(config.layout.spacing.rowHeight), max(0f, padB - gridTop) / 6f)
            val gridBottomPad = max(0f, realHeightPx - (gridTop + cellH * 6f))

            views.setViewPadding(
                R.id.widget_grid_overlay,
                gridLeft.toInt().coerceAtLeast(0),
                gridTop.toInt().coerceAtLeast(0),
                gridRightPad.toInt().coerceAtLeast(0),
                gridBottomPad.toInt().coerceAtLeast(0)
            )

            views.setOnClickPendingIntent(R.id.btn_prev, buildBroadcast(context, ACTION_PREV_MONTH, widgetId, 1))
            views.setOnClickPendingIntent(R.id.btn_next, buildBroadcast(context, ACTION_NEXT_MONTH, widgetId, 2))
            views.setOnClickPendingIntent(R.id.btn_month, buildBroadcast(context, ACTION_TODAY, widgetId, 3))
            views.setOnClickPendingIntent(R.id.btn_add_event, buildAddEventPendingIntent(context, widgetId))

            val viewDate = LocalDate.now().plusMonths(offset.toLong()).withDayOfMonth(1)
            val firstOffset = viewDate.dayOfWeek.value - 1
            val startDate = viewDate.minusDays(firstOffset.toLong())
            for (idx in DAY_CELL_IDS.indices) {
                val cellDate = startDate.plusDays(idx.toLong())
                val intent = DayDetailActivity.createIntent(context, cellDate)
                val pi = PendingIntent.getActivity(
                    context,
                    widgetId * 100 + 20 + idx,
                    intent,
                    PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
                )
                views.setOnClickPendingIntent(DAY_CELL_IDS[idx], pi)
            }

            return views
        }

        private fun buildAddEventPendingIntent(context: Context, widgetId: Int): PendingIntent {
            val intent = DayDetailActivity.createIntent(
                context = context,
                date = LocalDate.now(),
                openEditor = true
            )
            return PendingIntent.getActivity(
                context,
                widgetId * 10 + 4,
                intent,
                PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
            )
        }

        private fun buildBroadcast(
            context: Context,
            action: String,
            widgetId: Int,
            salt: Int
        ): PendingIntent {
            val intent = Intent(context, CalendarWidgetProvider::class.java).apply {
                this.action = action
                putExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, widgetId)
            }
            return PendingIntent.getBroadcast(
                context,
                widgetId * 10 + salt,
                intent,
                PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
            )
        }
    }

    override fun onUpdate(context: Context, manager: AppWidgetManager, appWidgetIds: IntArray) {
        val config = ConfigStore.loadConfig(context)
        for (id in appWidgetIds) {
            updateWidget(context, manager, id)
        }
        schedulePeriodicSync(context)
        NotificationScheduler.scheduleUpcoming(context, config)
        SyncChangeNotifier.ensureBaseline(context, config)
    }

    override fun onAppWidgetOptionsChanged(
        context: Context,
        manager: AppWidgetManager,
        appWidgetId: Int,
        newOptions: Bundle
    ) {
        super.onAppWidgetOptionsChanged(context, manager, appWidgetId, newOptions)
        updateWidget(context, manager, appWidgetId, overrideOptions = newOptions)
    }

    override fun onReceive(context: Context, intent: Intent) {
        super.onReceive(context, intent)
        if (intent.action == ACTION_SYNC_TICK || intent.action == Intent.ACTION_PROVIDER_CHANGED) {
            val config = ConfigStore.loadConfig(context)
            if (intent.action == Intent.ACTION_PROVIDER_CHANGED && config.sources.syncIntervalMinutes == -1) {
                return
            }
            SyncChangeNotifier.detectAndNotify(context, config)
            updateAllWidgets(context)
            return
        }

        val widgetId = intent.getIntExtra(
            AppWidgetManager.EXTRA_APPWIDGET_ID,
            AppWidgetManager.INVALID_APPWIDGET_ID
        )
        if (widgetId == AppWidgetManager.INVALID_APPWIDGET_ID) return

        when (intent.action) {
            ACTION_PREV_MONTH -> {
                ConfigStore.setMonthOffset(context, widgetId, ConfigStore.getMonthOffset(context, widgetId) - 1)
                updateWidget(context, AppWidgetManager.getInstance(context), widgetId)
            }
            ACTION_NEXT_MONTH -> {
                ConfigStore.setMonthOffset(context, widgetId, ConfigStore.getMonthOffset(context, widgetId) + 1)
                updateWidget(context, AppWidgetManager.getInstance(context), widgetId)
            }
            ACTION_TODAY -> {
                ConfigStore.setMonthOffset(context, widgetId, 0)
                updateWidget(context, AppWidgetManager.getInstance(context), widgetId)
            }
        }
    }
}
