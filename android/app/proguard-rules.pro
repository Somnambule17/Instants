# Keep Kotlin serialization models for widget_config.json import/export
-keepattributes *Annotation*, InnerClasses
-dontnote kotlinx.serialization.AnnotationsKt
-keepclassmembers class kotlinx.serialization.json.** {
    *** Companion;
}
-keep,includedescriptorclasses class com.verrecal.app.model.**$$serializer { *; }
-keepclassmembers class com.verrecal.app.model.** {
    *** Companion;
}
