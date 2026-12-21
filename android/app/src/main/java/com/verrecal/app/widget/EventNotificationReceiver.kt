package com.verrecal.app.widget

import android.Manifest
import android.app.AlarmManager
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.os.Build
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat
import androidx.core.content.ContextCompat
import com.verrecal.app.MainActivity
import com.verrecal.app.data.CalendarRepository
import com.verrecal.app.data.ConfigStore
import com.verrecal.app.model.WidgetConfig
import java.time.LocalDate
import java.time.LocalDateTime
import java.time.LocalTime
import java.time.ZoneId

class EventNotificationReceiver : BroadcastReceiver() {

    override fun onReceive(context: Context, intent: Intent) {
        if (intent.action == Intent.ACTION_BOOT_COMPLETED ||
            intent.action == Intent.ACTION_MY_PACKAGE_REPLACED
        ) {
            val config = ConfigStore.loadConfig(context)
            NotificationScheduler.scheduleUpcoming(context, config)
            CalendarWidgetProvider.schedulePeriodicSync(context)
            CalendarWidgetProvider.updateAllWidgets(context)
            return
        }

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU &&
            ContextCompat.checkSelfPermission(
                context,
                Manifest.permission.POST_NOTIFICATIONS
            ) != PackageManager.PERMISSION_GRANTED
        ) {
            return
        }

        val title = intent.getStringExtra(EXTRA_TITLE) ?: "Événement"
        val body = intent.getStringExtra(EXTRA_BODY) ?: "Rappel VerreCal"
        val soundEnabled = intent.getBooleanExtra(EXTRA_SOUND, true)
        val notificationId = intent.getIntExtra(EXTRA_NOTIF_ID, 0)

        val channelId = ensureChannel(context, soundEnabled)

        val tapIntent = Intent(context, MainActivity::class.java).apply {
            flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP
        }
        val contentIntent = PendingIntent.getActivity(
            context,
            notificationId,
            tapIntent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )

        val builder = NotificationCompat.Builder(context, channelId)
            .setSmallIcon(android.R.drawable.ic_popup_reminder)
            .setContentTitle(title)
            .setContentText(body)
            .setStyle(NotificationCompat.BigTextStyle().bigText(body))
            .setPriority(
                if (soundEnabled) NotificationCompat.PRIORITY_HIGH else NotificationCompat.PRIORITY_DEFAULT
            )
            .setSilent(!soundEnabled)
            .setAutoCancel(true)
            .setContentIntent(contentIntent)

        runCatching {
            NotificationManagerCompat.from(context).notify(notificationId, builder.build())
        }
    }

    companion object {
        const val CHANNEL_SOUND_ID = "verrecal_events_sound"
        const val CHANNEL_SILENT_ID = "verrecal_events_silent"
        const val EXTRA_TITLE = "extra_title"
        const val EXTRA_BODY = "extra_body"
        const val EXTRA_SOUND = "extra_sound"
        const val EXTRA_NOTIF_ID = "extra_notif_id"

        fun ensureChannel(context: Context, soundEnabled: Boolean): String {
            val channelId = if (soundEnabled) CHANNEL_SOUND_ID else CHANNEL_SILENT_ID
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                val manager = context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
                if (manager.getNotificationChannel(channelId) == null) {
                    val channel = NotificationChannel(
                        channelId,
                        if (soundEnabled) "Rappels d’événements" else "Rappels silencieux",
                        if (soundEnabled) NotificationManager.IMPORTANCE_HIGH else NotificationManager.IMPORTANCE_DEFAULT
                    ).apply {
                        description = "Alertes programmées pour les événements VerreCal"
                        if (!soundEnabled) {
                            setSound(null, null)
                            enableVibration(false)
                        }
                    }
                    manager.createNotificationChannel(channel)
                }
            }
            return channelId
        }
    }
}

object NotificationScheduler {
    private const val PREFS_NAME = "verrecal_notif_prefs"
    private const val KEY_ALARM_COUNT = "scheduled_alarm_count"
    private const val MAX_ALARMS = 64

    fun formatOffsetLabel(minutes: Int): String = when (minutes) {
        0 -> "À l’heure de l’événement"
        5 -> "Dans 5 minutes"
        15 -> "Dans 15 minutes"
        30 -> "Dans 30 minutes"
        60 -> "Dans 1 heure"
        120 -> "Dans 2 heures"
        1440 -> "Demain (rappel 1 jour avant)"
        2880 -> "Dans 2 jours"
        else -> "Dans $minutes min"
    }

    fun scheduleUpcoming(context: Context, config: WidgetConfig) {
        val alarmManager = context.getSystemService(Context.ALARM_SERVICE) as AlarmManager
        val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
        val previousCount = prefs.getInt(KEY_ALARM_COUNT, 0)

        for (i in 0 until previousCount) {
            val cancelIntent = Intent(context, EventNotificationReceiver::class.java)
            val pi = PendingIntent.getBroadcast(
                context,
                i + 1000,
                cancelIntent,
                PendingIntent.FLAG_NO_CREATE or PendingIntent.FLAG_IMMUTABLE
            )
            if (pi != null) {
                alarmManager.cancel(pi)
                pi.cancel()
            }
        }

        val sources = config.sources
        if (!sources.notificationsEnabled ||
            sources.notificationMinutesBefore.isEmpty() ||
            !CalendarRepository.hasCalendarPermission(context)
        ) {
            prefs.edit().putInt(KEY_ALARM_COUNT, 0).apply()
            return
        }

        val today = LocalDate.now()
        val endDate = today.plusDays(7)
        val events = CalendarRepository.queryEvents(context, today, endDate, sources)
        val zone = ZoneId.systemDefault()
        val nowMs = System.currentTimeMillis()
        val allDayTime = LocalTime.of(sources.notifyAllDayHour.coerceIn(0, 23), 0)

        var scheduled = 0
        for (event in events) {
            val eventTime = event.startTime ?: allDayTime
            val eventDateTime = LocalDateTime.of(event.date, eventTime)
            val eventMs = eventDateTime.atZone(zone).toInstant().toEpochMilli()

            for (offset in sources.notificationMinutesBefore.distinct()) {
                if (scheduled >= MAX_ALARMS) break
                val triggerMs = eventMs - offset * 60_000L
                if (triggerMs <= nowMs) continue

                val requestCode = scheduled + 1000
                val timePart = if (event.allDay) {
                    "Toute la journée"
                } else {
                    CalendarRepository.formatTime(event.startTime, sources.fields.timeFormat)
                }
                val locationPart = event.location?.takeIf { it.isNotBlank() }?.let { " · $it" } ?: ""
                val body = "${formatOffsetLabel(offset)} ($timePart)$locationPart"

                val intent = Intent(context, EventNotificationReceiver::class.java).apply {
                    putExtra(EventNotificationReceiver.EXTRA_TITLE, event.title)
                    putExtra(EventNotificationReceiver.EXTRA_BODY, body)
                    putExtra(EventNotificationReceiver.EXTRA_SOUND, sources.notificationsSound)
                    putExtra(EventNotificationReceiver.EXTRA_NOTIF_ID, requestCode)
                }

                val pendingIntent = PendingIntent.getBroadcast(
                    context,
                    requestCode,
                    intent,
                    PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
                )

                runCatching {
                    alarmManager.set(AlarmManager.RTC_WAKEUP, triggerMs, pendingIntent)
                    scheduled++
                }
            }
            if (scheduled >= MAX_ALARMS) break
        }

        prefs.edit().putInt(KEY_ALARM_COUNT, scheduled).apply()
    }
}
