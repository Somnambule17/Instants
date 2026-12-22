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
import com.verrecal.app.DayDetailActivity
import com.verrecal.app.MainActivity
import com.verrecal.app.data.CalendarRepository
import com.verrecal.app.data.ConfigStore
import com.verrecal.app.data.FrenchCalendarUtils
import com.verrecal.app.model.WidgetConfig
import org.json.JSONObject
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

object SyncChangeNotifier {
    private const val PREFS_NAME = "verrecal_sync_snapshot"
    private const val KEY_SNAPSHOT = "event_snapshot_json"
    private const val KEY_WINDOW_END = "window_end_iso"
    private const val CHANNEL_SYNC_ID = "verrecal_sync_heads_up"
    private const val SYNC_NOTIF_ID = 4201
    private const val LOOKAHEAD_DAYS = 30L

    private fun ensureSyncChannel(context: Context, soundEnabled: Boolean) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val manager = context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
            if (manager.getNotificationChannel(CHANNEL_SYNC_ID) == null) {
                val channel = NotificationChannel(
                    CHANNEL_SYNC_ID,
                    "Modifications synchronisées",
                    NotificationManager.IMPORTANCE_HIGH
                ).apply {
                    description = "Pop-up en haut de l’écran lorsqu’un événement change lors de la synchronisation"
                    enableVibration(true)
                    if (!soundEnabled) {
                        setSound(null, null)
                    }
                }
                manager.createNotificationChannel(channel)
            }
        }
    }

    private fun buildCurrentSnapshot(context: Context, config: WidgetConfig): Map<String, String> {
        val today = LocalDate.now()
        val endDate = today.plusDays(LOOKAHEAD_DAYS)
        val events = CalendarRepository.queryEvents(context, today, endDate, config.sources)
        val map = linkedMapOf<String, String>()
        for (ev in events) {
            val key = ev.id.toString()
            if (!map.containsKey(key)) {
                val cleanTitle = CalendarRepository.stripEmails(ev.title) ?: ev.title
                val cleanLoc = CalendarRepository.stripEmails(ev.location).orEmpty()
                val timePart = if (ev.allDay) "allday" else ev.startTime?.toString().orEmpty()
                val endPart = if (ev.allDay) "" else ev.endTime?.toString().orEmpty()
                val sig = listOf(
                    cleanTitle,
                    ev.date.toString(),
                    timePart,
                    endPart,
                    ev.rrule.orEmpty(),
                    cleanLoc
                ).joinToString("|")
                map[key] = sig
            }
        }
        return map
    }

    private fun saveSnapshot(context: Context, snapshot: Map<String, String>, windowEnd: LocalDate) {
        val obj = JSONObject()
        for ((k, v) in snapshot) {
            obj.put(k, v)
        }
        context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
            .edit()
            .putString(KEY_SNAPSHOT, obj.toString())
            .putString(KEY_WINDOW_END, windowEnd.toString())
            .apply()
    }

    private fun loadSnapshot(context: Context): Pair<Map<String, String>, LocalDate?>? {
        val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
        val raw = prefs.getString(KEY_SNAPSHOT, null) ?: return null
        val endRaw = prefs.getString(KEY_WINDOW_END, null)
        val windowEnd = endRaw?.let { runCatching { LocalDate.parse(it) }.getOrNull() }
        val map = mutableMapOf<String, String>()
        runCatching {
            val obj = JSONObject(raw)
            val keys = obj.keys()
            while (keys.hasNext()) {
                val k = keys.next()
                map[k] = obj.optString(k, "")
            }
        }
        return map to windowEnd
    }

    private fun formatShortDate(isoDate: String?): String {
        val d = isoDate?.let { runCatching { LocalDate.parse(it) }.getOrNull() } ?: return ""
        val monthShort = FrenchCalendarUtils.MONTH_NAMES_FR[(d.monthValue - 1).coerceIn(0, 11)].lowercase().take(4)
        return "${d.dayOfMonth} $monthShort"
    }

    fun ensureBaseline(context: Context, config: WidgetConfig) {
        if (!CalendarRepository.hasCalendarPermission(context)) return
        val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
        if (prefs.contains(KEY_SNAPSHOT)) return
        refreshBaselineSilently(context, config)
    }

    fun refreshBaselineSilently(context: Context, config: WidgetConfig) {
        if (!CalendarRepository.hasCalendarPermission(context)) return
        val today = LocalDate.now()
        val snapshot = buildCurrentSnapshot(context, config)
        saveSnapshot(context, snapshot, today.plusDays(LOOKAHEAD_DAYS))
    }

    fun detectAndNotify(context: Context, config: WidgetConfig) {
        if (!CalendarRepository.hasCalendarPermission(context)) return
        val today = LocalDate.now()
        val newWindowEnd = today.plusDays(LOOKAHEAD_DAYS)
        val current = buildCurrentSnapshot(context, config)
        val previousPair = loadSnapshot(context)

        // First run: save silent baseline so we don't spam alerts for existing events
        if (previousPair == null) {
            saveSnapshot(context, current, newWindowEnd)
            return
        }

        val (prev, prevWindowEnd) = previousPair
        saveSnapshot(context, current, newWindowEnd)

        if (!config.sources.notificationsEnabled) return
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU &&
            ContextCompat.checkSelfPermission(
                context,
                Manifest.permission.POST_NOTIFICATIONS
            ) != PackageManager.PERMISSION_GRANTED
        ) {
            return
        }

        val added = mutableListOf<Pair<String, String>>()
        val modified = mutableListOf<Pair<String, String>>()
        val deleted = mutableListOf<Pair<String, String>>()

        for ((id, sig) in current) {
            val parts = sig.split("|")
            val title = parts.getOrNull(0).orEmpty()
            val dateStr = parts.getOrNull(1).orEmpty()
            val evDate = runCatching { LocalDate.parse(dateStr) }.getOrNull()
            val oldSig = prev[id]
            if (oldSig == null) {
                // Ignore events newly entering the 30-day rolling window at midnight
                if (prevWindowEnd == null || evDate == null || !evDate.isAfter(prevWindowEnd)) {
                    added.add(title to dateStr)
                }
            } else if (oldSig != sig) {
                modified.add(title to dateStr)
            }
        }

        for ((id, oldSig) in prev) {
            if (!current.containsKey(id)) {
                val parts = oldSig.split("|")
                val title = parts.getOrNull(0).orEmpty()
                val dateStr = parts.getOrNull(1).orEmpty()
                val evDate = runCatching { LocalDate.parse(dateStr) }.getOrNull()
                // Ignore past events naturally dropping out of the window
                if (evDate == null || !evDate.isBefore(today)) {
                    deleted.add(title to dateStr)
                }
            }
        }

        val total = added.size + modified.size + deleted.size
        if (total == 0) return

        val (notifTitle, notifBody, targetDate) = when {
            total == 1 && added.size == 1 -> {
                val (t, d) = added.first()
                val parsed = runCatching { LocalDate.parse(d) }.getOrNull()
                Triple("Nouvel événement synchronisé", "$t · ${formatShortDate(d)}", parsed)
            }
            total == 1 && modified.size == 1 -> {
                val (t, d) = modified.first()
                val parsed = runCatching { LocalDate.parse(d) }.getOrNull()
                Triple("Événement modifié", "$t · ${formatShortDate(d)}", parsed)
            }
            total == 1 && deleted.size == 1 -> {
                val (t, d) = deleted.first()
                Triple("Événement supprimé", "$t · ${formatShortDate(d)}", null)
            }
            else -> {
                val summary = buildList {
                    if (added.isNotEmpty()) add("${added.size} ajouté${if (added.size > 1) "s" else ""}")
                    if (modified.isNotEmpty()) add("${modified.size} modifié${if (modified.size > 1) "s" else ""}")
                    if (deleted.isNotEmpty()) add("${deleted.size} supprimé${if (deleted.size > 1) "s" else ""}")
                }.joinToString(", ")
                Triple("Agenda synchronisé", summary, null)
            }
        }

        ensureSyncChannel(context, config.sources.notificationsSound)

        val tapIntent = if (targetDate != null) {
            DayDetailActivity.createIntent(context, targetDate)
        } else {
            Intent(context, MainActivity::class.java).apply {
                flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP
            }
        }
        val contentIntent = PendingIntent.getActivity(
            context,
            SYNC_NOTIF_ID,
            tapIntent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )

        val builder = NotificationCompat.Builder(context, CHANNEL_SYNC_ID)
            .setSmallIcon(android.R.drawable.ic_popup_reminder)
            .setContentTitle(notifTitle)
            .setContentText(notifBody)
            .setStyle(NotificationCompat.BigTextStyle().bigText(notifBody))
            .setPriority(NotificationCompat.PRIORITY_HIGH)
            .setCategory(NotificationCompat.CATEGORY_EVENT)
            .setOnlyAlertOnce(false)
            .setSilent(!config.sources.notificationsSound)
            .setAutoCancel(true)
            .setContentIntent(contentIntent)

        runCatching {
            NotificationManagerCompat.from(context).notify(SYNC_NOTIF_ID, builder.build())
        }
    }
}
