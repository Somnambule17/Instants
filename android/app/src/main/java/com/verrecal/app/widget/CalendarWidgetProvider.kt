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
import com.verrecal.app.R
import com.verrecal.app.data.ConfigStore
import java.util.Calendar

class CalendarWidgetProvider : AppWidgetProvider() {

    companion object {
        const val ACTION_PREV_MONTH = "com.verrecal.app.ACTION_PREV_MONTH"
        const val ACTION_NEXT_MONTH = "com.verrecal.app.ACTION_NEXT_MONTH"
        const val ACTION_TODAY = "com.verrecal.app.ACTION_TODAY"
        const val ACTION_SYNC_TICK = "com.verrecal.app.ACTION_SYNC_TICK"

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

            views.setOnClickPendingIntent(R.id.btn_prev, buildBroadcast(context, ACTION_PREV_MONTH, widgetId, 1))
            views.setOnClickPendingIntent(R.id.btn_next, buildBroadcast(context, ACTION_NEXT_MONTH, widgetId, 2))
            views.setOnClickPendingIntent(R.id.btn_month, buildBroadcast(context, ACTION_TODAY, widgetId, 3))
            views.setOnClickPendingIntent(R.id.btn_add_event, buildAddEventPendingIntent(context, widgetId))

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
