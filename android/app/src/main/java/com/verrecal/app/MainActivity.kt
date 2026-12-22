package com.verrecal.app

import android.Manifest
import android.content.Context
import android.content.pm.PackageManager
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.Canvas
import android.graphics.Matrix
import android.graphics.Paint
import android.net.Uri
import android.os.Build
import android.os.Bundle
import androidx.core.content.ContextCompat
import androidx.activity.ComponentActivity
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.compose.setContent
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.gestures.detectDragGestures
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.FilterChip
import androidx.compose.material3.FilterChipDefaults
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Slider
import androidx.compose.material3.SliderDefaults
import androidx.compose.material3.Surface
import androidx.compose.material3.Switch
import androidx.compose.material3.SwitchDefaults
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.darkColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.ImageBitmap
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.layout.onSizeChanged
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import androidx.compose.ui.unit.IntSize
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.window.Dialog
import androidx.compose.ui.window.DialogProperties
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material3.Checkbox
import androidx.compose.material3.CheckboxDefaults
import com.verrecal.app.data.CalendarRepository
import com.verrecal.app.data.ConfigStore
import com.verrecal.app.model.WidgetConfig
import com.verrecal.app.widget.CalendarWidgetProvider
import com.verrecal.app.widget.GlassWidgetRenderer
import com.verrecal.app.widget.NotificationScheduler
import java.io.File
import java.io.FileOutputStream
import kotlin.math.max

private val VerreCalDarkScheme = darkColorScheme(
    primary = Color(0xFF7DA2D9),
    onPrimary = Color(0xFF0B0E14),
    background = Color(0xFF0B0E14),
    onBackground = Color(0xFFF1F5F9),
    surface = Color(0xFF141A23),
    onSurface = Color(0xFFF1F5F9),
    surfaceVariant = Color(0xFF1B2330),
    onSurfaceVariant = Color(0xFF94A3B8),
    outline = Color(0x26FFFFFF)
)

private val SYNC_OPTIONS = listOf(
    0 to "Temps réel",
    15 to "15 min",
    30 to "30 min",
    60 to "1 heure",
    360 to "6 heures",
    -1 to "Manuelle"
)

private val NOTIFICATION_OFFSETS = listOf(
    0 to "À l’heure",
    5 to "5 min",
    15 to "15 min",
    30 to "30 min",
    60 to "1 heure",
    120 to "2 heures",
    1440 to "1 jour",
    2880 to "2 jours"
)

private val ALL_DAY_NOTIFY_HOURS = listOf(8, 9, 10, 18)

private val FONT_STYLE_OPTIONS = listOf(
    "default" to "Moderne",
    "sans" to "Épurée",
    "serif" to "Classique",
    "mono" to "Machine",
    "italic" to "Italique",
    "bold" to "Gras",
    "condensed" to "Condensée"
)

private data class QuickTheme(
    val id: String,
    val label: String,
    val swatchA: Color,
    val swatchB: Color,
    val accent: Color,
    val apply: (WidgetConfig) -> WidgetConfig
)

private val QUICK_THEMES = listOf(
    QuickTheme(
        id = "frosted",
        label = "Verre givré",
        swatchA = Color(0xFFFFFFFF),
        swatchB = Color(0xFFDCE8F8),
        accent = Color(0xFF1E3A5F),
        apply = { base ->
            base.copy(
                glass = base.glass.copy(
                    opacity = 58f,
                    blurPreset = "max",
                    blurRadius = 30f,
                    style = "light",
                    colorMode = "gradient",
                    tintColor = "#ffffff",
                    tintColorEnd = "#e6eef8",
                    tintIntensity = 45f,
                    borderEnabled = true,
                    borderColor = "#ffffff",
                    iridescent = false,
                    shadowEnabled = true,
                    shadowIntensity = 20f,
                    shadowColor = "#334155",
                    reflectionEnabled = true,
                    reflectionIntensity = 52f
                ),
                calendar = base.calendar.copy(
                    colors = base.calendar.colors.copy(
                        headerColor = "#0f172a",
                        subtitleColor = "#c7334155",
                        outOfMonthColor = "#61475569"
                    ),
                    weekdays = base.calendar.weekdays.copy(color = "#ad1e293b"),
                    dates = base.calendar.dates.copy(
                        textColor = "#0f172a",
                        weekendTextColor = "#475569",
                        weekendBgColor = "#0a0f172a",
                        eventDayBgColor = "#00000000"
                    ),
                    today = base.calendar.today.copy(
                        bgColor = "#1e3a5f",
                        textColor = "#ffffff",
                        glowIntensity = 25f
                    )
                ),
                sources = base.sources.copy(
                    fields = base.sources.fields.copy(
                        textColor = "#0f172a",
                        secondaryColor = "#b8334155"
                    )
                )
            )
        }
    ),
    QuickTheme(
        id = "obsidian",
        label = "Obsidienne",
        swatchA = Color(0xFF0B0F17),
        swatchB = Color(0xFF1A2232),
        accent = Color(0xFFE2A384),
        apply = { base ->
            base.copy(
                glass = base.glass.copy(
                    opacity = 72f,
                    blurPreset = "strong",
                    blurRadius = 24f,
                    style = "dark",
                    colorMode = "gradient",
                    tintColor = "#0b0f17",
                    tintColorEnd = "#1a2232",
                    tintIntensity = 72f,
                    borderEnabled = true,
                    borderColor = "#38ffffff",
                    iridescent = false,
                    shadowEnabled = true,
                    shadowIntensity = 52f,
                    shadowColor = "#020617",
                    reflectionEnabled = true,
                    reflectionIntensity = 24f
                ),
                calendar = base.calendar.copy(
                    colors = base.calendar.colors.copy(
                        headerColor = "#f8fafc",
                        subtitleColor = "#bfcbd5e1",
                        outOfMonthColor = "#5794a3b8"
                    ),
                    weekdays = base.calendar.weekdays.copy(color = "#a6cbd5e1"),
                    dates = base.calendar.dates.copy(
                        textColor = "#f8fafc",
                        weekendTextColor = "#94a3b8",
                        weekendBgColor = "#0affffff",
                        eventDayBgColor = "#00000000"
                    ),
                    today = base.calendar.today.copy(
                        bgColor = "#e2a384",
                        textColor = "#0f172a",
                        glowIntensity = 48f
                    )
                ),
                sources = base.sources.copy(
                    fields = base.sources.fields.copy(
                        textColor = "#f8fafc",
                        secondaryColor = "#adcbd5e1"
                    )
                )
            )
        }
    ),
    QuickTheme(
        id = "minimal",
        label = "Minimaliste",
        swatchA = Color(0xFF1E293B),
        swatchB = Color(0xFF334155),
        accent = Color(0xFFF8FAFC),
        apply = { base ->
            base.copy(
                glass = base.glass.copy(
                    opacity = 10f,
                    blurPreset = "light",
                    blurRadius = 6f,
                    style = "tinted",
                    colorMode = "solid",
                    tintColor = "#ffffff",
                    tintIntensity = 18f,
                    borderEnabled = true,
                    borderColor = "#6bffffff",
                    borderWidth = 1f,
                    iridescent = false,
                    shadowEnabled = false,
                    reflectionEnabled = true,
                    reflectionIntensity = 20f
                ),
                calendar = base.calendar.copy(
                    colors = base.calendar.colors.copy(
                        headerColor = "#ffffff",
                        subtitleColor = "#c7e2e8f0",
                        outOfMonthColor = "#57cbd5e1"
                    ),
                    weekdays = base.calendar.weekdays.copy(color = "#b8f1f5f9"),
                    dates = base.calendar.dates.copy(
                        shape = "circle",
                        textColor = "#f8fafc",
                        weekendTextColor = "#cbd5e1",
                        weekendBgColor = "#00000000",
                        eventDayBgColor = "#00000000"
                    ),
                    today = base.calendar.today.copy(
                        bgColor = "#ffffff",
                        textColor = "#0f172a",
                        glowEnabled = false
                    )
                )
            )
        }
    ),
    QuickTheme(
        id = "pastel",
        label = "Pastel",
        swatchA = Color(0xFFF5D0FE),
        swatchB = Color(0xFFBAE6FD),
        accent = Color(0xFFF472B6),
        apply = { base ->
            base.copy(
                glass = base.glass.copy(
                    opacity = 44f,
                    blurPreset = "strong",
                    blurRadius = 22f,
                    style = "tinted",
                    colorMode = "gradient",
                    tintColor = "#f5d0fe",
                    tintColorEnd = "#bae6fd",
                    gradientAngle = 135f,
                    tintIntensity = 52f,
                    borderEnabled = true,
                    borderColor = "#a8ffffff",
                    iridescent = true,
                    iridescentIntensity = 55f,
                    shadowEnabled = true,
                    shadowIntensity = 26f,
                    shadowColor = "#312e81",
                    reflectionEnabled = true,
                    reflectionIntensity = 48f
                ),
                calendar = base.calendar.copy(
                    colors = base.calendar.colors.copy(
                        headerColor = "#1e1b4b",
                        subtitleColor = "#b8312e81",
                        outOfMonthColor = "#5c4c1d95"
                    ),
                    weekdays = base.calendar.weekdays.copy(color = "#ad3730a3"),
                    dates = base.calendar.dates.copy(
                        textColor = "#1e1b4b",
                        weekendTextColor = "#5b21b6",
                        weekendBgColor = "#14ffffff",
                        eventDayBgColor = "#00000000"
                    ),
                    today = base.calendar.today.copy(
                        bgColor = "#f472b6",
                        textColor = "#ffffff",
                        glowEnabled = true,
                        glowIntensity = 42f
                    )
                ),
                sources = base.sources.copy(
                    fields = base.sources.fields.copy(
                        textColor = "#1e1b4b",
                        secondaryColor = "#b84338ca"
                    )
                )
            )
        }
    )
)

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContent {
            MaterialTheme(colorScheme = VerreCalDarkScheme) {
                Surface(
                    modifier = Modifier.fillMaxSize(),
                    color = MaterialTheme.colorScheme.background
                ) {
                    VerreCalEditorScreen()
                }
            }
        }
    }
}

private fun decodeSampledBitmap(context: Context, uri: Uri, maxDim: Int = 1440): Bitmap? {
    return runCatching {
        val bounds = BitmapFactory.Options().apply { inJustDecodeBounds = true }
        context.contentResolver.openInputStream(uri)?.use {
            BitmapFactory.decodeStream(it, null, bounds)
        }
        var sample = 1
        while (bounds.outWidth / sample > maxDim || bounds.outHeight / sample > maxDim) {
            sample *= 2
        }
        val opts = BitmapFactory.Options().apply { inSampleSize = sample }
        context.contentResolver.openInputStream(uri)?.use {
            BitmapFactory.decodeStream(it, null, opts)
        }
    }.getOrNull()
}

private fun saveCroppedBackground(
    context: Context,
    source: Bitmap,
    stageSize: IntSize,
    aspectRatio: Float,
    zoom: Float,
    rotationDeg: Float,
    offsetX: Float,
    offsetY: Float
): Pair<String, Float>? {
    if (stageSize.width <= 0 || stageSize.height <= 0) return null
    return runCatching {
        val outputW = 720
        val outputH = (outputW / aspectRatio.coerceIn(0.4f, 3.5f)).toInt().coerceAtLeast(180)
        val scaleToOut = outputW / stageSize.width.toFloat()

        val swapped = (rotationDeg.toInt() % 180) != 0
        val natW = if (swapped) source.height.toFloat() else source.width.toFloat()
        val natH = if (swapped) source.width.toFloat() else source.height.toFloat()
        val coverScale = max(stageSize.width / natW, stageSize.height / natH)
        val totalScale = coverScale * zoom * scaleToOut

        val result = Bitmap.createBitmap(outputW, outputH, Bitmap.Config.ARGB_8888)
        val canvas = Canvas(result)
        canvas.drawColor(android.graphics.Color.parseColor("#0B0E14"))

        val matrix = Matrix().apply {
            postTranslate(-source.width / 2f, -source.height / 2f)
            postRotate(rotationDeg)
            postScale(totalScale, totalScale)
            postTranslate(
                outputW / 2f + offsetX * scaleToOut,
                outputH / 2f + offsetY * scaleToOut
            )
        }
        canvas.drawBitmap(source, matrix, Paint(Paint.ANTI_ALIAS_FLAG or Paint.FILTER_BITMAP_FLAG))

        // Sample average perceived luminance for auto-contrast overlay
        val sampleSteps = 12
        val sx = max(1, outputW / sampleSteps)
        val sy = max(1, outputH / sampleSteps)
        var lumSum = 0f
        var count = 0
        var py = sy / 2
        while (py < outputH) {
            var px = sx / 2
            while (px < outputW) {
                val c = result.getPixel(px, py)
                lumSum += (0.299f * android.graphics.Color.red(c) +
                    0.587f * android.graphics.Color.green(c) +
                    0.114f * android.graphics.Color.blue(c)) / 255f
                count++
                px += sx
            }
            py += sy
        }
        val avgLuminance = if (count > 0) lumSum / count else 0.5f

        val outFile = File(context.filesDir, "widget_bg.jpg")
        FileOutputStream(outFile).use { stream ->
            result.compress(Bitmap.CompressFormat.JPEG, 86, stream)
        }
        result.recycle()
        outFile.absolutePath to avgLuminance
    }.getOrNull()
}

@OptIn(ExperimentalLayoutApi::class)
@Composable
private fun VerreCalEditorScreen() {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    var config by remember { mutableStateOf(ConfigStore.loadConfig(context)) }
    var hasPermission by remember { mutableStateOf(CalendarRepository.hasCalendarPermission(context)) }
    var activeTab by remember { mutableIntStateOf(0) }
    var jsonInput by remember { mutableStateOf("") }
    var feedback by remember { mutableStateOf<String?>(null) }
    var bgRevision by remember { mutableIntStateOf(0) }
    var cropSourceBitmap by remember { mutableStateOf<Bitmap?>(null) }
    var showCropDialog by remember { mutableStateOf(false) }

    val permLauncher = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.RequestPermission()
    ) { granted ->
        hasPermission = granted
        scope.launch(Dispatchers.IO) {
            CalendarWidgetProvider.updateAllWidgets(context)
            if (granted) {
                NotificationScheduler.scheduleUpcoming(context, config)
            }
        }
    }

    val notifPermLauncher = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.RequestPermission()
    ) { granted ->
        if (granted) {
            val updated = config.copy(
                sources = config.sources.copy(notificationsEnabled = true)
            )
            config = updated
            feedback = "Notifications activées."
            scope.launch(Dispatchers.IO) {
                NotificationScheduler.scheduleUpcoming(context, updated)
            }
        } else {
            val updated = config.copy(
                sources = config.sources.copy(notificationsEnabled = false)
            )
            config = updated
            feedback = "Autorisation de notification refusée."
        }
    }

    val imagePicker = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.GetContent()
    ) { uri: Uri? ->
        if (uri != null) {
            scope.launch {
                val bmp = withContext(Dispatchers.IO) {
                    decodeSampledBitmap(context, uri)
                }
                if (bmp != null) {
                    cropSourceBitmap = bmp
                    showCropDialog = true
                } else {
                    feedback = "Impossible de lire cette image."
                }
            }
        }
    }

    var deviceCalendars by remember { mutableStateOf<List<com.verrecal.app.data.DeviceCalendar>>(emptyList()) }
    LaunchedEffect(hasPermission) {
        deviceCalendars = if (hasPermission) {
            withContext(Dispatchers.IO) { CalendarRepository.queryCalendars(context) }
        } else {
            emptyList()
        }
    }
    val allCalendarIds = remember(deviceCalendars) { deviceCalendars.map { it.id } }

    var previewBitmap by remember { mutableStateOf<ImageBitmap?>(null) }
    LaunchedEffect(config, hasPermission, bgRevision) {
        // Light debounce avoids queuing heavy bitmap renders while dragging sliders
        if (previewBitmap != null) delay(50L)
        val rendered = withContext(Dispatchers.Default) {
            GlassWidgetRenderer.render(context, config, 720, 595, 0).asImageBitmap()
        }
        previewBitmap = rendered
    }

    val surfaceColor = MaterialTheme.colorScheme.surface
    val cardColors = remember(surfaceColor) {
        CardDefaults.cardColors(containerColor = surfaceColor)
    }
    val cardBorder = remember { BorderStroke(1.dp, Color(0x18FFFFFF)) }
    val switchColors = remember {
        SwitchDefaults.colors(
            checkedThumbColor = Color.White,
            checkedTrackColor = Color(0xFF7DA2D9),
            uncheckedThumbColor = Color(0xFFCBD5E1),
            uncheckedTrackColor = Color(0xFF263042)
        )
    }
    val rainbowBrush = remember {
        Brush.horizontalGradient(
            listOf(
                Color(0xFFFF3B30),
                Color(0xFFFF9500),
                Color(0xFFFACC15),
                Color(0xFF22C55E),
                Color(0xFF06B6D4),
                Color(0xFF3B82F6),
                Color(0xFFA855F7),
                Color(0xFFEC4899)
            )
        )
    }
    val rainbowWheel = remember {
        Brush.sweepGradient(
            listOf(
                Color(0xFFFF3B30),
                Color(0xFFFF9500),
                Color(0xFFFACC15),
                Color(0xFF22C55E),
                Color(0xFF06B6D4),
                Color(0xFF3B82F6),
                Color(0xFFA855F7),
                Color(0xFFEC4899),
                Color(0xFFFF3B30)
            )
        )
    }
    val widgetAspectRatio = (config.layout.gridCols * 66f) / (config.layout.gridRows * 92f).coerceAtLeast(1f)

    val tabItems = remember {
        listOf(
            "Style" to "Apparence, photo et couleurs",
            "Agendas" to "Calendriers, synchro et rappels",
            "Avancé" to "Importation et astuces"
        )
    }

    Column(modifier = Modifier.fillMaxSize()) {
        // Fixed clean top bar: title + live preview + 3 clear tabs
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .padding(start = 18.dp, end = 18.dp, top = 16.dp, bottom = 10.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp)
        ) {
            Column(verticalArrangement = Arrangement.spacedBy(2.dp)) {
                Text(
                    text = "Instants",
                    style = MaterialTheme.typography.headlineSmall,
                    fontWeight = FontWeight.Bold,
                    color = MaterialTheme.colorScheme.onBackground
                )
                Text(
                    text = tabItems[activeTab].second,
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                )
            }

            Card(
                modifier = Modifier.fillMaxWidth(),
                shape = RoundedCornerShape(20.dp),
                colors = cardColors,
                border = cardBorder
            ) {
                val bmpPreview = previewBitmap
                if (bmpPreview != null) {
                    Image(
                        bitmap = bmpPreview,
                        contentDescription = "Aperçu du widget Instants",
                        modifier = Modifier
                            .fillMaxWidth()
                            .height(210.dp)
                            .padding(10.dp)
                    )
                } else {
                    Box(
                        modifier = Modifier
                            .fillMaxWidth()
                            .height(210.dp)
                            .padding(10.dp),
                        contentAlignment = Alignment.Center
                    ) {
                        Text(
                            text = "Chargement de l’aperçu…",
                            style = MaterialTheme.typography.bodySmall,
                            color = MaterialTheme.colorScheme.onSurfaceVariant
                        )
                    }
                }
            }

            // Segmented 3-tab navigation bar
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .clip(RoundedCornerShape(16.dp))
                    .background(Color(0xFF0E141D))
                    .border(1.dp, Color(0x18FFFFFF), RoundedCornerShape(16.dp))
                    .padding(4.dp),
                horizontalArrangement = Arrangement.spacedBy(4.dp)
            ) {
                tabItems.forEachIndexed { idx, (label, _) ->
                    val selected = activeTab == idx
                    val showPermDot = idx == 1 && !hasPermission
                    Box(
                        modifier = Modifier
                            .weight(1f)
                            .clip(RoundedCornerShape(12.dp))
                            .background(if (selected) Color(0xFF223047) else Color.Transparent)
                            .border(
                                width = if (selected) 1.dp else 0.dp,
                                color = if (selected) Color(0x337DA2D9) else Color.Transparent,
                                shape = RoundedCornerShape(12.dp)
                            )
                            .clickable { activeTab = idx }
                            .padding(vertical = 9.dp),
                        contentAlignment = Alignment.Center
                    ) {
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(5.dp)
                        ) {
                            Text(
                                text = label,
                                color = if (selected) Color.White else Color(0xFF94A3B8),
                                fontSize = 13.sp,
                                fontWeight = if (selected) FontWeight.SemiBold else FontWeight.Medium
                            )
                            if (showPermDot) {
                                Box(
                                    modifier = Modifier
                                        .size(6.dp)
                                        .clip(CircleShape)
                                        .background(Color(0xFFF59E0B))
                                )
                            }
                        }
                    }
                }
            }
        }

        // Scrollable content scoped to the selected tab
        LazyColumn(
            modifier = Modifier
                .fillMaxWidth()
                .weight(1f),
            contentPadding = PaddingValues(start = 18.dp, end = 18.dp, top = 4.dp, bottom = 14.dp),
            verticalArrangement = Arrangement.spacedBy(14.dp)
        ) {
            if (activeTab == 0) {
                // Ready-made one-click themes card
                item(key = "themes") {
        Card(
            modifier = Modifier.fillMaxWidth(),
            shape = RoundedCornerShape(22.dp),
            colors = cardColors,
            border = cardBorder
        ) {
            Column(
                modifier = Modifier.padding(16.dp),
                verticalArrangement = Arrangement.spacedBy(12.dp)
            ) {
                Text(
                    text = "Thèmes prêts à l’emploi",
                    style = MaterialTheme.typography.titleSmall,
                    color = MaterialTheme.colorScheme.onSurface
                )
                FlowRow(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                    verticalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    QUICK_THEMES.forEach { theme ->
                        FilterChip(
                            selected = false,
                            onClick = {
                                config = theme.apply(config)
                                feedback = "Thème « ${theme.label} » appliqué."
                            },
                            label = {
                                Row(
                                    verticalAlignment = Alignment.CenterVertically,
                                    horizontalArrangement = Arrangement.spacedBy(6.dp)
                                ) {
                                    Box(
                                        modifier = Modifier
                                            .size(12.dp)
                                            .clip(CircleShape)
                                            .background(theme.accent)
                                            .border(1.dp, theme.swatchA, CircleShape)
                                    )
                                    Text(theme.label)
                                }
                            },
                            colors = FilterChipDefaults.filterChipColors(
                                containerColor = Color(0xFF1B2330),
                                labelColor = Color(0xFFF1F5F9)
                            )
                        )
                    }
                }
            }
        }

        }

        // Background photo card with dedicated cropper dialog
        item(key = "photo") {
        Card(
            modifier = Modifier.fillMaxWidth(),
            shape = RoundedCornerShape(22.dp),
            colors = cardColors,
            border = cardBorder
        ) {
            Column(
                modifier = Modifier.padding(16.dp),
                verticalArrangement = Arrangement.spacedBy(12.dp)
            ) {
                Text(
                    text = "Photo d’arrière-plan",
                    style = MaterialTheme.typography.titleSmall,
                    color = MaterialTheme.colorScheme.onSurface
                )
                Text(
                    text = "Importez une photo de votre téléphone et recadrez-la dans une fenêtre dédiée.",
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                )

                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(10.dp)
                ) {
                    Button(
                        onClick = { imagePicker.launch("image/*") },
                        modifier = Modifier.weight(1f),
                        shape = RoundedCornerShape(12.dp),
                        colors = ButtonDefaults.buttonColors(
                            containerColor = Color(0xFF7DA2D9),
                            contentColor = Color(0xFF0B0E14)
                        )
                    ) {
                        Text(if (config.glass.bgImagePath != null) "Changer & recadrer" else "Choisir une photo")
                    }

                    if (config.glass.bgImagePath != null) {
                        OutlinedButton(
                            onClick = {
                                val oldPath = config.glass.bgImagePath
                                val updated = config.copy(
                                    glass = config.glass.copy(bgImagePath = null)
                                )
                                config = updated
                                GlassWidgetRenderer.invalidateBgCache()
                                bgRevision++
                                feedback = "Photo d’arrière-plan retirée."
                                scope.launch(Dispatchers.IO) {
                                    oldPath?.let { File(it).delete() }
                                    ConfigStore.saveConfig(context, updated)
                                    CalendarWidgetProvider.updateAllWidgets(context)
                                }
                            },
                            shape = RoundedCornerShape(12.dp)
                        ) {
                            Text("Retirer", color = Color(0xFFFB7185))
                        }
                    }
                }

                if (config.glass.bgImagePath != null) {
                    Text(
                        text = "Opacité de la photo : ${config.glass.bgImageOpacity.toInt()} %",
                        style = MaterialTheme.typography.bodySmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant
                    )
                    Slider(
                        value = config.glass.bgImageOpacity,
                        onValueChange = {
                            config = config.copy(glass = config.glass.copy(bgImageOpacity = it))
                        },
                        valueRange = 10f..100f,
                        colors = SliderDefaults.colors(
                            thumbColor = Color(0xFFF8FAFC),
                            activeTrackColor = Color(0xFF7DA2D9)
                        )
                    )
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Column(modifier = Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(2.dp)) {
                            Text(
                                text = "Contraste automatique",
                                color = MaterialTheme.colorScheme.onSurface
                            )
                            Text(
                                text = if (config.glass.bgImageLuminance >= 0f) {
                                    if (config.glass.bgImageLuminance > 0.5f) {
                                        "Photo claire détectée · voile sombre adaptatif"
                                    } else {
                                        "Photo sombre détectée · lisibilité optimale"
                                    }
                                } else {
                                    "Adapte la lisibilité des chiffres selon la photo"
                                },
                                style = MaterialTheme.typography.bodySmall,
                                color = MaterialTheme.colorScheme.onSurfaceVariant
                            )
                        }
                        Spacer(modifier = Modifier.width(8.dp))
                        Switch(
                            checked = config.glass.bgAutoContrast,
                            onCheckedChange = {
                                config = config.copy(glass = config.glass.copy(bgAutoContrast = it))
                            },
                            colors = switchColors
                        )
                    }
                }
            }
        }

        }

        // Glass & Calendar appearance card (moved inside Style tab right after Photo)
        } else if (activeTab == 1) {
            if (!hasPermission) {
                item(key = "permission") {
                    Card(
                        modifier = Modifier.fillMaxWidth(),
                        shape = RoundedCornerShape(20.dp),
                        colors = cardColors,
                        border = BorderStroke(1.dp, Color(0x55F59E0B))
                    ) {
                        Column(
                            modifier = Modifier.padding(16.dp),
                            verticalArrangement = Arrangement.spacedBy(10.dp)
                        ) {
                            Text(
                                text = "Accès aux calendriers requis",
                                style = MaterialTheme.typography.titleSmall,
                                color = Color.White
                            )
                            Text(
                                text = "Autorisez Instants à lire et modifier vos calendriers pour afficher et synchroniser vos événements.",
                                style = MaterialTheme.typography.bodySmall,
                                color = MaterialTheme.colorScheme.onSurfaceVariant
                            )
                            Button(
                                onClick = { permLauncher.launch(Manifest.permission.READ_CALENDAR) },
                                modifier = Modifier.fillMaxWidth(),
                                shape = RoundedCornerShape(12.dp),
                                colors = ButtonDefaults.buttonColors(
                                    containerColor = Color(0xFF7DA2D9),
                                    contentColor = Color(0xFF0B0E14)
                                )
                            ) {
                                Text("Autoriser les calendriers")
                            }
                        }
                    }
                }
            }

            // Device calendars selection card
            if (hasPermission && deviceCalendars.isNotEmpty()) {
                item(key = "calendars") {
                    Card(
                modifier = Modifier.fillMaxWidth(),
                shape = RoundedCornerShape(22.dp),
                colors = cardColors,
                border = cardBorder
            ) {
                Column(
                    modifier = Modifier.padding(16.dp),
                    verticalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Column(verticalArrangement = Arrangement.spacedBy(2.dp)) {
                            Text(
                                text = "Calendriers affichés",
                                style = MaterialTheme.typography.titleSmall,
                                color = MaterialTheme.colorScheme.onSurface
                            )
                            Text(
                                text = if (config.sources.enabledCalendarIds.isEmpty()) {
                                    "Tous les calendriers du téléphone"
                                } else {
                                    "${config.sources.enabledCalendarIds.size} sélectionné(s)"
                                },
                                style = MaterialTheme.typography.bodySmall,
                                color = MaterialTheme.colorScheme.onSurfaceVariant
                            )
                        }
                        if (config.sources.enabledCalendarIds.isNotEmpty()) {
                            TextButton(
                                onClick = {
                                    config = config.copy(
                                        sources = config.sources.copy(enabledCalendarIds = emptyList())
                                    )
                                }
                            ) {
                                Text("Tout afficher", color = Color(0xFF93C5FD))
                            }
                        }
                    }

                    deviceCalendars.forEach { cal ->
                        val checked = config.sources.enabledCalendarIds.isEmpty() ||
                            config.sources.enabledCalendarIds.contains(cal.id)
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(8.dp)
                        ) {
                            Checkbox(
                                checked = checked,
                                onCheckedChange = { isChecked ->
                                    val baseIds = if (config.sources.enabledCalendarIds.isEmpty()) {
                                        allCalendarIds
                                    } else {
                                        config.sources.enabledCalendarIds
                                    }
                                    val nextIds = if (isChecked) {
                                        (baseIds + cal.id).distinct()
                                    } else {
                                        baseIds.filter { it != cal.id }
                                    }
                                    val normalized = if (nextIds.size == allCalendarIds.size) emptyList() else nextIds
                                    config = config.copy(
                                        sources = config.sources.copy(enabledCalendarIds = normalized)
                                    )
                                },
                                colors = CheckboxDefaults.colors(
                                    checkedColor = Color(0xFF7DA2D9),
                                    checkmarkColor = Color(0xFF0B0E14)
                                )
                            )
                            Box(
                                modifier = Modifier
                                    .size(10.dp)
                                    .clip(CircleShape)
                                    .background(
                                        if (cal.color != 0) Color(cal.color) else Color(0xFF60A5FA)
                                    )
                            )
                            Text(
                                text = cal.name,
                                style = MaterialTheme.typography.bodyMedium,
                                color = MaterialTheme.colorScheme.onSurface,
                                modifier = Modifier.weight(1f)
                            )
                        }
                    }
                }
            }
            }
        }

        // Sync card
        item(key = "sync") {
            Card(
            modifier = Modifier.fillMaxWidth(),
            shape = RoundedCornerShape(22.dp),
            colors = cardColors,
            border = cardBorder
        ) {
            Column(
                modifier = Modifier.padding(16.dp),
                verticalArrangement = Arrangement.spacedBy(12.dp)
            ) {
                Text(
                    text = "Synchronisation du temps",
                    style = MaterialTheme.typography.titleSmall,
                    color = MaterialTheme.colorScheme.onSurface
                )
                FlowRow(
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                    verticalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    SYNC_OPTIONS.forEach { (minutes, label) ->
                        val selected = config.sources.syncIntervalMinutes == minutes
                        FilterChip(
                            selected = selected,
                            onClick = {
                                config = config.copy(
                                    sources = config.sources.copy(syncIntervalMinutes = minutes)
                                )
                            },
                            label = { Text(label) },
                            colors = FilterChipDefaults.filterChipColors(
                                selectedContainerColor = Color(0xFF7DA2D9),
                                selectedLabelColor = Color(0xFF0B0E14)
                            )
                        )
                    }
                }
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Text(
                        text = "Wi-Fi uniquement",
                        color = MaterialTheme.colorScheme.onSurface
                    )
                    Switch(
                        checked = config.sources.syncOnlyOnWifi,
                        onCheckedChange = {
                            config = config.copy(sources = config.sources.copy(syncOnlyOnWifi = it))
                        },
                        colors = switchColors
                    )
                }
            }
        }

        }

        // Notifications card
        item(key = "notifications") {
            Card(
            modifier = Modifier.fillMaxWidth(),
            shape = RoundedCornerShape(22.dp),
            colors = cardColors,
            border = cardBorder
        ) {
            Column(
                modifier = Modifier.padding(16.dp),
                verticalArrangement = Arrangement.spacedBy(12.dp)
            ) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Column(verticalArrangement = Arrangement.spacedBy(2.dp)) {
                        Text(
                            text = "Notifications & alertes",
                            style = MaterialTheme.typography.titleSmall,
                            color = MaterialTheme.colorScheme.onSurface
                        )
                        Text(
                            text = if (config.sources.notificationsEnabled) {
                                "${config.sources.notificationMinutesBefore.size} rappel(s) actif(s)"
                            } else {
                                "Désactivées"
                            },
                            style = MaterialTheme.typography.bodySmall,
                            color = MaterialTheme.colorScheme.onSurfaceVariant
                        )
                    }
                    Switch(
                        checked = config.sources.notificationsEnabled,
                        onCheckedChange = { enable ->
                            if (enable &&
                                Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU &&
                                ContextCompat.checkSelfPermission(
                                    context,
                                    Manifest.permission.POST_NOTIFICATIONS
                                ) != PackageManager.PERMISSION_GRANTED
                            ) {
                                notifPermLauncher.launch(Manifest.permission.POST_NOTIFICATIONS)
                            } else {
                                config = config.copy(
                                    sources = config.sources.copy(notificationsEnabled = enable)
                                )
                            }
                        },
                        colors = switchColors
                    )
                }

                if (config.sources.notificationsEnabled) {
                    Text(
                        text = "Moment de l’alerte",
                        style = MaterialTheme.typography.bodySmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant
                    )
                    FlowRow(
                        horizontalArrangement = Arrangement.spacedBy(8.dp),
                        verticalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        NOTIFICATION_OFFSETS.forEach { (minutes, label) ->
                            val selected = config.sources.notificationMinutesBefore.contains(minutes)
                            FilterChip(
                                selected = selected,
                                onClick = {
                                    val current = config.sources.notificationMinutesBefore
                                    val next = if (selected) {
                                        current.filter { it != minutes }
                                    } else {
                                        (current + minutes).sorted()
                                    }
                                    config = config.copy(
                                        sources = config.sources.copy(notificationMinutesBefore = next)
                                    )
                                },
                                label = { Text(label) },
                                colors = FilterChipDefaults.filterChipColors(
                                    selectedContainerColor = Color(0xFF7DA2D9),
                                    selectedLabelColor = Color(0xFF0B0E14)
                                )
                            )
                        }
                    }

                    Text(
                        text = "Événements sur la journée",
                        style = MaterialTheme.typography.bodySmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant
                    )
                    FlowRow(
                        horizontalArrangement = Arrangement.spacedBy(8.dp),
                        verticalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        ALL_DAY_NOTIFY_HOURS.forEach { hour ->
                            val selected = config.sources.notifyAllDayHour == hour
                            FilterChip(
                                selected = selected,
                                onClick = {
                                    config = config.copy(
                                        sources = config.sources.copy(notifyAllDayHour = hour)
                                    )
                                },
                                label = { Text("${hour.toString().padStart(2, '0')}:00") },
                                colors = FilterChipDefaults.filterChipColors(
                                    selectedContainerColor = Color(0xFF7DA2D9),
                                    selectedLabelColor = Color(0xFF0B0E14)
                                )
                            )
                        }
                    }

                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Text(
                            text = "Son d’alerte",
                            color = MaterialTheme.colorScheme.onSurface
                        )
                        Switch(
                            checked = config.sources.notificationsSound,
                            onCheckedChange = {
                                config = config.copy(
                                    sources = config.sources.copy(notificationsSound = it)
                                )
                            },
                            colors = switchColors
                        )
                    }
                }
            }
        }

        }
        } // end activeTab == 1

        if (activeTab == 0) {
        // Glass & Calendar card
        item(key = "appearance") {
            Card(
            modifier = Modifier.fillMaxWidth(),
            shape = RoundedCornerShape(22.dp),
            colors = cardColors,
            border = cardBorder
        ) {
            Column(
                modifier = Modifier.padding(16.dp),
                verticalArrangement = Arrangement.spacedBy(12.dp)
            ) {
                Text(
                    text = "Apparence & calendrier",
                    style = MaterialTheme.typography.titleSmall,
                    color = MaterialTheme.colorScheme.onSurface
                )
                Text(
                    text = "Opacité du verre : ${config.glass.opacity.toInt()} %",
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                )
                Slider(
                    value = config.glass.opacity,
                    onValueChange = {
                        config = config.copy(glass = config.glass.copy(opacity = it))
                    },
                    valueRange = 0f..100f,
                    colors = SliderDefaults.colors(
                        thumbColor = Color(0xFFF8FAFC),
                        activeTrackColor = Color(0xFF7DA2D9)
                    )
                )

                // Prominent multicolor ON/OFF toggle
                val isMulticolorOn = config.calendar.indicators.randomColors
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(16.dp))
                        .background(Color.White.copy(alpha = 0.05f))
                        .border(1.dp, Color.White.copy(alpha = 0.12f), RoundedCornerShape(16.dp))
                        .clickable {
                            val next = !isMulticolorOn
                            val updated = config.copy(
                                calendar = config.calendar.copy(
                                    indicators = config.calendar.indicators.copy(randomColors = next)
                                )
                            )
                            config = updated
                            scope.launch(Dispatchers.IO) {
                                ConfigStore.saveConfig(context, updated)
                                CalendarWidgetProvider.updateAllWidgets(context)
                            }
                        }
                        .padding(horizontal = 12.dp, vertical = 10.dp),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Row(
                        modifier = Modifier.weight(1f),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(10.dp)
                    ) {
                        Box(
                            modifier = Modifier
                                .size(28.dp)
                                .clip(CircleShape)
                                .background(rainbowWheel)
                                .border(1.5.dp, Color.White.copy(alpha = 0.45f), CircleShape)
                        )
                        Column(verticalArrangement = Arrangement.spacedBy(1.dp)) {
                            Text(
                                text = "Pastilles multicolores",
                                color = MaterialTheme.colorScheme.onSurface,
                                fontWeight = FontWeight.SemiBold,
                                fontSize = 14.sp
                            )
                            Text(
                                text = "Couleurs aléatoires, tous agendas confondus",
                                style = MaterialTheme.typography.bodySmall,
                                color = MaterialTheme.colorScheme.onSurfaceVariant,
                                fontSize = 11.sp
                            )
                        }
                    }
                    Spacer(modifier = Modifier.width(8.dp))
                    Box(
                        modifier = Modifier
                            .width(74.dp)
                            .height(34.dp)
                            .clip(CircleShape)
                            .then(
                                if (isMulticolorOn) {
                                    Modifier.background(rainbowBrush)
                                } else {
                                    Modifier.background(Color(0xFF334155).copy(alpha = 0.85f))
                                }
                            )
                            .border(
                                width = 1.dp,
                                color = if (isMulticolorOn) Color.White.copy(alpha = 0.55f) else Color.White.copy(alpha = 0.16f),
                                shape = CircleShape
                            )
                            .padding(horizontal = 4.dp),
                        contentAlignment = Alignment.Center
                    ) {
                        Text(
                            text = if (isMulticolorOn) "ON" else "OFF",
                            color = if (isMulticolorOn) Color.White else Color(0xFFCBD5E1),
                            fontSize = 11.sp,
                            fontWeight = FontWeight.ExtraBold,
                            modifier = Modifier
                                .align(if (isMulticolorOn) Alignment.CenterStart else Alignment.CenterEnd)
                                .padding(horizontal = 6.dp)
                        )
                        Box(
                            modifier = Modifier
                                .align(if (isMulticolorOn) Alignment.CenterEnd else Alignment.CenterStart)
                                .size(26.dp)
                                .clip(CircleShape)
                                .background(Color.White)
                        )
                    }
                }

                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Text("Bordure irisée", color = MaterialTheme.colorScheme.onSurface)
                    Switch(
                        checked = config.glass.iridescent,
                        onCheckedChange = {
                            config = config.copy(glass = config.glass.copy(iridescent = it))
                        },
                        colors = switchColors
                    )
                }

                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Text("Jours fériés français", color = MaterialTheme.colorScheme.onSurface)
                    Switch(
                        checked = config.calendar.specialDays.showFrenchHolidays,
                        onCheckedChange = {
                            config = config.copy(
                                calendar = config.calendar.copy(
                                    specialDays = config.calendar.specialDays.copy(showFrenchHolidays = it)
                                )
                            )
                        },
                        colors = switchColors
                    )
                }

                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Text("Vacances scolaires (Zone C)", color = MaterialTheme.colorScheme.onSurface)
                    Switch(
                        checked = config.calendar.specialDays.showSchoolHolidays,
                        onCheckedChange = {
                            config = config.copy(
                                calendar = config.calendar.copy(
                                    specialDays = config.calendar.specialDays.copy(showSchoolHolidays = it)
                                )
                            )
                        },
                        colors = switchColors
                    )
                }
            }
        }

        }

        // Independent fonts per calendar area
        item(key = "fonts") {
            Card(
                modifier = Modifier.fillMaxWidth(),
                shape = RoundedCornerShape(22.dp),
                colors = cardColors,
                border = cardBorder
            ) {
                Column(
                    modifier = Modifier.padding(16.dp),
                    verticalArrangement = Arrangement.spacedBy(12.dp)
                ) {
                    Column(verticalArrangement = Arrangement.spacedBy(2.dp)) {
                        Text(
                            text = "Polices par zone",
                            style = MaterialTheme.typography.titleSmall,
                            color = MaterialTheme.colorScheme.onSurface
                        )
                        Text(
                            text = "Choisissez un style différent pour le mois, les jours et la semaine.",
                            style = MaterialTheme.typography.bodySmall,
                            color = MaterialTheme.colorScheme.onSurfaceVariant
                        )
                    }

                    FontZoneRow(
                        label = "Mois (en-tête)",
                        selectedId = config.calendar.colors.headerFont,
                        onSelect = { font ->
                            config = config.copy(
                                calendar = config.calendar.copy(
                                    colors = config.calendar.colors.copy(headerFont = font)
                                )
                            )
                        }
                    )
                    FontZoneRow(
                        label = "Jours (chiffres)",
                        selectedId = config.calendar.dates.fontFamily,
                        onSelect = { font ->
                            config = config.copy(
                                calendar = config.calendar.copy(
                                    dates = config.calendar.dates.copy(fontFamily = font)
                                )
                            )
                        }
                    )
                    FontZoneRow(
                        label = "Semaine (Lun, Mar…)",
                        selectedId = config.calendar.weekdays.fontFamily,
                        onSelect = { font ->
                            config = config.copy(
                                calendar = config.calendar.copy(
                                    weekdays = config.calendar.weekdays.copy(fontFamily = font)
                                )
                            )
                        }
                    )
                    FontZoneRow(
                        label = "Numéros de semaine",
                        selectedId = config.calendar.weekNumbers.fontFamily,
                        onSelect = { font ->
                            config = config.copy(
                                calendar = config.calendar.copy(
                                    weekNumbers = config.calendar.weekNumbers.copy(fontFamily = font)
                                )
                            )
                        }
                    )
                }
            }
        }
        } // end activeTab == 0

        if (activeTab == 2) {
        // JSON Import Card
        item(key = "import_json") {
            Card(
            modifier = Modifier.fillMaxWidth(),
            shape = RoundedCornerShape(22.dp),
            colors = cardColors,
            border = cardBorder
        ) {
            Column(
                modifier = Modifier.padding(16.dp),
                verticalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                Text(
                    text = "Importer depuis le studio web",
                    style = MaterialTheme.typography.titleSmall,
                    color = MaterialTheme.colorScheme.onSurface
                )
                Text(
                    text = "Collez le contenu du fichier widget_config.json exporté depuis le studio web pour reprendre tout votre design.",
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                )
                OutlinedTextField(
                    value = jsonInput,
                    onValueChange = { jsonInput = it },
                    placeholder = { Text("Collez le JSON exporté depuis le studio web…") },
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(110.dp),
                    shape = RoundedCornerShape(12.dp)
                )
                OutlinedButton(
                    onClick = {
                        ConfigStore.importJson(context, jsonInput)
                            .onSuccess { imported ->
                                config = imported
                                feedback = "Configuration importée et appliquée."
                                scope.launch(Dispatchers.IO) {
                                    CalendarWidgetProvider.updateAllWidgets(context)
                                    NotificationScheduler.scheduleUpcoming(context, imported)
                                }
                            }
                            .onFailure {
                                feedback = "JSON invalide : ${it.message}"
                            }
                    },
                    modifier = Modifier.fillMaxWidth(),
                    shape = RoundedCornerShape(12.dp)
                ) {
                    Text("Importer la configuration")
                }
            }
        }
        }

        item(key = "help") {
            Card(
                modifier = Modifier.fillMaxWidth(),
                shape = RoundedCornerShape(20.dp),
                colors = cardColors,
                border = cardBorder
            ) {
                Column(
                    modifier = Modifier.padding(16.dp),
                    verticalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    Text(
                        text = "Comment utiliser le widget",
                        style = MaterialTheme.typography.titleSmall,
                        color = MaterialTheme.colorScheme.onSurface
                    )
                    Text(
                        text = "• Appuyez sur une date pour consulter, créer, modifier ou supprimer vos événements directement dans Instants.",
                        style = MaterialTheme.typography.bodySmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant
                    )
                    Text(
                        text = "• Appuyez sur le bouton + en haut à droite du widget pour ajouter un rendez-vous rapidement.",
                        style = MaterialTheme.typography.bodySmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant
                    )
                    Text(
                        text = "• Les changements sont synchronisés automatiquement avec Google Agenda et vos autres agendas Android.",
                        style = MaterialTheme.typography.bodySmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant
                    )
                }
            }
        }
        } // end activeTab == 2

        item(key = "bottom_spacer") {
            Spacer(modifier = Modifier.height(6.dp))
        }
        }

        // Fixed bottom action bar always accessible on every tab
        Box(
            modifier = Modifier
                .fillMaxWidth()
                .height(1.dp)
                .background(Color(0x18FFFFFF))
        )
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .background(Color(0xFF0E131B))
                .padding(horizontal = 18.dp, vertical = 12.dp),
            verticalArrangement = Arrangement.spacedBy(8.dp)
        ) {
            feedback?.let { msg ->
                Text(
                    text = msg,
                    style = MaterialTheme.typography.bodySmall,
                    color = Color(0xFF93C5FD)
                )
            }
            Button(
                onClick = {
                    val snapshot = config
                    feedback = "Réglages appliqués et widget synchronisé."
                    scope.launch(Dispatchers.IO) {
                        ConfigStore.saveConfig(context, snapshot)
                        CalendarWidgetProvider.updateAllWidgets(context)
                        NotificationScheduler.scheduleUpcoming(context, snapshot)
                    }
                },
                modifier = Modifier
                    .fillMaxWidth()
                    .height(48.dp),
                shape = RoundedCornerShape(14.dp),
                colors = ButtonDefaults.buttonColors(
                    containerColor = Color(0xFF7DA2D9),
                    contentColor = Color(0xFF0B0E14)
                )
            ) {
                Text("Appliquer au widget", fontWeight = FontWeight.SemiBold)
            }
        }
    }

    // Dedicated second modal window for cropping the background photo
    val bmp = cropSourceBitmap
    if (showCropDialog && bmp != null) {
        PhotoCropDialog(
            bitmap = bmp,
            aspectRatio = widgetAspectRatio,
            initialOpacity = config.glass.bgImageOpacity,
            onDismiss = {
                showCropDialog = false
                cropSourceBitmap = null
            },
            onConfirm = { path, opacity, luminance ->
                val updated = config.copy(
                    glass = config.glass.copy(
                        bgImagePath = path,
                        bgImageOpacity = opacity,
                        bgImageLuminance = luminance
                    )
                )
                config = updated
                GlassWidgetRenderer.invalidateBgCache()
                bgRevision++
                showCropDialog = false
                cropSourceBitmap = null
                feedback = "Photo recadrée et appliquée au calendrier."
                scope.launch(Dispatchers.IO) {
                    ConfigStore.saveConfig(context, updated)
                    CalendarWidgetProvider.updateAllWidgets(context)
                }
            }
        )
    }
}

@Composable
private fun PhotoCropDialog(
    bitmap: Bitmap,
    aspectRatio: Float,
    initialOpacity: Float,
    onDismiss: () -> Unit,
    onConfirm: (path: String, opacity: Float, luminance: Float) -> Unit
) {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    var isSaving by remember { mutableStateOf(false) }
    var zoom by remember { mutableFloatStateOf(1f) }
    var rotation by remember { mutableFloatStateOf(0f) }
    var opacity by remember { mutableFloatStateOf(initialOpacity) }
    var offsetX by remember { mutableFloatStateOf(0f) }
    var offsetY by remember { mutableFloatStateOf(0f) }
    var stageSize by remember { mutableStateOf(IntSize.Zero) }

    Dialog(
        onDismissRequest = onDismiss,
        properties = DialogProperties(usePlatformDefaultWidth = false)
    ) {
        Card(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 20.dp),
            shape = RoundedCornerShape(24.dp),
            colors = CardDefaults.cardColors(containerColor = Color(0xFF10151E)),
            border = BorderStroke(1.dp, Color(0x22FFFFFF))
        ) {
            Column(
                modifier = Modifier.padding(18.dp),
                verticalArrangement = Arrangement.spacedBy(14.dp)
            ) {
                Column(verticalArrangement = Arrangement.spacedBy(2.dp)) {
                    Text(
                        text = "Recadrer la photo",
                        style = MaterialTheme.typography.titleMedium,
                        color = Color.White
                    )
                    Text(
                        text = "Faites glisser et zoomez pour ajuster le cadrage.",
                        style = MaterialTheme.typography.bodySmall,
                        color = Color(0xFF94A3B8)
                    )
                }

                Box(
                    modifier = Modifier
                        .fillMaxWidth()
                        .aspectRatio(aspectRatio.coerceIn(0.6f, 2.2f))
                        .clip(RoundedCornerShape(20.dp))
                        .background(Color(0xFF070A0F))
                        .border(1.dp, Color(0x28FFFFFF), RoundedCornerShape(20.dp))
                        .onSizeChanged { stageSize = it }
                        .pointerInput(zoom, rotation) {
                            detectDragGestures { change, dragAmount ->
                                change.consume()
                                val maxPanX = (stageSize.width * (zoom - 1f)) / 2f + 120f
                                val maxPanY = (stageSize.height * (zoom - 1f)) / 2f + 120f
                                offsetX = (offsetX + dragAmount.x).coerceIn(-maxPanX, maxPanX)
                                offsetY = (offsetY + dragAmount.y).coerceIn(-maxPanY, maxPanY)
                            }
                        },
                    contentAlignment = Alignment.Center
                ) {
                    Image(
                        bitmap = bitmap.asImageBitmap(),
                        contentDescription = "Aperçu de recadrage",
                        contentScale = ContentScale.Crop,
                        modifier = Modifier
                            .fillMaxSize()
                            .graphicsLayer {
                                scaleX = zoom
                                scaleY = zoom
                                rotationZ = rotation
                                translationX = offsetX
                                translationY = offsetY
                                alpha = (opacity / 100f).coerceIn(0.1f, 1f)
                            }
                    )
                }

                Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                    Text(
                        text = "Zoom : ${String.format("%.2f", zoom)}×",
                        style = MaterialTheme.typography.bodySmall,
                        color = Color(0xFFCBD5E1)
                    )
                    Slider(
                        value = zoom,
                        onValueChange = { zoom = it },
                        valueRange = 1f..3f,
                        colors = SliderDefaults.colors(
                            thumbColor = Color(0xFFF8FAFC),
                            activeTrackColor = Color(0xFF7DA2D9)
                        )
                    )

                    Text(
                        text = "Opacité : ${opacity.toInt()} %",
                        style = MaterialTheme.typography.bodySmall,
                        color = Color(0xFFCBD5E1)
                    )
                    Slider(
                        value = opacity,
                        onValueChange = { opacity = it },
                        valueRange = 10f..100f,
                        colors = SliderDefaults.colors(
                            thumbColor = Color(0xFFF8FAFC),
                            activeTrackColor = Color(0xFF7DA2D9)
                        )
                    )
                }

                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Row(horizontalArrangement = Arrangement.spacedBy(4.dp)) {
                        TextButton(onClick = {
                            rotation = (rotation + 90f) % 360f
                            offsetX = 0f
                            offsetY = 0f
                        }) {
                            Text("Pivoter 90°", color = Color(0xFF93C5FD))
                        }
                        TextButton(onClick = {
                            zoom = 1f
                            rotation = 0f
                            offsetX = 0f
                            offsetY = 0f
                        }) {
                            Text("Recentrer", color = Color(0xFFCBD5E1))
                        }
                    }

                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        TextButton(onClick = onDismiss) {
                            Text("Annuler", color = Color(0xFF94A3B8))
                        }
                        Button(
                            enabled = !isSaving,
                            onClick = {
                                isSaving = true
                                scope.launch {
                                    val saved = withContext(Dispatchers.IO) {
                                        saveCroppedBackground(
                                            context = context,
                                            source = bitmap,
                                            stageSize = stageSize,
                                            aspectRatio = aspectRatio,
                                            zoom = zoom,
                                            rotationDeg = rotation,
                                            offsetX = offsetX,
                                            offsetY = offsetY
                                        )
                                    }
                                    isSaving = false
                                    if (saved != null) {
                                        onConfirm(saved.first, opacity, saved.second)
                                    }
                                }
                            },
                            shape = RoundedCornerShape(12.dp),
                            colors = ButtonDefaults.buttonColors(
                                containerColor = Color(0xFF7DA2D9),
                                contentColor = Color(0xFF0B0E14)
                            )
                        ) {
                            Text(if (isSaving) "…" else "Appliquer")
                        }
                    }
                }
            }
        }
    }
}

@OptIn(ExperimentalLayoutApi::class)
@Composable
private fun FontZoneRow(
    label: String,
    selectedId: String,
    onSelect: (String) -> Unit
) {
    Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
        Text(
            text = label,
            style = MaterialTheme.typography.bodySmall,
            fontWeight = FontWeight.Medium,
            color = MaterialTheme.colorScheme.onSurface
        )
        FlowRow(
            horizontalArrangement = Arrangement.spacedBy(6.dp),
            verticalArrangement = Arrangement.spacedBy(6.dp)
        ) {
            FONT_STYLE_OPTIONS.forEach { (id, optLabel) ->
                val isSelected = selectedId == id
                FilterChip(
                    selected = isSelected,
                    onClick = { onSelect(id) },
                    label = { Text(optLabel, fontSize = 11.sp) },
                    colors = FilterChipDefaults.filterChipColors(
                        containerColor = Color(0xFF1B2330),
                        labelColor = Color(0xFFE2E8F0),
                        selectedContainerColor = Color(0xFF7DA2D9),
                        selectedLabelColor = Color(0xFF0B0E14)
                    )
                )
            }
        }
    }
}

