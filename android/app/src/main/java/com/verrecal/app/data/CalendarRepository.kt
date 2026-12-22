package com.verrecal.app.data

import android.Manifest
import android.content.ContentUris
import android.content.ContentValues
import android.content.Context
import android.content.pm.PackageManager
import android.provider.CalendarContract
import androidx.core.content.ContextCompat
import com.verrecal.app.model.SourcesConfig
import java.time.Instant
import java.time.LocalDate
import java.time.LocalDateTime
import java.time.LocalTime
import java.time.ZoneId
import java.time.ZoneOffset
import java.time.format.DateTimeFormatter
import java.util.TimeZone

data class DeviceCalendar(
    val id: String,
    val name: String,
    val account: String,
    val color: Int
)

data class DeviceEvent(
    val id: Long,
    val title: String,
    val date: LocalDate,
    val startTime: LocalTime?,
    val allDay: Boolean,
    val color: Int,
    val location: String?,
    val endTime: LocalTime? = null,
    val description: String? = null,
    val calendarId: Long = 0L,
    val rrule: String? = null,
    val creatorFirstName: String? = null
)

object CalendarRepository {

    fun hasCalendarPermission(context: Context): Boolean {
        return ContextCompat.checkSelfPermission(
            context,
            Manifest.permission.READ_CALENDAR
        ) == PackageManager.PERMISSION_GRANTED
    }

    fun hasWriteCalendarPermission(context: Context): Boolean {
        return ContextCompat.checkSelfPermission(
            context,
            Manifest.permission.WRITE_CALENDAR
        ) == PackageManager.PERMISSION_GRANTED
    }

    private val EMAIL_REGEX = Regex("(?i)(?:mailto:)?[A-Z0-9._%+\\-]+@[A-Z0-9.\\-]+\\.[A-Z]{2,}")

    val RANDOM_EVENT_PALETTE: IntArray = intArrayOf(
        0xFFFF3B30.toInt(),
        0xFFFF6B35.toInt(),
        0xFFFF9500.toInt(),
        0xFFFACC15.toInt(),
        0xFFA3E635.toInt(),
        0xFF22C55E.toInt(),
        0xFF10B981.toInt(),
        0xFF14B8A6.toInt(),
        0xFF06B6D4.toInt(),
        0xFF0EA5E9.toInt(),
        0xFF3B82F6.toInt(),
        0xFF6366F1.toInt(),
        0xFF8B5CF6.toInt(),
        0xFFA855F7.toInt(),
        0xFFEC4899.toInt(),
        0xFFF43F5E.toInt()
    )

    fun randomEventColor(event: DeviceEvent): Int {
        val seed = "${event.id}|${event.title}|${event.date}|${event.calendarId}"
        var hash = -2128831035 // 0x811c9dc5 (FNV-1a offset basis)
        for (ch in seed) {
            hash = hash xor ch.code
            hash *= 16777619
        }
        val idx = (hash and 0x7FFFFFFF) % RANDOM_EVENT_PALETTE.size
        return RANDOM_EVENT_PALETTE[idx]
    }

    fun resolveEventColor(event: DeviceEvent, randomColors: Boolean): Int {
        if (randomColors) return randomEventColor(event)
        return if (event.color != 0) event.color else 0xFF60A5FA.toInt()
    }

    fun stripEmails(raw: String?): String? {
        if (raw.isNullOrBlank()) return null
        val cleaned = raw
            .replace(EMAIL_REGEX, "")
            .replace(Regex("[<>()]\\s*[<>()]"), "")
            .replace(Regex("\\s{2,}"), " ")
            .trim(' ', '·', '-', ',', ';')
        return cleaned.takeIf { it.isNotBlank() }
    }

    fun sanitizeCalendarName(raw: String?, isPrimary: Boolean = false): String {
        val trimmed = raw?.trim().orEmpty()
        if (trimmed.isEmpty()) return if (isPrimary) "Agenda principal" else "Agenda"
        if (trimmed.contains("@")) {
            val withoutEmail = stripEmails(trimmed)
            return if (!withoutEmail.isNullOrBlank()) withoutEmail else if (isPrimary) "Agenda principal" else "Agenda"
        }
        return trimmed
    }

    fun queryWritableCalendars(context: Context): List<DeviceCalendar> {
        if (!hasCalendarPermission(context)) return emptyList()

        val projection = arrayOf(
            CalendarContract.Calendars._ID,
            CalendarContract.Calendars.CALENDAR_DISPLAY_NAME,
            CalendarContract.Calendars.CALENDAR_COLOR,
            CalendarContract.Calendars.CALENDAR_ACCESS_LEVEL,
            CalendarContract.Calendars.IS_PRIMARY
        )
        val selection =
            "${CalendarContract.Calendars.VISIBLE} = 1 AND ${CalendarContract.Calendars.CALENDAR_ACCESS_LEVEL} >= ?"
        val selectionArgs = arrayOf(CalendarContract.Calendars.CAL_ACCESS_CONTRIBUTOR.toString())
        val result = mutableListOf<DeviceCalendar>()

        runCatching {
            context.contentResolver.query(
                CalendarContract.Calendars.CONTENT_URI,
                projection,
                selection,
                selectionArgs,
                "${CalendarContract.Calendars.IS_PRIMARY} DESC, ${CalendarContract.Calendars.CALENDAR_DISPLAY_NAME} ASC"
            )?.use { cursor ->
                val idIdx = cursor.getColumnIndexOrThrow(CalendarContract.Calendars._ID)
                val nameIdx = cursor.getColumnIndexOrThrow(CalendarContract.Calendars.CALENDAR_DISPLAY_NAME)
                val colorIdx = cursor.getColumnIndexOrThrow(CalendarContract.Calendars.CALENDAR_COLOR)
                val primaryIdx = cursor.getColumnIndex(CalendarContract.Calendars.IS_PRIMARY)

                while (cursor.moveToNext()) {
                    val isPrimary = primaryIdx >= 0 && cursor.getInt(primaryIdx) == 1
                    val name = sanitizeCalendarName(cursor.getString(nameIdx), isPrimary)
                    result.add(
                        DeviceCalendar(
                            id = cursor.getLong(idIdx).toString(),
                            name = name,
                            account = "",
                            color = cursor.getInt(colorIdx)
                        )
                    )
                }
            }
        }
        return result
    }

    fun queryCalendars(context: Context): List<DeviceCalendar> {
        if (!hasCalendarPermission(context)) return emptyList()

        val projection = arrayOf(
            CalendarContract.Calendars._ID,
            CalendarContract.Calendars.CALENDAR_DISPLAY_NAME,
            CalendarContract.Calendars.CALENDAR_COLOR,
            CalendarContract.Calendars.IS_PRIMARY
        )
        val selection = "${CalendarContract.Calendars.VISIBLE} = 1"
        val result = mutableListOf<DeviceCalendar>()

        runCatching {
            context.contentResolver.query(
                CalendarContract.Calendars.CONTENT_URI,
                projection,
                selection,
                null,
                "${CalendarContract.Calendars.CALENDAR_DISPLAY_NAME} ASC"
            )?.use { cursor ->
                val idIdx = cursor.getColumnIndexOrThrow(CalendarContract.Calendars._ID)
                val nameIdx = cursor.getColumnIndexOrThrow(CalendarContract.Calendars.CALENDAR_DISPLAY_NAME)
                val colorIdx = cursor.getColumnIndexOrThrow(CalendarContract.Calendars.CALENDAR_COLOR)
                val primaryIdx = cursor.getColumnIndex(CalendarContract.Calendars.IS_PRIMARY)

                while (cursor.moveToNext()) {
                    val isPrimary = primaryIdx >= 0 && cursor.getInt(primaryIdx) == 1
                    val name = sanitizeCalendarName(cursor.getString(nameIdx), isPrimary)
                    result.add(
                        DeviceCalendar(
                            id = cursor.getLong(idIdx).toString(),
                            name = name,
                            account = "",
                            color = cursor.getInt(colorIdx)
                        )
                    )
                }
            }
        }
        return result
    }

    fun queryEvents(
        context: Context,
        startDate: LocalDate,
        endDate: LocalDate,
        sources: SourcesConfig,
        includeCreatorNames: Boolean = false
    ): List<DeviceEvent> {
        if (!hasCalendarPermission(context)) return emptyList()

        val zone = ZoneId.systemDefault()
        val startMillis = startDate.atStartOfDay(zone).toInstant().toEpochMilli()
        val endMillis = endDate.plusDays(1).atStartOfDay(zone).toInstant().toEpochMilli()

        val builder = CalendarContract.Instances.CONTENT_URI.buildUpon()
        ContentUris.appendId(builder, startMillis)
        ContentUris.appendId(builder, endMillis)

        val projection = arrayOf(
            CalendarContract.Instances.EVENT_ID,
            CalendarContract.Instances.CALENDAR_ID,
            CalendarContract.Instances.TITLE,
            CalendarContract.Instances.BEGIN,
            CalendarContract.Instances.END,
            CalendarContract.Instances.ALL_DAY,
            CalendarContract.Instances.DISPLAY_COLOR,
            CalendarContract.Instances.EVENT_LOCATION,
            CalendarContract.Instances.DESCRIPTION,
            CalendarContract.Instances.RRULE,
            CalendarContract.Instances.ORGANIZER,
            CalendarContract.Instances.OWNER_ACCOUNT
        )

        val enabledIds = sources.enabledCalendarIds.toSet()
        val keyword = sources.keywordFilter.trim().lowercase()
        val result = mutableListOf<DeviceEvent>()

        runCatching {
            context.contentResolver.query(
                builder.build(),
                projection,
                null,
                null,
                "${CalendarContract.Instances.BEGIN} ASC"
            )?.use { cursor ->
                val idIdx = cursor.getColumnIndexOrThrow(CalendarContract.Instances.EVENT_ID)
                val calIdIdx = cursor.getColumnIndexOrThrow(CalendarContract.Instances.CALENDAR_ID)
                val titleIdx = cursor.getColumnIndexOrThrow(CalendarContract.Instances.TITLE)
                val beginIdx = cursor.getColumnIndexOrThrow(CalendarContract.Instances.BEGIN)
                val endIdx = cursor.getColumnIndexOrThrow(CalendarContract.Instances.END)
                val allDayIdx = cursor.getColumnIndexOrThrow(CalendarContract.Instances.ALL_DAY)
                val colorIdx = cursor.getColumnIndexOrThrow(CalendarContract.Instances.DISPLAY_COLOR)
                val locIdx = cursor.getColumnIndexOrThrow(CalendarContract.Instances.EVENT_LOCATION)
                val descIdx = cursor.getColumnIndexOrThrow(CalendarContract.Instances.DESCRIPTION)
                val rruleIdx = cursor.getColumnIndexOrThrow(CalendarContract.Instances.RRULE)
                val organizerIdx = cursor.getColumnIndex(CalendarContract.Instances.ORGANIZER)
                val ownerIdx = cursor.getColumnIndex(CalendarContract.Instances.OWNER_ACCOUNT)

                while (cursor.moveToNext()) {
                    val calIdLong = cursor.getLong(calIdIdx)
                    if (enabledIds.isNotEmpty() && calIdLong.toString() !in enabledIds) continue
                    val allDay = cursor.getInt(allDayIdx) == 1
                    if (!sources.showAllDay && allDay) continue

                    val eventId = cursor.getLong(idIdx)
                    val title = cursor.getString(titleIdx) ?: "(Sans titre)"
                    val loc = cursor.getString(locIdx)
                    val desc = cursor.getString(descIdx)
                    val rrule = cursor.getString(rruleIdx)
                    val organizer = if (organizerIdx >= 0) cursor.getString(organizerIdx) else null
                    val ownerAccount = if (ownerIdx >= 0) cursor.getString(ownerIdx) else null
                    if (keyword.isNotEmpty() &&
                        !title.lowercase().contains(keyword) &&
                        !(loc ?: "").lowercase().contains(keyword)
                    ) {
                        continue
                    }

                    val beginMs = cursor.getLong(beginIdx)
                    val endMs = cursor.getLong(endIdx)
                    val zdt = if (allDay) {
                        Instant.ofEpochMilli(beginMs).atZone(ZoneOffset.UTC)
                    } else {
                        Instant.ofEpochMilli(beginMs).atZone(zone)
                    }
                    val endZdt = if (!allDay && endMs > beginMs) {
                        Instant.ofEpochMilli(endMs).atZone(zone)
                    } else {
                        null
                    }
                    val creatorFirstName = resolveCreatorFirstName(
                        context = context,
                        eventId = eventId,
                        organizer = organizer,
                        ownerAccount = ownerAccount,
                        lookupAttendees = includeCreatorNames
                    )
                    result.add(
                        DeviceEvent(
                            id = eventId,
                            title = title,
                            date = zdt.toLocalDate(),
                            startTime = if (allDay) null else zdt.toLocalTime(),
                            allDay = allDay,
                            color = cursor.getInt(colorIdx),
                            location = loc,
                            endTime = endZdt?.toLocalTime(),
                            description = desc,
                            calendarId = calIdLong,
                            rrule = rrule,
                            creatorFirstName = creatorFirstName
                        )
                    )
                }
            }
        }

        return result
    }

    private fun resolveCreatorFirstName(
        context: Context,
        eventId: Long,
        organizer: String?,
        ownerAccount: String?,
        lookupAttendees: Boolean
    ): String? {
        if (lookupAttendees) {
            val attendeeName = queryOrganizerAttendeeName(context, eventId, organizer)
            extractFirstName(attendeeName)?.let { return it }
        }
        extractFirstName(organizer)?.let { return it }
        return extractFirstName(ownerAccount)
    }

    private fun queryOrganizerAttendeeName(
        context: Context,
        eventId: Long,
        organizerEmail: String?
    ): String? {
        val projection = arrayOf(
            CalendarContract.Attendees.ATTENDEE_NAME,
            CalendarContract.Attendees.ATTENDEE_EMAIL,
            CalendarContract.Attendees.ATTENDEE_RELATIONSHIP
        )
        return runCatching {
            context.contentResolver.query(
                CalendarContract.Attendees.CONTENT_URI,
                projection,
                "${CalendarContract.Attendees.EVENT_ID} = ?",
                arrayOf(eventId.toString()),
                null
            )?.use { cursor ->
                val nameIdx = cursor.getColumnIndex(CalendarContract.Attendees.ATTENDEE_NAME)
                val emailIdx = cursor.getColumnIndex(CalendarContract.Attendees.ATTENDEE_EMAIL)
                val relIdx = cursor.getColumnIndex(CalendarContract.Attendees.ATTENDEE_RELATIONSHIP)
                var fallbackMatch: String? = null
                while (cursor.moveToNext()) {
                    val name = if (nameIdx >= 0) cursor.getString(nameIdx)?.trim() else null
                    val email = if (emailIdx >= 0) cursor.getString(emailIdx)?.trim() else null
                    val rel = if (relIdx >= 0) cursor.getInt(relIdx) else -1
                    if (name.isNullOrBlank()) continue
                    if (rel == CalendarContract.Attendees.RELATIONSHIP_ORGANIZER) {
                        return@use name
                    }
                    if (!organizerEmail.isNullOrBlank() && email.equals(organizerEmail, ignoreCase = true)) {
                        fallbackMatch = name
                    }
                }
                fallbackMatch
            }
        }.getOrNull()
    }

    private fun extractFirstName(raw: String?): String? {
        val trimmed = raw?.trim().orEmpty()
        if (trimmed.isEmpty()) return null

        val ignoredTerms = setOf(
            "unknown", "noreply", "no-reply", "admin", "calendar",
            "agenda", "contact", "info", "owner", "local", "calendrier"
        )

        val candidate = if (trimmed.contains("@")) {
            val atIndex = trimmed.indexOf('@')
            val localPart = trimmed.substring(0, atIndex).trim()
            val domain = trimmed.substring(atIndex + 1).lowercase()
            if (domain.endsWith("group.calendar.google.com") ||
                domain.endsWith("holiday.calendar.google.com") ||
                domain.endsWith("import.calendar.google.com") ||
                domain.endsWith("resource.calendar.google.com") ||
                domain.endsWith("calendar.google.com") ||
                domain == "local" ||
                domain == "localhost"
            ) {
                return null
            }
            if (localPart.lowercase() in ignoredTerms) return null
            localPart.split(Regex("[._+\\s]+")).firstOrNull().orEmpty()
        } else {
            val firstWord = trimmed.split(Regex("\\s+")).firstOrNull().orEmpty()
            if (firstWord.lowercase() in ignoredTerms) return null
            firstWord
        }

        val cleaned = candidate
            .replace(Regex("[0-9]+"), "")
            .trim('-', '\'', ' ')
        if (cleaned.length < 2 || cleaned.length > 24) return null
        if (!cleaned.all { it.isLetter() || it == '-' || it == '\'' }) return null

        return cleaned
            .split('-')
            .filter { it.isNotEmpty() }
            .joinToString("-") { part ->
                part.lowercase().replaceFirstChar { ch -> ch.titlecase() }
            }
            .takeIf { it.length >= 2 }
    }

    private fun buildEventValues(
        calendarId: Long,
        title: String,
        date: LocalDate,
        allDay: Boolean,
        startTime: LocalTime,
        endTime: LocalTime,
        location: String?,
        description: String?,
        color: Int?,
        rrule: String?
    ): ContentValues {
        val zone = ZoneId.systemDefault()
        val startMs: Long
        val endMs: Long
        val tzId: String

        if (allDay) {
            // Android CalendarContract expects UTC midnight for all-day events
            startMs = date.atStartOfDay(ZoneOffset.UTC).toInstant().toEpochMilli()
            endMs = date.plusDays(1).atStartOfDay(ZoneOffset.UTC).toInstant().toEpochMilli()
            tzId = "UTC"
        } else {
            val startDt = LocalDateTime.of(date, startTime)
            val endDt = if (endTime.isAfter(startTime)) {
                LocalDateTime.of(date, endTime)
            } else {
                startDt.plusHours(1)
            }
            startMs = startDt.atZone(zone).toInstant().toEpochMilli()
            endMs = endDt.atZone(zone).toInstant().toEpochMilli()
            tzId = TimeZone.getDefault().id
        }

        return ContentValues().apply {
            put(CalendarContract.Events.CALENDAR_ID, calendarId)
            put(CalendarContract.Events.TITLE, title.trim())
            put(CalendarContract.Events.DTSTART, startMs)
            put(CalendarContract.Events.DTEND, endMs)
            put(CalendarContract.Events.ALL_DAY, if (allDay) 1 else 0)
            put(CalendarContract.Events.EVENT_TIMEZONE, tzId)
            put(CalendarContract.Events.EVENT_LOCATION, location?.trim().orEmpty())
            put(CalendarContract.Events.DESCRIPTION, description?.trim().orEmpty())
            if (color != null && color != 0) {
                put(CalendarContract.Events.EVENT_COLOR, color)
            }
            if (!rrule.isNullOrBlank()) {
                put(CalendarContract.Events.RRULE, rrule)
            } else {
                putNull(CalendarContract.Events.RRULE)
            }
        }
    }

    fun insertEvent(
        context: Context,
        calendarId: Long,
        title: String,
        date: LocalDate,
        allDay: Boolean,
        startTime: LocalTime,
        endTime: LocalTime,
        location: String?,
        description: String?,
        color: Int?,
        rrule: String?,
        reminderMinutes: List<Int>
    ): Long? {
        if (!hasWriteCalendarPermission(context)) return null
        val values = buildEventValues(
            calendarId, title, date, allDay, startTime, endTime, location, description, color, rrule
        )
        return runCatching {
            val uri = context.contentResolver.insert(CalendarContract.Events.CONTENT_URI, values)
            val eventId = uri?.lastPathSegment?.toLongOrNull()
            if (eventId != null && reminderMinutes.isNotEmpty()) {
                reminderMinutes.distinct().forEach { mins ->
                    val remValues = ContentValues().apply {
                        put(CalendarContract.Reminders.EVENT_ID, eventId)
                        put(CalendarContract.Reminders.MINUTES, mins.coerceAtLeast(0))
                        put(CalendarContract.Reminders.METHOD, CalendarContract.Reminders.METHOD_ALERT)
                    }
                    runCatching {
                        context.contentResolver.insert(CalendarContract.Reminders.CONTENT_URI, remValues)
                    }
                }
            }
            eventId
        }.getOrNull()
    }

    fun updateEvent(
        context: Context,
        eventId: Long,
        calendarId: Long,
        title: String,
        date: LocalDate,
        allDay: Boolean,
        startTime: LocalTime,
        endTime: LocalTime,
        location: String?,
        description: String?,
        color: Int?,
        rrule: String?
    ): Boolean {
        if (!hasWriteCalendarPermission(context)) return false
        val values = buildEventValues(
            calendarId, title, date, allDay, startTime, endTime, location, description, color, rrule
        )
        return runCatching {
            val uri = ContentUris.withAppendedId(CalendarContract.Events.CONTENT_URI, eventId)
            context.contentResolver.update(uri, values, null, null) > 0
        }.getOrDefault(false)
    }

    fun deleteEvent(context: Context, eventId: Long): Boolean {
        if (!hasWriteCalendarPermission(context)) return false
        return runCatching {
            val uri = ContentUris.withAppendedId(CalendarContract.Events.CONTENT_URI, eventId)
            context.contentResolver.delete(uri, null, null) > 0
        }.getOrDefault(false)
    }

    fun formatTime(time: LocalTime?, format: String): String {
        if (time == null) return "Journée"
        val pattern = if (format == "12h") "h:mm a" else "HH:mm"
        return time.format(DateTimeFormatter.ofPattern(pattern))
    }
}
