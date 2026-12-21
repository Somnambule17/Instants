package com.verrecal.app

import android.Manifest
import android.content.ContentUris
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Bundle
import android.provider.CalendarContract
import androidx.activity.ComponentActivity
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.compose.setContent
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Text
import androidx.compose.material3.darkColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.verrecal.app.data.CalendarRepository
import com.verrecal.app.data.ConfigStore
import com.verrecal.app.data.DeviceEvent
import com.verrecal.app.data.FrenchCalendarUtils
import com.verrecal.app.widget.CalendarWidgetProvider
import java.time.LocalDate
import java.time.LocalDateTime
import java.time.LocalTime
import java.time.ZoneId

class DayDetailActivity : ComponentActivity() {

    private var selectedDateState by mutableStateOf(LocalDate.now())
    private var refreshTickState by mutableIntStateOf(0)

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        selectedDateState = parseDateExtra(intent)

        setContent {
            MaterialTheme(
                colorScheme = darkColorScheme(
                    primary = Color(0xFF7DA2D9),
                    onPrimary = Color(0xFF0B0E14),
                    surface = Color(0xFF141E30),
                    onSurface = Color(0xFFF8FAFC)
                )
            ) {
                DayDetailPopupScreen(
                    date = selectedDateState,
                    refreshTick = refreshTickState,
                    onDismiss = { finish() },
                    onOpenSettings = {
                        startActivity(
                            Intent(this, MainActivity::class.java).apply {
                                flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP
                            }
                        )
                        finish()
                    }
                )
            }
        }
    }

    override fun onResume() {
        super.onResume()
        refreshTickState++
        CalendarWidgetProvider.updateAllWidgets(this)
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        setIntent(intent)
        selectedDateState = parseDateExtra(intent)
        refreshTickState++
    }

    private fun parseDateExtra(intent: Intent?): LocalDate {
        val raw = intent?.getStringExtra(EXTRA_DATE_ISO)
        if (!raw.isNullOrBlank()) {
            runCatching { return LocalDate.parse(raw) }
        }
        return LocalDate.now()
    }

    companion object {
        const val EXTRA_DATE_ISO = "extra_date_iso"

        fun createIntent(context: Context, date: LocalDate): Intent {
            return Intent(context, DayDetailActivity::class.java).apply {
                putExtra(EXTRA_DATE_ISO, date.toString())
                flags = Intent.FLAG_ACTIVITY_NEW_TASK or
                    Intent.FLAG_ACTIVITY_SINGLE_TOP or
                    Intent.FLAG_ACTIVITY_CLEAR_TOP
            }
        }
    }
}

private fun launchInsertEvent(context: Context, date: LocalDate) {
    val zone = ZoneId.systemDefault()
    val startMs = LocalDateTime.of(date, LocalTime.of(9, 0)).atZone(zone).toInstant().toEpochMilli()
    val endMs = LocalDateTime.of(date, LocalTime.of(10, 0)).atZone(zone).toInstant().toEpochMilli()
    val intent = Intent(Intent.ACTION_INSERT).apply {
        data = CalendarContract.Events.CONTENT_URI
        putExtra(CalendarContract.EXTRA_EVENT_BEGIN_TIME, startMs)
        putExtra(CalendarContract.EXTRA_EVENT_END_TIME, endMs)
        flags = Intent.FLAG_ACTIVITY_NEW_TASK
    }
    runCatching { context.startActivity(intent) }
}

private fun launchViewEvent(context: Context, eventId: Long) {
    val uri: Uri = ContentUris.withAppendedId(CalendarContract.Events.CONTENT_URI, eventId)
    val intent = Intent(Intent.ACTION_VIEW).apply {
        data = uri
        flags = Intent.FLAG_ACTIVITY_NEW_TASK
    }
    runCatching { context.startActivity(intent) }
}

@Composable
private fun DayDetailPopupScreen(
    date: LocalDate,
    refreshTick: Int,
    onDismiss: () -> Unit,
    onOpenSettings: () -> Unit
) {
    val context = LocalContext.current
    var localTick by remember { mutableIntStateOf(0) }
    val combinedTick = refreshTick + localTick
    var hasPermission by remember(combinedTick) {
        mutableStateOf(CalendarRepository.hasCalendarPermission(context))
    }

    val permLauncher = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.RequestPermission()
    ) { granted ->
        hasPermission = granted
        localTick++
        if (granted) CalendarWidgetProvider.updateAllWidgets(context)
    }

    val config = remember(combinedTick) { ConfigStore.loadConfig(context) }
    val events: List<DeviceEvent> = remember(date, hasPermission, combinedTick) {
        if (hasPermission) {
            CalendarRepository.queryEvents(context, date, date, config.sources)
        } else {
            emptyList()
        }
    }
    val holidayName = remember(date, config.calendar.specialDays.showFrenchHolidays) {
        if (config.calendar.specialDays.showFrenchHolidays) {
            FrenchCalendarUtils.frenchHolidays(date.year)[date]
        } else {
            null
        }
    }

    val dayName = FrenchCalendarUtils.WEEKDAYS_FULL[(date.dayOfWeek.value - 1).coerceIn(0, 6)]
    val monthName = FrenchCalendarUtils.MONTH_NAMES_FR[(date.monthValue - 1).coerceIn(0, 11)].lowercase()
    val weekNum = FrenchCalendarUtils.isoWeekNumber(date)
    val isLightTheme = config.glass.style == "light"

    val cardBrush = if (isLightTheme) {
        Brush.linearGradient(listOf(Color(0xF0FFFFFF), Color(0xE0EBF1F8)))
    } else {
        Brush.linearGradient(listOf(Color(0xEB151E2E), Color(0xE60D1420)))
    }
    val titleColor = if (isLightTheme) Color(0xFF0F172A) else Color(0xFFF8FAFC)
    val subColor = if (isLightTheme) Color(0xFF475569) else Color(0xFFCBD5E1)
    val dividerColor = if (isLightTheme) Color(0x1A0F172A) else Color(0x22FFFFFF)
    val chipBg = if (isLightTheme) Color(0x140F172A) else Color(0x1FFFFFFF)

    Box(
        modifier = Modifier
            .fillMaxSize()
            .clickable(
                interactionSource = remember { MutableInteractionSource() },
                indication = null,
                onClick = onDismiss
            )
            .padding(horizontal = 24.dp, vertical = 40.dp),
        contentAlignment = Alignment.Center
    ) {
        Card(
            modifier = Modifier
                .fillMaxWidth()
                .clickable(
                    interactionSource = remember { MutableInteractionSource() },
                    indication = null,
                    onClick = {}
                ),
            shape = RoundedCornerShape(28.dp),
            colors = CardDefaults.cardColors(containerColor = Color.Transparent),
            border = BorderStroke(1.dp, if (isLightTheme) Color(0x33FFFFFF) else Color(0x30FFFFFF)),
            elevation = CardDefaults.cardElevation(defaultElevation = 18.dp)
        ) {
            Column(
                modifier = Modifier
                    .background(cardBrush)
                    .fillMaxWidth()
            ) {
                // Header
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(start = 18.dp, end = 14.dp, top = 16.dp, bottom = 12.dp),
                    verticalAlignment = Alignment.Top,
                    horizontalArrangement = Arrangement.SpaceBetween
                ) {
                    Column(modifier = Modifier.weight(1f)) {
                        Text(
                            text = "$dayName ${date.dayOfMonth} $monthName ${date.year}",
                            color = titleColor,
                            fontSize = 17.sp,
                            fontWeight = FontWeight.SemiBold,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis
                        )
                        Spacer(modifier = Modifier.height(2.dp))
                        val eventCountLabel = when (events.size) {
                            0 -> "Aucun événement"
                            1 -> "1 événement"
                            else -> "${events.size} événements"
                        }
                        Text(
                            text = "Semaine $weekNum · $eventCountLabel",
                            color = subColor,
                            fontSize = 12.sp
                        )
                    }

                    Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                        Box(
                            modifier = Modifier
                                .size(30.dp)
                                .clip(CircleShape)
                                .background(Color(0xFF7DA2D9))
                                .clickable { launchInsertEvent(context, date) },
                            contentAlignment = Alignment.Center
                        ) {
                            Text(
                                text = "+",
                                color = Color(0xFF0B0E14),
                                fontSize = 18.sp,
                                fontWeight = FontWeight.Bold
                            )
                        }
                        Box(
                            modifier = Modifier
                                .size(30.dp)
                                .clip(CircleShape)
                                .background(chipBg)
                                .clickable { onDismiss() },
                            contentAlignment = Alignment.Center
                        ) {
                            Text(
                                text = "✕",
                                color = titleColor,
                                fontSize = 13.sp,
                                fontWeight = FontWeight.SemiBold
                            )
                        }
                    }
                }

                HorizontalDivider(color = dividerColor, thickness = 1.dp)

                // Body (events list or empty / permission state)
                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .heightIn(max = 360.dp)
                        .verticalScroll(rememberScrollState())
                        .padding(14.dp),
                    verticalArrangement = Arrangement.spacedBy(10.dp)
                ) {
                    if (holidayName != null) {
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .clip(RoundedCornerShape(16.dp))
                                .background(Color(0x28FB7185))
                                .padding(horizontal = 12.dp, vertical = 10.dp),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(10.dp)
                        ) {
                            Box(
                                modifier = Modifier
                                    .width(4.dp)
                                    .height(22.dp)
                                    .clip(RoundedCornerShape(4.dp))
                                    .background(Color(0xFFFB7185))
                            )
                            Column {
                                Text(
                                    text = "Jour férié",
                                    color = Color(0xFFFB7185),
                                    fontSize = 10.sp,
                                    fontWeight = FontWeight.SemiBold
                                )
                                Text(
                                    text = holidayName,
                                    color = titleColor,
                                    fontSize = 13.sp,
                                    fontWeight = FontWeight.SemiBold
                                )
                            }
                        }
                    }

                    if (!hasPermission) {
                        Column(
                            modifier = Modifier
                                .fillMaxWidth()
                                .clip(RoundedCornerShape(18.dp))
                                .background(chipBg)
                                .padding(16.dp),
                            horizontalAlignment = Alignment.CenterHorizontally,
                            verticalArrangement = Arrangement.spacedBy(10.dp)
                        ) {
                            Text(
                                text = "Autorisez l’accès aux calendriers pour afficher les événements du jour.",
                                color = subColor,
                                fontSize = 12.sp
                            )
                            Button(
                                onClick = { permLauncher.launch(Manifest.permission.READ_CALENDAR) },
                                shape = RoundedCornerShape(12.dp),
                                colors = ButtonDefaults.buttonColors(
                                    containerColor = Color(0xFF7DA2D9),
                                    contentColor = Color(0xFF0B0E14)
                                )
                            ) {
                                Text("Autoriser")
                            }
                        }
                    } else if (events.isEmpty() && holidayName == null) {
                        Box(
                            modifier = Modifier
                                .fillMaxWidth()
                                .clip(RoundedCornerShape(18.dp))
                                .background(chipBg)
                                .padding(vertical = 26.dp, horizontal = 16.dp),
                            contentAlignment = Alignment.Center
                        ) {
                            Text(
                                text = config.sources.fields.emptyMessage,
                                color = subColor,
                                fontSize = 12.sp
                            )
                        }
                    } else {
                        events.forEach { ev ->
                            val accent = if (ev.color != 0) Color(ev.color) else Color(0xFF60A5FA)
                            val timeLabel = if (ev.allDay) {
                                "Journée entière"
                            } else if (ev.endTime != null) {
                                "${CalendarRepository.formatTime(ev.startTime, config.sources.fields.timeFormat)} – ${CalendarRepository.formatTime(ev.endTime, config.sources.fields.timeFormat)}"
                            } else {
                                CalendarRepository.formatTime(ev.startTime, config.sources.fields.timeFormat)
                            }

                            Row(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .clip(RoundedCornerShape(18.dp))
                                    .background(accent.copy(alpha = if (isLightTheme) 0.14f else 0.19f))
                                    .clickable { launchViewEvent(context, ev.id) }
                                    .padding(12.dp),
                                horizontalArrangement = Arrangement.spacedBy(10.dp),
                                verticalAlignment = Alignment.Top
                            ) {
                                Box(
                                    modifier = Modifier
                                        .width(4.dp)
                                        .height(32.dp)
                                        .clip(RoundedCornerShape(4.dp))
                                        .background(accent)
                                )
                                Column(
                                    modifier = Modifier.weight(1f),
                                    verticalArrangement = Arrangement.spacedBy(2.dp)
                                ) {
                                    Text(
                                        text = timeLabel,
                                        color = subColor,
                                        fontSize = 11.sp,
                                        fontWeight = FontWeight.Medium
                                    )
                                    Text(
                                        text = ev.title,
                                        color = titleColor,
                                        fontSize = 14.sp,
                                        fontWeight = FontWeight.SemiBold
                                    )
                                    if (!ev.location.isNullOrBlank()) {
                                        Text(
                                            text = ev.location,
                                            color = subColor,
                                            fontSize = 11.sp,
                                            maxLines = 1,
                                            overflow = TextOverflow.Ellipsis
                                        )
                                    }
                                    if (!ev.description.isNullOrBlank()) {
                                        Text(
                                            text = ev.description,
                                            color = subColor.copy(alpha = 0.9f),
                                            fontSize = 11.sp,
                                            maxLines = 3,
                                            overflow = TextOverflow.Ellipsis
                                        )
                                    }
                                }
                            }
                        }
                    }
                }

                HorizontalDivider(color = dividerColor, thickness = 1.dp)

                // Footer actions
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(horizontal = 14.dp, vertical = 12.dp),
                    horizontalArrangement = Arrangement.spacedBy(10.dp)
                ) {
                    OutlinedButton(
                        onClick = onOpenSettings,
                        shape = RoundedCornerShape(14.dp),
                        border = BorderStroke(1.dp, dividerColor)
                    ) {
                        Text("Réglages", color = subColor, fontSize = 12.sp)
                    }
                    Button(
                        onClick = { launchInsertEvent(context, date) },
                        modifier = Modifier.weight(1f),
                        shape = RoundedCornerShape(14.dp),
                        colors = ButtonDefaults.buttonColors(
                            containerColor = Color(0xFF7DA2D9),
                            contentColor = Color(0xFF0B0E14)
                        )
                    ) {
                        Text(
                            text = "+ Ajouter un événement",
                            fontSize = 12.sp,
                            fontWeight = FontWeight.SemiBold
                        )
                    }
                }
            }
        }
    }
}
