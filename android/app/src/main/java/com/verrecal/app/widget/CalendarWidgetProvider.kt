package com.verrecal.app.widget

import android.app.AlarmManager
import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.os.Bundle
import android.os.SystemClock
import android.provider.CalendarContract
import android.widget.RemoteViews
import com.verrecal.app.DayDetailActivity
import com.verrecal.app.R
import com.verrecal.app.data.ConfigStore
import java.time.LocalDate
import java.util.Calendar
import kotlin.math.max
import kotlin.math.min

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

        fun updateWidget(context: Context, manager: AppWidgetManager, widgetId: Int) {
            val options = manager.getAppWidgetOptions(widgetId)
            val density = context.resources.displayMetrics.density
            val minW = options.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_WIDTH, 280)
            val minH = options.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_HEIGHT, 280)
            val widthPx = (minW * density).toInt().coerceAtLeast(320)
            val heightPx = (minH * density).toInt().coerceAtLeast(240)

            val config = ConfigStore.loadConfig(context)
            val offset = ConfigStore.getMonthOffset(context, widgetId)
            val bitmap = GlassWidgetRenderer.render(context, config, widthPx, heightPx, offset)

            val views = RemoteViews(context.packageName, R.layout.widget_calendar)
            views.setImageViewBitmap(R.id.widget_canvas_image, bitmap)

            // Match exact GlassWidgetRenderer geometry for header and 6x7 day cell hitboxes
            val dp = { v: Float -> v * density }
            val outerMargin = if (config.layout.spacing.launcherPaddingCompensate) {
                dp(max(0f, config.layout.spacing.outerMargin - 4f))
            } else {
                dp(config.layout.spacing.outerMargin)
            }
            val padL = outerMargin + dp(config.layout.spacing.paddingLeft)
            val padT = outerMargin + dp(config.layout.spacing.paddingTop)
            val padR = widthPx - outerMargin - dp(config.layout.spacing.paddingRight)
            val padB = heightPx - outerMargin - dp(config.layout.spacing.paddingBottom)

            views.setViewPadding(
                R.id.widget_header_bar,
                padL.toInt().coerceAtLeast(0),
                padT.toInt().coerceAtLeast(0),
                (widthPx - padR).toInt().coerceAtLeast(0),
                0
            )

            val showWeeks = config.calendar.weekNumbers.enabled
            val weekColW = if (showWeeks) dp(config.layout.spacing.weekColWidth) else 0f
            val gridLeft = padL + if (showWeeks && config.calendar.weekNumbers.position == "left") weekColW else 0f
            val gridRightPad = (widthPx - padR) +
                if (showWeeks && config.calendar.weekNumbers.position == "right") weekColW else 0f
            val gridTop = padT + dp(32f) + if (config.calendar.weekdays.visible) dp(18f) else 0f
            val cellH = min(dp(config.layout.spacing.rowHeight), max(0f, padB - gridTop) / 6f)
            val gridBottomPad = max(0f, heightPx - (gridTop + cellH * 6f))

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

            manager.updateAppWidget(widgetId, views)
        }

        private fun buildAddEventPendingIntent(context: Context, widgetId: Int): PendingIntent {
            val start = Calendar.getInstance().apply {
                add(Calendar.HOUR_OF_DAY, 1)
                set(Calendar.MINUTE, 0)
                set(Calendar.SECOND, 0)
                set(Calendar.MILLISECOND, 0)
            }
            val end = (start.clone() as Calendar).apply {
                add(Calendar.HOUR_OF_DAY, 1)
            }
            val insertIntent = Intent(Intent.ACTION_INSERT).apply {
                data = CalendarContract.Events.CONTENT_URI
                putExtra(CalendarContract.EXTRA_EVENT_BEGIN_TIME, start.timeInMillis)
                putExtra(CalendarContract.EXTRA_EVENT_END_TIME, end.timeInMillis)
                flags = Intent.FLAG_ACTIVITY_NEW_TASK
            }
            return PendingIntent.getActivity(
                context,
                widgetId * 10 + 4,
                insertIntent,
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
        for (id in appWidgetIds) {
            updateWidget(context, manager, id)
        }
        schedulePeriodicSync(context)
        NotificationScheduler.scheduleUpcoming(context, ConfigStore.loadConfig(context))
    }

    override fun onAppWidgetOptionsChanged(
        context: Context,
        manager: AppWidgetManager,
        appWidgetId: Int,
        newOptions: Bundle
    ) {
        super.onAppWidgetOptionsChanged(context, manager, appWidgetId, newOptions)
        updateWidget(context, manager, appWidgetId)
    }

    override fun onReceive(context: Context, intent: Intent) {
        super.onReceive(context, intent)
        if (intent.action == ACTION_SYNC_TICK || intent.action == Intent.ACTION_PROVIDER_CHANGED) {
            val config = ConfigStore.loadConfig(context)
            if (intent.action == Intent.ACTION_PROVIDER_CHANGED && config.sources.syncIntervalMinutes == -1) {
                return
            }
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
