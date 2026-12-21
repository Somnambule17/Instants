package com.verrecal.app

import android.Manifest
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.compose.setContent
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Image
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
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
import androidx.compose.material3.darkColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.unit.dp
import com.verrecal.app.data.CalendarRepository
import com.verrecal.app.data.ConfigStore
import com.verrecal.app.widget.CalendarWidgetProvider
import com.verrecal.app.widget.GlassWidgetRenderer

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

@OptIn(ExperimentalLayoutApi::class)
@Composable
private fun VerreCalEditorScreen() {
    val context = LocalContext.current
    var config by remember { mutableStateOf(ConfigStore.loadConfig(context)) }
    var hasPermission by remember { mutableStateOf(CalendarRepository.hasCalendarPermission(context)) }
    var jsonInput by remember { mutableStateOf("") }
    var feedback by remember { mutableStateOf<String?>(null) }

    val permLauncher = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.RequestPermission()
    ) { granted ->
        hasPermission = granted
        CalendarWidgetProvider.updateAllWidgets(context)
    }

    val previewBitmap = remember(config, hasPermission) {
        GlassWidgetRenderer.render(context, config, 920, 760, 0).asImageBitmap()
    }

    val cardColors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface)
    val cardBorder = BorderStroke(1.dp, Color(0x14FFFFFF))
    val switchColors = SwitchDefaults.colors(
        checkedThumbColor = Color.White,
        checkedTrackColor = Color(0xFF7DA2D9),
        uncheckedThumbColor = Color(0xFFCBD5E1),
        uncheckedTrackColor = Color(0xFF263042)
    )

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
            shape = RoundedCornerShape(20.dp),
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

        // Sync card
        Card(
            modifier = Modifier.fillMaxWidth(),
            shape = RoundedCornerShape(20.dp),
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

        // Glass & Calendar card
        Card(
            modifier = Modifier.fillMaxWidth(),
            shape = RoundedCornerShape(20.dp),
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
                        thumbColor = Color(0xFFF1F5F9),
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
                    Text("Numéros de semaine (ISO 8601)", color = MaterialTheme.colorScheme.onSurface)
                    Switch(
                        checked = config.calendar.weekNumbers.enabled,
                        onCheckedChange = {
                            config = config.copy(
                                calendar = config.calendar.copy(
                                    weekNumbers = config.calendar.weekNumbers.copy(enabled = it)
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
            }
        }

        Button(
            onClick = {
                ConfigStore.saveConfig(context, config)
                CalendarWidgetProvider.updateAllWidgets(context)
                feedback = "Réglages et fréquence de synchronisation appliqués."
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
            shape = RoundedCornerShape(20.dp),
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
}
