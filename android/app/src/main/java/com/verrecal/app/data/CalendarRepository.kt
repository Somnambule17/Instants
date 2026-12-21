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

data class DeviceEvent(
    val id: Long,
    val title: String,
    val date: LocalDate,
    val startTime: LocalTime?,
    val allDay: Boolean,
    val color: Int,
    val location: String?
)

object CalendarRepository {

    fun hasCalendarPermission(context: Context): Boolean {
        return ContextCompat.checkSelfPermission(
            context,
            Manifest.permission.READ_CALENDAR
        ) == PackageManager.PERMISSION_GRANTED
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
            CalendarContract.Instances.TITLE,
            CalendarContract.Instances.BEGIN,
            CalendarContract.Instances.ALL_DAY,
            CalendarContract.Instances.DISPLAY_COLOR,
            CalendarContract.Instances.EVENT_LOCATION
        )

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
                val titleIdx = cursor.getColumnIndexOrThrow(CalendarContract.Instances.TITLE)
                val beginIdx = cursor.getColumnIndexOrThrow(CalendarContract.Instances.BEGIN)
                val allDayIdx = cursor.getColumnIndexOrThrow(CalendarContract.Instances.ALL_DAY)
                val colorIdx = cursor.getColumnIndexOrThrow(CalendarContract.Instances.DISPLAY_COLOR)
                val locIdx = cursor.getColumnIndexOrThrow(CalendarContract.Instances.EVENT_LOCATION)

                while (cursor.moveToNext()) {
                    val allDay = cursor.getInt(allDayIdx) == 1
                    if (!sources.showAllDay && allDay) continue

                    val title = cursor.getString(titleIdx) ?: "(Sans titre)"
                    val loc = cursor.getString(locIdx)
                    if (keyword.isNotEmpty() &&
                        !title.lowercase().contains(keyword) &&
                        !(loc ?: "").lowercase().contains(keyword)
                    ) {
                        continue
                    }

                    val beginMs = cursor.getLong(beginIdx)
                    val zdt = Instant.ofEpochMilli(beginMs).atZone(zone)
                    result.add(
                        DeviceEvent(
                            id = cursor.getLong(idIdx),
                            title = title,
                            date = zdt.toLocalDate(),
                            startTime = if (allDay) null else zdt.toLocalTime(),
                            allDay = allDay,
                            color = cursor.getInt(colorIdx),
                            location = loc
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
