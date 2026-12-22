package com.verrecal.app

import android.Manifest
import android.app.TimePickerDialog
import android.content.Context
import android.content.Intent
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.compose.setContent
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.Slider
import androidx.compose.material3.SliderDefaults
import androidx.compose.material3.Switch
import androidx.compose.material3.SwitchDefaults
import androidx.compose.material3.Text
import androidx.compose.material3.darkColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableFloatStateOf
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
import androidx.compose.ui.text.input.KeyboardCapitalization
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.window.Dialog
import com.verrecal.app.data.CalendarRepository
import com.verrecal.app.data.ConfigStore
import com.verrecal.app.data.DeviceCalendar
import com.verrecal.app.data.DeviceEvent
import com.verrecal.app.data.FrenchCalendarUtils
import com.verrecal.app.widget.CalendarWidgetProvider
import com.verrecal.app.widget.SyncChangeNotifier
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import java.time.LocalDate
import java.time.LocalTime

private val EVENT_COLOR_SWATCHES = listOf(
    0xFF60A5FA.toInt(),
    0xFF818CF8.toInt(),
    0xFF34D399.toInt(),
    0xFFFBBF24.toInt(),
    0xFFE2A384.toInt(),
    0xFFFB7185.toInt(),
    0xFFF472B6.toInt(),
    0xFF22D3EE.toInt()
)

private val RAINBOW_SWEEP_COLORS = listOf(
    Color(0xFFFF3B30),
    Color(0xFFFF9500),
    Color(0xFFFFCC00),
    Color(0xFF34C759),
    Color(0xFF00C7BE),
    Color(0xFF007AFF),
    Color(0xFFAF52DE),
    Color(0xFFFF2D55),
    Color(0xFFFF3B30)
)

private val EXTRA_PALETTE_SWATCHES = listOf(
    0xFFEF4444.toInt(),
    0xFFF97316.toInt(),
    0xFFEAB308.toInt(),
    0xFF84CC16.toInt(),
    0xFF10B981.toInt(),
    0xFF06B6D4.toInt(),
    0xFF3B82F6.toInt(),
    0xFF6366F1.toInt(),
    0xFFA855F7.toInt(),
    0xFFEC4899.toInt()
)

private val RECURRENCE_OPTIONS: List<Pair<String?, String>> = listOf(
    null to "Aucune",
    "FREQ=DAILY" to "Jour",
    "FREQ=WEEKLY" to "Semaine",
    "FREQ=MONTHLY" to "Mois",
    "FREQ=YEARLY" to "Année"
)

private fun normalizeRrule(raw: String?): String? {
    if (raw.isNullOrBlank()) return null
    val upper = raw.uppercase()
    return when {
        upper.contains("FREQ=DAILY") -> "FREQ=DAILY"
        upper.contains("FREQ=WEEKLY") -> "FREQ=WEEKLY"
        upper.contains("FREQ=MONTHLY") -> "FREQ=MONTHLY"
        upper.contains("FREQ=YEARLY") -> "FREQ=YEARLY"
        else -> null
    }
}

private fun rruleLabel(raw: String?): String? = when (normalizeRrule(raw)) {
    "FREQ=DAILY" -> "Quotidien"
    "FREQ=WEEKLY" -> "Hebdo"
    "FREQ=MONTHLY" -> "Mensuel"
    "FREQ=YEARLY" -> "Annuel"
    else -> null
}

private fun defaultEndTimeAfter(start: LocalTime): LocalTime {
    return if (start.hour >= 23) LocalTime.of(23, 59) else start.plusHours(1)
}

class DayDetailActivity : ComponentActivity() {

    private var selectedDateState by mutableStateOf(LocalDate.now())
    private var openEditorState by mutableStateOf(false)
    private var navNonceState by mutableIntStateOf(0)
    private var refreshTickState by mutableIntStateOf(0)

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        applyIntent(intent)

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
                    initialOpenEditor = openEditorState,
                    navNonce = navNonceState,
                    refreshTick = refreshTickState,
                    onSelectDate = { selectedDateState = it },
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
        applyIntent(intent)
        refreshTickState++
    }

    private fun applyIntent(intent: Intent?) {
        selectedDateState = parseDateExtra(intent)
        openEditorState = intent?.getBooleanExtra(EXTRA_OPEN_EDITOR, false) == true
        navNonceState++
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
        const val EXTRA_OPEN_EDITOR = "extra_open_editor"

        fun createIntent(
            context: Context,
            date: LocalDate,
            openEditor: Boolean = false
        ): Intent {
            return Intent(context, DayDetailActivity::class.java).apply {
                putExtra(EXTRA_DATE_ISO, date.toString())
                putExtra(EXTRA_OPEN_EDITOR, openEditor)
                flags = Intent.FLAG_ACTIVITY_NEW_TASK or
                    Intent.FLAG_ACTIVITY_SINGLE_TOP or
                    Intent.FLAG_ACTIVITY_CLEAR_TOP
            }
        }
    }
}

@OptIn(ExperimentalLayoutApi::class)
@Composable
private fun DayDetailPopupScreen(
    date: LocalDate,
    initialOpenEditor: Boolean,
    navNonce: Int,
    refreshTick: Int,
    onSelectDate: (LocalDate) -> Unit,
    onDismiss: () -> Unit,
    onOpenSettings: () -> Unit
) {
    val context = LocalContext.current
    var localTick by remember { mutableIntStateOf(0) }
    val combinedTick = refreshTick + localTick

    var hasReadPermission by remember(combinedTick) {
        mutableStateOf(CalendarRepository.hasCalendarPermission(context))
    }
    var hasWritePermission by remember(combinedTick) {
        mutableStateOf(CalendarRepository.hasWriteCalendarPermission(context))
    }

    val config = remember(combinedTick) { ConfigStore.loadConfig(context) }
    val timeFormat = config.sources.fields.timeFormat
    val is24h = timeFormat != "12h"

    var events by remember { mutableStateOf<List<DeviceEvent>>(emptyList()) }
    var writableCalendars by remember { mutableStateOf<List<DeviceCalendar>>(emptyList()) }

    LaunchedEffect(date, hasReadPermission, combinedTick) {
        if (!hasReadPermission) {
            events = emptyList()
            writableCalendars = emptyList()
            return@LaunchedEffect
        }
        val loadedEvents = withContext(Dispatchers.IO) {
            CalendarRepository.queryEvents(
                context = context,
                startDate = date,
                endDate = date,
                sources = config.sources,
                includeCreatorNames = true
            )
        }
        val loadedCalendars = withContext(Dispatchers.IO) {
            CalendarRepository.queryWritableCalendars(context)
        }
        events = loadedEvents
        writableCalendars = loadedCalendars
    }

    // Editor state
    var isEditing by remember { mutableStateOf(initialOpenEditor) }
    var editingEventId by remember { mutableStateOf<Long?>(null) }
    var formTitle by remember { mutableStateOf("") }
    var formDate by remember { mutableStateOf(date) }
    var formAllDay by remember { mutableStateOf(false) }
    var formStartTime by remember { mutableStateOf(LocalTime.of(9, 0)) }
    var formEndTime by remember { mutableStateOf(LocalTime.of(10, 0)) }
    var formLocation by remember { mutableStateOf("") }
    var formDescription by remember { mutableStateOf("") }
    var formColor by remember { mutableIntStateOf(EVENT_COLOR_SWATCHES.first()) }
    var showColorPicker by remember { mutableStateOf(false) }
    var formRrule by remember { mutableStateOf<String?>(null) }
    var originalRrule by remember { mutableStateOf<String?>(null) }
    var rruleModified by remember { mutableStateOf(false) }
    var formCalendarId by remember { mutableStateOf<Long?>(null) }
    var errorMessage by remember { mutableStateOf<String?>(null) }
    var statusMessage by remember { mutableStateOf<String?>(null) }

    fun pickDefaultCalendarId(): Long? {
        val enabled = config.sources.enabledCalendarIds.toSet()
        val match = writableCalendars.firstOrNull { it.id in enabled }
        return (match ?: writableCalendars.firstOrNull())?.id?.toLongOrNull()
    }

    fun openCreateEditor(targetDate: LocalDate) {
        editingEventId = null
        formTitle = ""
        formDate = targetDate
        formAllDay = false
        formStartTime = LocalTime.of(9, 0)
        formEndTime = LocalTime.of(10, 0)
        formLocation = ""
        formDescription = ""
        formColor = EVENT_COLOR_SWATCHES.first()
        formRrule = null
        originalRrule = null
        rruleModified = false
        formCalendarId = pickDefaultCalendarId()
        errorMessage = null
        statusMessage = null
        isEditing = true
    }

    fun openEditEditor(ev: DeviceEvent) {
        editingEventId = ev.id
        formTitle = ev.title
        formDate = ev.date
        formAllDay = ev.allDay
        val start = ev.startTime ?: LocalTime.of(9, 0)
        formStartTime = start
        formEndTime = ev.endTime?.takeIf { it.isAfter(start) } ?: defaultEndTimeAfter(start)
        formLocation = ev.location.orEmpty()
        formDescription = ev.description.orEmpty()
        formColor = if (ev.color != 0) ev.color else EVENT_COLOR_SWATCHES.first()
        formRrule = normalizeRrule(ev.rrule)
        originalRrule = ev.rrule
        rruleModified = false
        val validIds = writableCalendars.mapNotNull { it.id.toLongOrNull() }.toSet()
        formCalendarId = if (ev.calendarId in validIds) ev.calendarId else pickDefaultCalendarId()
        errorMessage = null
        statusMessage = null
        isEditing = true
    }

    // Re-sync default calendar when calendars finish loading after permission grant
    LaunchedEffect(writableCalendars, isEditing) {
        if (isEditing && formCalendarId == null && writableCalendars.isNotEmpty()) {
            formCalendarId = pickDefaultCalendarId()
        }
    }

    // Single source of truth whenever the activity is launched or receives a new intent
    LaunchedEffect(navNonce) {
        if (initialOpenEditor) {
            openCreateEditor(date)
        } else {
            isEditing = false
            editingEventId = null
            errorMessage = null
            statusMessage = null
            formDate = date
        }
    }

    val permLauncher = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.RequestMultiplePermissions()
    ) { result ->
        val readOk = result[Manifest.permission.READ_CALENDAR] == true ||
            CalendarRepository.hasCalendarPermission(context)
        val writeOk = result[Manifest.permission.WRITE_CALENDAR] == true ||
            CalendarRepository.hasWriteCalendarPermission(context)
        hasReadPermission = readOk
        hasWritePermission = writeOk
        localTick++
        if (readOk) {
            CalendarWidgetProvider.updateAllWidgets(context)
        }
        if (isEditing && writeOk) {
            errorMessage = null
        } else if (isEditing && !writeOk) {
            errorMessage = "Autorisez la modification de l’agenda pour enregistrer."
        }
    }

    fun requestCalendarPermissions() {
        permLauncher.launch(
            arrayOf(
                Manifest.permission.READ_CALENDAR,
                Manifest.permission.WRITE_CALENDAR
            )
        )
    }

    fun handleSave() {
        val cleanTitle = formTitle.trim()
        if (cleanTitle.isEmpty()) {
            errorMessage = "Veuillez saisir un titre pour l’événement."
            return
        }
        if (!hasReadPermission || !hasWritePermission) {
            errorMessage = "Autorisation d’écriture dans l’agenda requise."
            requestCalendarPermissions()
            return
        }
        val calId = formCalendarId ?: pickDefaultCalendarId()
        if (calId == null) {
            errorMessage = "Aucun calendrier modifiable trouvé (vérifiez votre compte Google)."
            return
        }
        val rruleToSave = if (editingEventId != null && !rruleModified && formRrule == normalizeRrule(originalRrule)) {
            originalRrule
        } else {
            formRrule
        }

        val success = if (editingEventId == null) {
            CalendarRepository.insertEvent(
                context = context,
                calendarId = calId,
                title = cleanTitle,
                date = formDate,
                allDay = formAllDay,
                startTime = formStartTime,
                endTime = formEndTime,
                location = formLocation.ifBlank { null },
                description = formDescription.ifBlank { null },
                color = formColor,
                rrule = rruleToSave,
                reminderMinutes = if (config.sources.notificationsEnabled) {
                    config.sources.notificationMinutesBefore
                } else {
                    emptyList()
                }
            ) != null
        } else {
            CalendarRepository.updateEvent(
                context = context,
                eventId = editingEventId!!,
                calendarId = calId,
                title = cleanTitle,
                date = formDate,
                allDay = formAllDay,
                startTime = formStartTime,
                endTime = formEndTime,
                location = formLocation.ifBlank { null },
                description = formDescription.ifBlank { null },
                color = formColor,
                rrule = rruleToSave
            )
        }

        if (success) {
            SyncChangeNotifier.refreshBaselineSilently(context, config)
            CalendarWidgetProvider.updateAllWidgets(context)
            localTick++
            errorMessage = null
            statusMessage = if (editingEventId == null) {
                "Événement enregistré et synchronisé."
            } else {
                "Modifications enregistrées."
            }
            if (formDate != date) {
                onSelectDate(formDate)
            }
            isEditing = false
            editingEventId = null
        } else {
            errorMessage = "Impossible d’enregistrer l’événement dans l’agenda."
        }
    }

    fun handleDelete() {
        val id = editingEventId ?: return
        if (!hasWritePermission) {
            errorMessage = "Autorisation d’écriture requise pour supprimer."
            requestCalendarPermissions()
            return
        }
        val deleted = CalendarRepository.deleteEvent(context, id)
        if (deleted) {
            SyncChangeNotifier.refreshBaselineSilently(context, config)
            CalendarWidgetProvider.updateAllWidgets(context)
            localTick++
            errorMessage = null
            statusMessage = "Événement supprimé."
            isEditing = false
            editingEventId = null
        } else {
            errorMessage = "Impossible de supprimer cet événement."
        }
    }

    val holidayName = remember(date, config.calendar.specialDays.showFrenchHolidays) {
        if (config.calendar.specialDays.showFrenchHolidays) {
            FrenchCalendarUtils.frenchHolidays(date.year)[date]
        } else {
            null
        }
    }

    val activeDate = if (isEditing) formDate else date
    val dayName = FrenchCalendarUtils.WEEKDAYS_FULL[(activeDate.dayOfWeek.value - 1).coerceIn(0, 6)]
    val monthName = FrenchCalendarUtils.MONTH_NAMES_FR[(activeDate.monthValue - 1).coerceIn(0, 11)].lowercase()
    val weekNum = FrenchCalendarUtils.isoWeekNumber(activeDate)
    val isLightTheme = config.glass.style == "light"

    val cardBrush = if (isLightTheme) {
        Brush.linearGradient(listOf(Color(0xF5FFFFFF), Color(0xEAEBF1F8)))
    } else {
        Brush.linearGradient(listOf(Color(0xF2151E2E), Color(0xED0D1420)))
    }
    val titleColor = if (isLightTheme) Color(0xFF0F172A) else Color(0xFFF8FAFC)
    val subColor = if (isLightTheme) Color(0xFF475569) else Color(0xFFCBD5E1)
    val dividerColor = if (isLightTheme) Color(0x1A0F172A) else Color(0x22FFFFFF)
    val chipBg = if (isLightTheme) Color(0x140F172A) else Color(0x1FFFFFFF)
    val accentBlue = Color(0xFF7DA2D9)

    val textFieldColors = OutlinedTextFieldDefaults.colors(
        focusedTextColor = titleColor,
        unfocusedTextColor = titleColor,
        focusedBorderColor = accentBlue,
        unfocusedBorderColor = dividerColor,
        focusedLabelColor = accentBlue,
        unfocusedLabelColor = subColor,
        cursorColor = accentBlue,
        focusedContainerColor = chipBg.copy(alpha = if (isLightTheme) 0.06f else 0.1f),
        unfocusedContainerColor = chipBg.copy(alpha = if (isLightTheme) 0.04f else 0.07f)
    )

    Box(
        modifier = Modifier
            .fillMaxSize()
            .imePadding()
            .clickable(
                interactionSource = remember { MutableInteractionSource() },
                indication = null,
                onClick = onDismiss
            )
            .padding(horizontal = 20.dp, vertical = 28.dp),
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
            border = BorderStroke(1.dp, if (isLightTheme) Color(0x40FFFFFF) else Color(0x32FFFFFF)),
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
                            text = if (isEditing) {
                                if (editingEventId == null) "Nouvel événement" else "Modifier l’événement"
                            } else {
                                "$dayName ${activeDate.dayOfMonth} $monthName ${activeDate.year}"
                            },
                            color = titleColor,
                            fontSize = 17.sp,
                            fontWeight = FontWeight.SemiBold,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis
                        )
                        Spacer(modifier = Modifier.height(2.dp))
                        val subtitle = if (isEditing) {
                            "$dayName ${activeDate.dayOfMonth} $monthName ${activeDate.year}"
                        } else {
                            val eventCountLabel = when (events.size) {
                                0 -> "Aucun événement"
                                1 -> "1 événement"
                                else -> "${events.size} événements"
                            }
                            "Semaine $weekNum · $eventCountLabel"
                        }
                        Text(
                            text = subtitle,
                            color = subColor,
                            fontSize = 12.sp
                        )
                    }

                    Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                        if (!isEditing) {
                            Box(
                                modifier = Modifier
                                    .size(30.dp)
                                    .clip(CircleShape)
                                    .background(accentBlue)
                                    .clickable { openCreateEditor(date) },
                                contentAlignment = Alignment.Center
                            ) {
                                Text(
                                    text = "+",
                                    color = Color(0xFF0B0E14),
                                    fontSize = 18.sp,
                                    fontWeight = FontWeight.Bold
                                )
                            }
                        } else {
                            Box(
                                modifier = Modifier
                                    .size(30.dp)
                                    .clip(CircleShape)
                                    .background(chipBg)
                                    .clickable {
                                        isEditing = false
                                        editingEventId = null
                                        errorMessage = null
                                    },
                                contentAlignment = Alignment.Center
                            ) {
                                Text(
                                    text = "‹",
                                    color = titleColor,
                                    fontSize = 18.sp,
                                    fontWeight = FontWeight.SemiBold
                                )
                            }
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

                if (isEditing) {
                    // IN-APP EVENT EDITOR (writes directly to CalendarContract -> syncs with Google Calendar)
                    Column(
                        modifier = Modifier
                            .fillMaxWidth()
                            .heightIn(max = 460.dp)
                            .verticalScroll(rememberScrollState())
                            .padding(14.dp),
                        verticalArrangement = Arrangement.spacedBy(10.dp)
                    ) {
                        if (!hasReadPermission || !hasWritePermission) {
                            Row(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .clip(RoundedCornerShape(14.dp))
                                    .background(Color(0x28FBBF24))
                                    .padding(horizontal = 12.dp, vertical = 10.dp),
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.spacedBy(10.dp)
                            ) {
                                Text(
                                    text = "Autorisez la lecture et l’écriture de l’agenda pour synchroniser avec Google.",
                                    color = titleColor,
                                    fontSize = 11.sp,
                                    modifier = Modifier.weight(1f)
                                )
                                Button(
                                    onClick = { requestCalendarPermissions() },
                                    contentPadding = PaddingValues(horizontal = 10.dp, vertical = 4.dp),
                                    shape = RoundedCornerShape(10.dp),
                                    colors = ButtonDefaults.buttonColors(
                                        containerColor = Color(0xFFFBBF24),
                                        contentColor = Color(0xFF0B0E14)
                                    )
                                ) {
                                    Text("Autoriser", fontSize = 11.sp, fontWeight = FontWeight.SemiBold)
                                }
                            }
                        }

                        if (errorMessage != null) {
                            Text(
                                text = errorMessage!!,
                                color = Color(0xFFFB7185),
                                fontSize = 12.sp,
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .clip(RoundedCornerShape(12.dp))
                                    .background(Color(0x22FB7185))
                                    .padding(horizontal = 10.dp, vertical = 8.dp)
                            )
                        }

                        // Title
                        OutlinedTextField(
                            value = formTitle,
                            onValueChange = {
                                formTitle = it
                                if (errorMessage != null) errorMessage = null
                            },
                            label = { Text("Titre", fontSize = 12.sp) },
                            placeholder = { Text("Ex : Rendez-vous dentiste", fontSize = 13.sp, color = subColor.copy(alpha = 0.6f)) },
                            singleLine = true,
                            keyboardOptions = KeyboardOptions(capitalization = KeyboardCapitalization.Sentences),
                            modifier = Modifier.fillMaxWidth(),
                            shape = RoundedCornerShape(14.dp),
                            colors = textFieldColors
                        )

                        // Date stepper
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .clip(RoundedCornerShape(14.dp))
                                .background(chipBg)
                                .padding(horizontal = 10.dp, vertical = 6.dp),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.SpaceBetween
                        ) {
                            Box(
                                modifier = Modifier
                                    .size(30.dp)
                                    .clip(CircleShape)
                                    .background(if (isLightTheme) Color(0x180F172A) else Color(0x22FFFFFF))
                                    .clickable { formDate = formDate.minusDays(1) },
                                contentAlignment = Alignment.Center
                            ) {
                                Text("‹", color = titleColor, fontSize = 18.sp, fontWeight = FontWeight.Bold)
                            }
                            Text(
                                text = "$dayName ${formDate.dayOfMonth} $monthName ${formDate.year}",
                                color = titleColor,
                                fontSize = 13.sp,
                                fontWeight = FontWeight.Medium
                            )
                            Box(
                                modifier = Modifier
                                    .size(30.dp)
                                    .clip(CircleShape)
                                    .background(if (isLightTheme) Color(0x180F172A) else Color(0x22FFFFFF))
                                    .clickable { formDate = formDate.plusDays(1) },
                                contentAlignment = Alignment.Center
                            ) {
                                Text("›", color = titleColor, fontSize = 18.sp, fontWeight = FontWeight.Bold)
                            }
                        }

                        // All-day toggle
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .padding(horizontal = 4.dp),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.SpaceBetween
                        ) {
                            Text(
                                text = "Toute la journée",
                                color = titleColor,
                                fontSize = 13.sp,
                                fontWeight = FontWeight.Medium
                            )
                            Switch(
                                checked = formAllDay,
                                onCheckedChange = { formAllDay = it },
                                colors = SwitchDefaults.colors(
                                    checkedThumbColor = Color(0xFF0B0E14),
                                    checkedTrackColor = accentBlue
                                )
                            )
                        }

                        // Start & End Time pickers
                        if (!formAllDay) {
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.spacedBy(10.dp)
                            ) {
                                Column(
                                    modifier = Modifier
                                        .weight(1f)
                                        .clip(RoundedCornerShape(14.dp))
                                        .background(chipBg)
                                        .clickable {
                                            TimePickerDialog(
                                                context,
                                                { _, hour, minute ->
                                                    val picked = LocalTime.of(hour, minute)
                                                    formStartTime = picked
                                                    if (!formEndTime.isAfter(picked)) {
                                                        formEndTime = defaultEndTimeAfter(picked)
                                                    }
                                                },
                                                formStartTime.hour,
                                                formStartTime.minute,
                                                is24h
                                            ).show()
                                        }
                                        .padding(horizontal = 12.dp, vertical = 10.dp)
                                ) {
                                    Text("Début", color = subColor, fontSize = 10.sp)
                                    Text(
                                        text = CalendarRepository.formatTime(formStartTime, timeFormat),
                                        color = titleColor,
                                        fontSize = 15.sp,
                                        fontWeight = FontWeight.SemiBold
                                    )
                                }

                                Column(
                                    modifier = Modifier
                                        .weight(1f)
                                        .clip(RoundedCornerShape(14.dp))
                                        .background(chipBg)
                                        .clickable {
                                            TimePickerDialog(
                                                context,
                                                { _, hour, minute ->
                                                    val picked = LocalTime.of(hour, minute)
                                                    formEndTime = if (picked.isAfter(formStartTime)) {
                                                        picked
                                                    } else {
                                                        defaultEndTimeAfter(formStartTime)
                                                    }
                                                },
                                                formEndTime.hour,
                                                formEndTime.minute,
                                                is24h
                                            ).show()
                                        }
                                        .padding(horizontal = 12.dp, vertical = 10.dp)
                                ) {
                                    Text("Fin", color = subColor, fontSize = 10.sp)
                                    Text(
                                        text = CalendarRepository.formatTime(formEndTime, timeFormat),
                                        color = titleColor,
                                        fontSize = 15.sp,
                                        fontWeight = FontWeight.SemiBold
                                    )
                                }
                            }
                        }

                        // Location
                        OutlinedTextField(
                            value = formLocation,
                            onValueChange = { formLocation = it },
                            label = { Text("Lieu (optionnel)", fontSize = 12.sp) },
                            singleLine = true,
                            keyboardOptions = KeyboardOptions(capitalization = KeyboardCapitalization.Sentences),
                            modifier = Modifier.fillMaxWidth(),
                            shape = RoundedCornerShape(14.dp),
                            colors = textFieldColors
                        )

                        // Description
                        OutlinedTextField(
                            value = formDescription,
                            onValueChange = { formDescription = it },
                            label = { Text("Description (optionnel)", fontSize = 12.sp) },
                            minLines = 2,
                            maxLines = 4,
                            keyboardOptions = KeyboardOptions(capitalization = KeyboardCapitalization.Sentences),
                            modifier = Modifier.fillMaxWidth(),
                            shape = RoundedCornerShape(14.dp),
                            colors = textFieldColors
                        )

                        // Color swatches
                        Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                            Text(
                                text = "Couleur de l’événement",
                                color = subColor,
                                fontSize = 11.sp,
                                fontWeight = FontWeight.Medium
                            )
                            val isCustomColor = formColor !in EVENT_COLOR_SWATCHES
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.SpaceBetween,
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                EVENT_COLOR_SWATCHES.forEach { swatchInt ->
                                    val selected = formColor == swatchInt
                                    Box(
                                        modifier = Modifier
                                            .size(26.dp)
                                            .clip(CircleShape)
                                            .background(Color(swatchInt))
                                            .then(
                                                if (selected) {
                                                    Modifier.border(2.5.dp, titleColor, CircleShape)
                                                } else {
                                                    Modifier
                                                }
                                            )
                                            .clickable { formColor = swatchInt }
                                    )
                                }
                                // Last bubble: rainbow circle to open the full color palette
                                Box(
                                    modifier = Modifier
                                        .size(26.dp)
                                        .clip(CircleShape)
                                        .background(Brush.sweepGradient(RAINBOW_SWEEP_COLORS))
                                        .border(
                                            width = if (isCustomColor) 2.5.dp else 1.dp,
                                            color = if (isCustomColor) titleColor else Color.White.copy(alpha = 0.55f),
                                            shape = CircleShape
                                        )
                                        .clickable { showColorPicker = true },
                                    contentAlignment = Alignment.Center
                                ) {
                                    Box(
                                        modifier = Modifier
                                            .size(10.dp)
                                            .clip(CircleShape)
                                            .background(if (isCustomColor) Color(formColor) else Color.White)
                                            .border(1.dp, Color.White.copy(alpha = 0.9f), CircleShape)
                                    )
                                }
                            }
                        }

                        // Recurrence chips
                        Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                            Text(
                                text = "Récurrence",
                                color = subColor,
                                fontSize = 11.sp,
                                fontWeight = FontWeight.Medium
                            )
                            FlowRow(
                                horizontalArrangement = Arrangement.spacedBy(6.dp),
                                verticalArrangement = Arrangement.spacedBy(6.dp)
                            ) {
                                RECURRENCE_OPTIONS.forEach { (value, label) ->
                                    val selected = formRrule == value
                                    Box(
                                        modifier = Modifier
                                            .clip(RoundedCornerShape(12.dp))
                                            .background(if (selected) accentBlue else chipBg)
                                            .clickable {
                                                formRrule = value
                                                rruleModified = true
                                            }
                                            .padding(horizontal = 10.dp, vertical = 6.dp)
                                    ) {
                                        Text(
                                            text = label,
                                            color = if (selected) Color(0xFF0B0E14) else titleColor,
                                            fontSize = 11.sp,
                                            fontWeight = if (selected) FontWeight.SemiBold else FontWeight.Normal
                                        )
                                    }
                                }
                            }
                        }

                        // Synced calendar selector
                        Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                            Text(
                                text = "Calendrier (synchronisé Google / Android)",
                                color = subColor,
                                fontSize = 11.sp,
                                fontWeight = FontWeight.Medium
                            )
                            if (writableCalendars.isEmpty()) {
                                Text(
                                    text = if (hasReadPermission) {
                                        "Aucun calendrier modifiable détecté sur ce téléphone."
                                    } else {
                                        "Autorisez l’accès aux calendriers pour choisir votre agenda Google."
                                    },
                                    color = subColor.copy(alpha = 0.85f),
                                    fontSize = 11.sp
                                )
                            } else {
                                FlowRow(
                                    horizontalArrangement = Arrangement.spacedBy(6.dp),
                                    verticalArrangement = Arrangement.spacedBy(6.dp)
                                ) {
                                    writableCalendars.forEach { cal ->
                                        val calIdLong = cal.id.toLongOrNull()
                                        val selected = formCalendarId == calIdLong
                                        val dotColor = if (cal.color != 0) Color(cal.color) else accentBlue
                                        Row(
                                            modifier = Modifier
                                                .clip(RoundedCornerShape(12.dp))
                                                .background(if (selected) accentBlue.copy(alpha = 0.28f) else chipBg)
                                                .then(
                                                    if (selected) {
                                                        Modifier.border(1.dp, accentBlue, RoundedCornerShape(12.dp))
                                                    } else {
                                                        Modifier
                                                    }
                                                )
                                                .clickable { formCalendarId = calIdLong }
                                                .padding(horizontal = 10.dp, vertical = 6.dp),
                                            verticalAlignment = Alignment.CenterVertically,
                                            horizontalArrangement = Arrangement.spacedBy(6.dp)
                                        ) {
                                            Box(
                                                modifier = Modifier
                                                    .size(8.dp)
                                                    .clip(CircleShape)
                                                    .background(dotColor)
                                            )
                                            Text(
                                                text = cal.name,
                                                color = titleColor,
                                                fontSize = 11.sp,
                                                maxLines = 1,
                                                overflow = TextOverflow.Ellipsis,
                                                fontWeight = if (selected) FontWeight.SemiBold else FontWeight.Normal
                                            )
                                        }
                                    }
                                }
                            }
                        }
                    }

                    HorizontalDivider(color = dividerColor, thickness = 1.dp)

                    // Editor footer actions
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(horizontal = 14.dp, vertical = 12.dp),
                        horizontalArrangement = Arrangement.spacedBy(8.dp),
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        if (editingEventId != null) {
                            OutlinedButton(
                                onClick = { handleDelete() },
                                shape = RoundedCornerShape(14.dp),
                                contentPadding = PaddingValues(horizontal = 12.dp, vertical = 8.dp),
                                border = BorderStroke(1.dp, Color(0x66FB7185))
                            ) {
                                Text("Supprimer", color = Color(0xFFFB7185), fontSize = 12.sp)
                            }
                        } else {
                            OutlinedButton(
                                onClick = {
                                    isEditing = false
                                    errorMessage = null
                                },
                                shape = RoundedCornerShape(14.dp),
                                contentPadding = PaddingValues(horizontal = 12.dp, vertical = 8.dp),
                                border = BorderStroke(1.dp, dividerColor)
                            ) {
                                Text("Annuler", color = subColor, fontSize = 12.sp)
                            }
                        }

                        Button(
                            onClick = { handleSave() },
                            modifier = Modifier.weight(1f),
                            shape = RoundedCornerShape(14.dp),
                            colors = ButtonDefaults.buttonColors(
                                containerColor = accentBlue,
                                contentColor = Color(0xFF0B0E14)
                            )
                        ) {
                            Text(
                                text = if (editingEventId == null) "Ajouter" else "Enregistrer",
                                fontSize = 12.sp,
                                fontWeight = FontWeight.SemiBold
                            )
                        }
                    }
                } else {
                    // DAY EVENTS LIST VIEW
                    Column(
                        modifier = Modifier
                            .fillMaxWidth()
                            .heightIn(max = 360.dp)
                            .verticalScroll(rememberScrollState())
                            .padding(14.dp),
                        verticalArrangement = Arrangement.spacedBy(10.dp)
                    ) {
                        if (statusMessage != null) {
                            Text(
                                text = statusMessage!!,
                                color = Color(0xFF34D399),
                                fontSize = 11.sp,
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .clip(RoundedCornerShape(12.dp))
                                    .background(Color(0x2034D399))
                                    .padding(horizontal = 10.dp, vertical = 7.dp)
                            )
                        }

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

                        if (!hasReadPermission) {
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
                                    text = "Autorisez l’accès aux calendriers pour afficher et créer vos événements directement dans Instants.",
                                    color = subColor,
                                    fontSize = 12.sp
                                )
                                Button(
                                    onClick = { requestCalendarPermissions() },
                                    shape = RoundedCornerShape(12.dp),
                                    colors = ButtonDefaults.buttonColors(
                                        containerColor = accentBlue,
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
                                val accent = Color(
                                    CalendarRepository.resolveEventColor(
                                        ev,
                                        config.calendar.indicators.randomColors
                                    )
                                )
                                val timeLabel = if (ev.allDay) {
                                    "Journée entière"
                                } else if (ev.endTime != null) {
                                    "${CalendarRepository.formatTime(ev.startTime, timeFormat)} – ${CalendarRepository.formatTime(ev.endTime, timeFormat)}"
                                } else {
                                    CalendarRepository.formatTime(ev.startTime, timeFormat)
                                }
                                val recBadge = rruleLabel(ev.rrule)

                                Row(
                                    modifier = Modifier
                                        .fillMaxWidth()
                                        .clip(RoundedCornerShape(18.dp))
                                        .background(accent.copy(alpha = if (isLightTheme) 0.14f else 0.19f))
                                        .clickable { openEditEditor(ev) }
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
                                        Row(
                                            verticalAlignment = Alignment.CenterVertically,
                                            horizontalArrangement = Arrangement.spacedBy(6.dp)
                                        ) {
                                            Text(
                                                text = timeLabel,
                                                color = subColor,
                                                fontSize = 11.sp,
                                                fontWeight = FontWeight.Medium
                                            )
                                            if (recBadge != null) {
                                                Text(
                                                    text = "↻ $recBadge",
                                                    color = accent,
                                                    fontSize = 10.sp,
                                                    fontWeight = FontWeight.SemiBold
                                                )
                                            }
                                        }
                                        Text(
                                            text = ev.title,
                                            color = titleColor,
                                            fontSize = 14.sp,
                                            fontWeight = FontWeight.SemiBold
                                        )
                                        val cleanLoc = CalendarRepository.stripEmails(ev.location)
                                        if (!cleanLoc.isNullOrBlank()) {
                                            Text(
                                                text = cleanLoc,
                                                color = subColor,
                                                fontSize = 11.sp,
                                                maxLines = 1,
                                                overflow = TextOverflow.Ellipsis
                                            )
                                        }
                                        val cleanDesc = CalendarRepository.stripEmails(ev.description)
                                        if (!cleanDesc.isNullOrBlank()) {
                                            Text(
                                                text = cleanDesc,
                                                color = subColor.copy(alpha = 0.9f),
                                                fontSize = 11.sp,
                                                maxLines = 3,
                                                overflow = TextOverflow.Ellipsis
                                            )
                                        }
                                        if (!ev.creatorFirstName.isNullOrBlank()) {
                                            Text(
                                                text = "Par ${ev.creatorFirstName}",
                                                color = subColor.copy(alpha = 0.85f),
                                                fontSize = 10.sp,
                                                fontWeight = FontWeight.Medium,
                                                maxLines = 1,
                                                overflow = TextOverflow.Ellipsis
                                            )
                                        }
                                    }
                                    Text(
                                        text = "✎",
                                        color = subColor.copy(alpha = 0.7f),
                                        fontSize = 13.sp,
                                        modifier = Modifier.padding(top = 2.dp)
                                    )
                                }
                            }
                        }
                    }

                    HorizontalDivider(color = dividerColor, thickness = 1.dp)

                    // Day list footer actions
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
                            onClick = { openCreateEditor(date) },
                            modifier = Modifier.weight(1f),
                            shape = RoundedCornerShape(14.dp),
                            colors = ButtonDefaults.buttonColors(
                                containerColor = accentBlue,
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

    if (showColorPicker) {
        ColorPaletteDialog(
            initialColor = formColor,
            isLightTheme = isLightTheme,
            titleColor = titleColor,
            subColor = subColor,
            dividerColor = dividerColor,
            accentBlue = accentBlue,
            cardBrush = cardBrush,
            onDismiss = { showColorPicker = false },
            onSelectColor = { picked ->
                formColor = picked
                showColorPicker = false
            }
        )
    }
}

@Composable
private fun ColorPaletteDialog(
    initialColor: Int,
    isLightTheme: Boolean,
    titleColor: Color,
    subColor: Color,
    dividerColor: Color,
    accentBlue: Color,
    cardBrush: Brush,
    onDismiss: () -> Unit,
    onSelectColor: (Int) -> Unit
) {
    val initialHsv = remember(initialColor) {
        FloatArray(3).also { android.graphics.Color.colorToHSV(initialColor, it) }
    }
    var hue by remember(initialColor) { mutableFloatStateOf(initialHsv[0]) }
    var sat by remember(initialColor) { mutableFloatStateOf(initialHsv[1]) }
    var value by remember(initialColor) { mutableFloatStateOf(initialHsv[2].coerceAtLeast(0.15f)) }

    val previewInt = android.graphics.Color.HSVToColor(floatArrayOf(hue, sat, value))
    val previewColor = Color(previewInt)
    val hexLabel = String.format(java.util.Locale.US, "#%06X", 0xFFFFFF and previewInt)
    val pureHueColor = Color(android.graphics.Color.HSVToColor(floatArrayOf(hue, 1f, 1f)))

    Dialog(onDismissRequest = onDismiss) {
        Card(
            modifier = Modifier.fillMaxWidth(),
            shape = RoundedCornerShape(24.dp),
            colors = CardDefaults.cardColors(containerColor = Color.Transparent),
            border = BorderStroke(1.dp, dividerColor)
        ) {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .background(cardBrush)
                    .padding(18.dp),
                verticalArrangement = Arrangement.spacedBy(12.dp)
            ) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(12.dp)
                ) {
                    Box(
                        modifier = Modifier
                            .size(36.dp)
                            .clip(CircleShape)
                            .background(previewColor)
                            .border(2.dp, titleColor.copy(alpha = 0.3f), CircleShape)
                    )
                    Column(modifier = Modifier.weight(1f)) {
                        Text(
                            text = "Palette de couleurs",
                            color = titleColor,
                            fontSize = 15.sp,
                            fontWeight = FontWeight.SemiBold
                        )
                        Text(
                            text = hexLabel,
                            color = subColor,
                            fontSize = 11.sp
                        )
                    }
                }

                // Hue slider
                Column(verticalArrangement = Arrangement.spacedBy(0.dp)) {
                    Text("Teinte", color = subColor, fontSize = 11.sp, fontWeight = FontWeight.Medium)
                    Box(
                        modifier = Modifier.fillMaxWidth(),
                        contentAlignment = Alignment.Center
                    ) {
                        Box(
                            modifier = Modifier
                                .fillMaxWidth()
                                .height(12.dp)
                                .clip(RoundedCornerShape(6.dp))
                                .background(Brush.horizontalGradient(RAINBOW_SWEEP_COLORS))
                        )
                        Slider(
                            value = hue,
                            onValueChange = { hue = it },
                            valueRange = 0f..360f,
                            colors = SliderDefaults.colors(
                                thumbColor = pureHueColor,
                                activeTrackColor = Color.Transparent,
                                inactiveTrackColor = Color.Transparent
                            )
                        )
                    }
                }

                // Saturation slider
                Column(verticalArrangement = Arrangement.spacedBy(0.dp)) {
                    Text("Saturation", color = subColor, fontSize = 11.sp, fontWeight = FontWeight.Medium)
                    Box(
                        modifier = Modifier.fillMaxWidth(),
                        contentAlignment = Alignment.Center
                    ) {
                        Box(
                            modifier = Modifier
                                .fillMaxWidth()
                                .height(10.dp)
                                .clip(RoundedCornerShape(5.dp))
                                .background(Brush.horizontalGradient(listOf(Color.White, pureHueColor)))
                        )
                        Slider(
                            value = sat,
                            onValueChange = { sat = it },
                            valueRange = 0f..1f,
                            colors = SliderDefaults.colors(
                                thumbColor = previewColor,
                                activeTrackColor = Color.Transparent,
                                inactiveTrackColor = Color.Transparent
                            )
                        )
                    }
                }

                // Brightness slider
                Column(verticalArrangement = Arrangement.spacedBy(0.dp)) {
                    Text("Luminosité", color = subColor, fontSize = 11.sp, fontWeight = FontWeight.Medium)
                    Box(
                        modifier = Modifier.fillMaxWidth(),
                        contentAlignment = Alignment.Center
                    ) {
                        Box(
                            modifier = Modifier
                                .fillMaxWidth()
                                .height(10.dp)
                                .clip(RoundedCornerShape(5.dp))
                                .background(
                                    Brush.horizontalGradient(
                                        listOf(
                                            Color.Black,
                                            Color(android.graphics.Color.HSVToColor(floatArrayOf(hue, sat, 1f)))
                                        )
                                    )
                                )
                        )
                        Slider(
                            value = value,
                            onValueChange = { value = it },
                            valueRange = 0.15f..1f,
                            colors = SliderDefaults.colors(
                                thumbColor = previewColor,
                                activeTrackColor = Color.Transparent,
                                inactiveTrackColor = Color.Transparent
                            )
                        )
                    }
                }

                // Quick extra palette row
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween
                ) {
                    EXTRA_PALETTE_SWATCHES.forEach { swatchInt ->
                        Box(
                            modifier = Modifier
                                .size(22.dp)
                                .clip(CircleShape)
                                .background(Color(swatchInt))
                                .border(
                                    width = if (previewInt == swatchInt) 2.dp else 0.5.dp,
                                    color = if (previewInt == swatchInt) titleColor else Color.White.copy(alpha = 0.25f),
                                    shape = CircleShape
                                )
                                .clickable {
                                    val arr = FloatArray(3)
                                    android.graphics.Color.colorToHSV(swatchInt, arr)
                                    hue = arr[0]
                                    sat = arr[1]
                                    value = arr[2]
                                }
                        )
                    }
                }

                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(10.dp)
                ) {
                    OutlinedButton(
                        onClick = onDismiss,
                        modifier = Modifier.weight(1f),
                        shape = RoundedCornerShape(14.dp),
                        border = BorderStroke(1.dp, dividerColor)
                    ) {
                        Text("Annuler", color = subColor, fontSize = 12.sp)
                    }
                    Button(
                        onClick = { onSelectColor(previewInt) },
                        modifier = Modifier.weight(1f),
                        shape = RoundedCornerShape(14.dp),
                        colors = ButtonDefaults.buttonColors(
                            containerColor = accentBlue,
                            contentColor = Color(0xFF0B0E14)
                        )
                    ) {
                        Text("Choisir", fontSize = 12.sp, fontWeight = FontWeight.SemiBold)
                    }
                }
            }
        }
    }
}


