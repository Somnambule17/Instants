package com.verrecal.app.data

import android.Manifest
import android.content.ContentUris
import android.content.Context
import android.content.pm.PackageManager
import android.provider.CalendarContract
import androidx.core.content.ContextCompat
import com.verrecal.app.model.SourcesConfig
import java.time.Instant
import java.time.LocalDate
import java.time.LocalTime
import java.time.ZoneId
import java.time.format.DateTimeFormatter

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
    val description: String? = null
)

object CalendarRepository {

    fun hasCalendarPermission(context: Context): Boolean {
        return ContextCompat.checkSelfPermission(
            context,
            Manifest.permission.READ_CALENDAR
        ) == PackageManager.PERMISSION_GRANTED
    }

    fun queryCalendars(context: Context): List<DeviceCalendar> {
        if (!hasCalendarPermission(context)) return emptyList()

        val projection = arrayOf(
            CalendarContract.Calendars._ID,
            CalendarContract.Calendars.CALENDAR_DISPLAY_NAME,
            CalendarContract.Calendars.ACCOUNT_NAME,
            CalendarContract.Calendars.CALENDAR_COLOR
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
                val accountIdx = cursor.getColumnIndexOrThrow(CalendarContract.Calendars.ACCOUNT_NAME)
                val colorIdx = cursor.getColumnIndexOrThrow(CalendarContract.Calendars.CALENDAR_COLOR)

                while (cursor.moveToNext()) {
                    val name = cursor.getString(nameIdx)?.takeIf { it.isNotBlank() } ?: "Calendrier"
                    val account = cursor.getString(accountIdx) ?: ""
                    result.add(
                        DeviceCalendar(
                            id = cursor.getLong(idIdx).toString(),
                            name = name,
                            account = account,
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
        sources: SourcesConfig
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
            CalendarContract.Instances.DESCRIPTION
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

                while (cursor.moveToNext()) {
                    if (enabledIds.isNotEmpty()) {
                        val calId = cursor.getLong(calIdIdx).toString()
                        if (calId !in enabledIds) continue
                    }
                    val allDay = cursor.getInt(allDayIdx) == 1
                    if (!sources.showAllDay && allDay) continue

                    val title = cursor.getString(titleIdx) ?: "(Sans titre)"
                    val loc = cursor.getString(locIdx)
                    val desc = cursor.getString(descIdx)
                    if (keyword.isNotEmpty() &&
                        !title.lowercase().contains(keyword) &&
                        !(loc ?: "").lowercase().contains(keyword)
                    ) {
                        continue
                    }

                    val beginMs = cursor.getLong(beginIdx)
                    val endMs = cursor.getLong(endIdx)
                    val zdt = Instant.ofEpochMilli(beginMs).atZone(zone)
                    val endZdt = if (endMs > beginMs) Instant.ofEpochMilli(endMs).atZone(zone) else null
                    result.add(
                        DeviceEvent(
                            id = cursor.getLong(idIdx),
                            title = title,
                            date = zdt.toLocalDate(),
                            startTime = if (allDay) null else zdt.toLocalTime(),
                            allDay = allDay,
                            color = cursor.getInt(colorIdx),
                            location = loc,
                            endTime = if (allDay) null else endZdt?.toLocalTime(),
                            description = desc
                        )
                    )
                }
            }
        }

        return result
    }

    fun formatTime(time: LocalTime?, format: String): String {
        if (time == null) return "Journée"
        val pattern = if (format == "12h") "h:mm a" else "HH:mm"
        return time.format(DateTimeFormatter.ofPattern(pattern))
    }
}
