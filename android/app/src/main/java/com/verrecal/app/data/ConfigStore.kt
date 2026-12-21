package com.verrecal.app.data

import android.content.Context
import com.verrecal.app.model.WidgetConfig
import kotlinx.serialization.encodeToString
import kotlinx.serialization.json.Json

object ConfigStore {
    private const val PREFS = "verrecal_prefs"
    private const val KEY_GLOBAL_CONFIG = "global_widget_config"
    private const val KEY_OFFSET_PREFIX = "month_offset_"

    val json = Json {
        ignoreUnknownKeys = true
        encodeDefaults = true
        prettyPrint = true
    }

    fun loadConfig(context: Context): WidgetConfig {
        val raw = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
            .getString(KEY_GLOBAL_CONFIG, null) ?: return WidgetConfig()
        return runCatching { json.decodeFromString<WidgetConfig>(raw) }
            .getOrDefault(WidgetConfig())
    }

    fun saveConfig(context: Context, config: WidgetConfig) {
        val encoded = json.encodeToString(config)
        context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
            .edit()
            .putString(KEY_GLOBAL_CONFIG, encoded)
            .apply()
    }

    fun importJson(context: Context, jsonText: String): Result<WidgetConfig> {
        return runCatching {
            val decoded = json.decodeFromString<WidgetConfig>(jsonText)
            saveConfig(context, decoded)
            decoded
        }
    }

    fun getMonthOffset(context: Context, widgetId: Int): Int {
        return context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
            .getInt("$KEY_OFFSET_PREFIX$widgetId", 0)
    }

    fun setMonthOffset(context: Context, widgetId: Int, offset: Int) {
        context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
            .edit()
            .putInt("$KEY_OFFSET_PREFIX$widgetId", offset)
            .apply()
    }
}
