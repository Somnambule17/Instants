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
import androidx.compose.foundation.gestures.detectDragGestures
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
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
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.layout.onSizeChanged
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.unit.IntSize
import androidx.compose.ui.unit.dp
import androidx.compose.ui.window.Dialog
import androidx.compose.ui.window.DialogProperties
import com.verrecal.app.data.CalendarRepository
import com.verrecal.app.data.ConfigStore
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
): String? {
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

        val outFile = File(context.filesDir, "widget_bg.jpg")
        FileOutputStream(outFile).use { stream ->
            result.compress(Bitmap.CompressFormat.JPEG, 86, stream)
        }
        result.recycle()
        outFile.absolutePath
    }.getOrNull()
}

@OptIn(ExperimentalLayoutApi::class)
@Composable
private fun VerreCalEditorScreen() {
    val context = LocalContext.current
    var config by remember { mutableStateOf(ConfigStore.loadConfig(context)) }
    var hasPermission by remember { mutableStateOf(CalendarRepository.hasCalendarPermission(context)) }
    var jsonInput by remember { mutableStateOf("") }
    var feedback by remember { mutableStateOf<String?>(null) }
    var bgRevision by remember { mutableIntStateOf(0) }
    var cropSourceBitmap by remember { mutableStateOf<Bitmap?>(null) }
    var showCropDialog by remember { mutableStateOf(false) }

    val permLauncher = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.RequestPermission()
    ) { granted ->
        hasPermission = granted
        CalendarWidgetProvider.updateAllWidgets(context)
        if (granted) {
            NotificationScheduler.scheduleUpcoming(context, config)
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
            NotificationScheduler.scheduleUpcoming(context, updated)
            feedback = "Notifications activées."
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
            decodeSampledBitmap(context, uri)?.let { bmp ->
                cropSourceBitmap = bmp
                showCropDialog = true
            } ?: run {
                feedback = "Impossible de lire cette image."
            }
        }
    }

    val previewBitmap = remember(config, hasPermission, bgRevision) {
        GlassWidgetRenderer.render(context, config, 920, 760, 0).asImageBitmap()
    }

    val cardColors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface)
    val cardBorder = BorderStroke(1.dp, Color(0x18FFFFFF))
    val switchColors = SwitchDefaults.colors(
        checkedThumbColor = Color.White,
        checkedTrackColor = Color(0xFF7DA2D9),
        uncheckedThumbColor = Color(0xFFCBD5E1),
        uncheckedTrackColor = Color(0xFF263042)
    )
    val widgetAspectRatio = (config.layout.gridCols * 66f) / (config.layout.gridRows * 92f).coerceAtLeast(1f)

    Column(
        modifier = Modifier
            .fillMaxSize()
            .verticalScroll(rememberScrollState())
            .padding(20.dp),
        verticalArrangement = Arrangement.spacedBy(16.dp)
    ) {
        Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
            Text(
                text = "VerreCal",
                style = MaterialTheme.typography.headlineMedium,
                color = MaterialTheme.colorScheme.onBackground
            )
            Text(
                text = "Personnalisation Liquid Glass et synchronisation Google Agenda.",
                style = MaterialTheme.typography.bodyMedium,
                color = MaterialTheme.colorScheme.onSurfaceVariant
            )
        }

        Card(
            modifier = Modifier.fillMaxWidth(),
            shape = RoundedCornerShape(22.dp),
            colors = cardColors,
            border = cardBorder
        ) {
            Image(
                bitmap = previewBitmap,
                contentDescription = "Aperçu du widget VerreCal",
                modifier = Modifier
                    .fillMaxWidth()
                    .height(260.dp)
                    .padding(12.dp)
            )
        }

        if (!hasPermission) {
            OutlinedButton(
                onClick = { permLauncher.launch(Manifest.permission.READ_CALENDAR) },
                modifier = Modifier.fillMaxWidth(),
                shape = RoundedCornerShape(14.dp)
            ) {
                Text("Autoriser l'accès aux calendriers Android")
            }
        }

        // Background photo card with dedicated cropper dialog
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
                                config.glass.bgImagePath?.let { File(it).delete() }
                                val updated = config.copy(
                                    glass = config.glass.copy(bgImagePath = null)
                                )
                                config = updated
                                ConfigStore.saveConfig(context, updated)
                                CalendarWidgetProvider.updateAllWidgets(context)
                                bgRevision++
                                feedback = "Photo d’arrière-plan retirée."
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
                }
            }
        }

        // Sync card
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

        // Notifications card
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

        // Glass & Calendar card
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

        Button(
            onClick = {
                ConfigStore.saveConfig(context, config)
                CalendarWidgetProvider.updateAllWidgets(context)
                NotificationScheduler.scheduleUpcoming(context, config)
                feedback = "Réglages, alertes et fréquence de synchronisation appliqués."
            },
            modifier = Modifier
                .fillMaxWidth()
                .height(50.dp),
            shape = RoundedCornerShape(14.dp),
            colors = ButtonDefaults.buttonColors(
                containerColor = Color(0xFF7DA2D9),
                contentColor = Color(0xFF0B0E14)
            )
        ) {
            Text("Appliquer et synchroniser")
        }

        // JSON Import Card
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
                    text = "Importer widget_config.json",
                    style = MaterialTheme.typography.titleSmall,
                    color = MaterialTheme.colorScheme.onSurface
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
                            .onSuccess {
                                config = it
                                CalendarWidgetProvider.updateAllWidgets(context)
                                NotificationScheduler.scheduleUpcoming(context, it)
                                feedback = "Configuration importée et appliquée."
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

        feedback?.let {
            Text(
                text = it,
                style = MaterialTheme.typography.bodySmall,
                color = Color(0xFF93C5FD)
            )
        }
        Spacer(modifier = Modifier.height(8.dp))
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
            onConfirm = { path, opacity ->
                val updated = config.copy(
                    glass = config.glass.copy(bgImagePath = path, bgImageOpacity = opacity)
                )
                config = updated
                ConfigStore.saveConfig(context, updated)
                CalendarWidgetProvider.updateAllWidgets(context)
                bgRevision++
                showCropDialog = false
                cropSourceBitmap = null
                feedback = "Photo recadrée et appliquée au calendrier."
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
    onConfirm: (path: String, opacity: Float) -> Unit
) {
    val context = LocalContext.current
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
                            onClick = {
                                val savedPath = saveCroppedBackground(
                                    context = context,
                                    source = bitmap,
                                    stageSize = stageSize,
                                    aspectRatio = aspectRatio,
                                    zoom = zoom,
                                    rotationDeg = rotation,
                                    offsetX = offsetX,
                                    offsetY = offsetY
                                )
                                if (savedPath != null) {
                                    onConfirm(savedPath, opacity)
                                }
                            },
                            shape = RoundedCornerShape(12.dp),
                            colors = ButtonDefaults.buttonColors(
                                containerColor = Color(0xFF7DA2D9),
                                contentColor = Color(0xFF0B0E14)
                            )
                        ) {
                            Text("Appliquer")
                        }
                    }
                }
            }
        }
    }
}
