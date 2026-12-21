package com.verrecal.app

import android.Manifest
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.compose.setContent
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.Image
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Button
import androidx.compose.material3.Card
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Slider
import androidx.compose.material3.Surface
import androidx.compose.material3.Switch
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.unit.dp
import com.verrecal.app.data.CalendarRepository
import com.verrecal.app.data.ConfigStore
import com.verrecal.app.widget.CalendarWidgetProvider
import com.verrecal.app.widget.GlassWidgetRenderer

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContent {
            MaterialTheme {
                Surface(modifier = Modifier.fillMaxSize()) {
                    VerreCalEditorScreen()
                }
            }
        }
    }
}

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

    Column(
        modifier = Modifier
            .fillMaxSize()
            .verticalScroll(rememberScrollState())
            .padding(20.dp),
        verticalArrangement = Arrangement.spacedBy(16.dp)
    ) {
        Text(
            text = "VerreCal",
            style = MaterialTheme.typography.headlineMedium
        )
        Text(
            text = "Configurez votre widget calendrier Liquid Glass ou importez un fichier JSON depuis le studio web.",
            style = MaterialTheme.typography.bodyMedium
        )

        Card(modifier = Modifier.fillMaxWidth()) {
            Image(
                bitmap = previewBitmap,
                contentDescription = "Aperçu du widget VerreCal",
                modifier = Modifier
                    .fillMaxWidth()
                    .height(280.dp)
                    .padding(12.dp)
            )
        }

        if (!hasPermission) {
            OutlinedButton(
                onClick = { permLauncher.launch(Manifest.permission.READ_CALENDAR) },
                modifier = Modifier.fillMaxWidth()
            ) {
                Text("Autoriser l'accès aux calendriers Android")
            }
        }

        Text("Opacité du verre : ${config.glass.opacity.toInt()} %")
        Slider(
            value = config.glass.opacity,
            onValueChange = {
                config = config.copy(glass = config.glass.copy(opacity = it))
            },
            valueRange = 0f..100f
        )

        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            Text("Bordure irisée")
            Switch(
                checked = config.glass.iridescent,
                onCheckedChange = {
                    config = config.copy(glass = config.glass.copy(iridescent = it))
                }
            )
        }

        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            Text("Numéros de semaine (ISO 8601)")
            Switch(
                checked = config.calendar.weekNumbers.enabled,
                onCheckedChange = {
                    config = config.copy(
                        calendar = config.calendar.copy(
                            weekNumbers = config.calendar.weekNumbers.copy(enabled = it)
                        )
                    )
                }
            )
        }

        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            Text("Jours fériés français")
            Switch(
                checked = config.calendar.specialDays.showFrenchHolidays,
                onCheckedChange = {
                    config = config.copy(
                        calendar = config.calendar.copy(
                            specialDays = config.calendar.specialDays.copy(showFrenchHolidays = it)
                        )
                    )
                }
            )
        }

        Button(
            onClick = {
                ConfigStore.saveConfig(context, config)
                CalendarWidgetProvider.updateAllWidgets(context)
                feedback = "Widgets mis à jour sur l'écran d'accueil."
            },
            modifier = Modifier.fillMaxWidth()
        ) {
            Text("Appliquer aux widgets")
        }

        Spacer(modifier = Modifier.height(4.dp))
        Text(
            text = "Importer widget_config.json (depuis le visuel web)",
            style = MaterialTheme.typography.titleSmall
        )
        OutlinedTextField(
            value = jsonInput,
            onValueChange = { jsonInput = it },
            placeholder = { Text("Collez ici le contenu JSON exporté…") },
            modifier = Modifier
                .fillMaxWidth()
                .height(120.dp)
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
            modifier = Modifier.fillMaxWidth()
        ) {
            Text("Importer la configuration JSON")
        }

        feedback?.let {
            Text(text = it, style = MaterialTheme.typography.bodySmall)
        }
    }
}
