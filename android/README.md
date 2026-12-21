# VerreCal — Projet Android & compilation APK

Ce dossier contient l'application Android native Kotlin correspondante au studio web **VerreCal**.

## Compiler automatiquement l'APK via GitHub Actions

1. Poussez ce dépôt sur GitHub (via le bouton **GitHub** dans AI Studio).
2. Ouvrez l'onglet **Actions** sur votre dépôt GitHub.
3. Le workflow **Build Android APK** (`.github/workflows/build-apk.yml`) compile automatiquement l'application avec JDK 17, Android SDK API 35 et Gradle 8.10.2.
4. Téléchargez l'artefact **`verrecal-debug-apk`** puis installez `app-debug.apk` sur votre appareil Android.
5. *(Optionnel)* Créez un tag Git (`v0.1.0`, `v0.2.0`...) pour publier automatiquement l'APK dans **Releases**.

## Synchroniser un réglage depuis le visuel Web

1. Dans le studio web VerreCal, cliquez sur **Projet Android & APK** puis **Télécharger** (ou copiez le JSON dans **Modèles → Exporter JSON**).
2. Dans l'application Android VerreCal, collez ce JSON dans la zone **Importer widget_config.json** et appuyez sur **Importer la configuration JSON**.
3. Tous les widgets placés sur l'écran d'accueil se mettent à jour immédiatement.

## Structure Android

- `app/src/main/java/com/verrecal/app/model/WidgetConfig.kt` — Modèle JSON identique au studio web.
- `app/src/main/java/com/verrecal/app/data/FrenchCalendarUtils.kt` — Numéros de semaine ISO 8601 et jours fériés français.
- `app/src/main/java/com/verrecal/app/data/CalendarRepository.kt` — Lecture des agendas via `CalendarContract`.
- `app/src/main/java/com/verrecal/app/widget/GlassWidgetRenderer.kt` — Rendu Canvas haute densité Liquid Glass.
- `app/src/main/java/com/verrecal/app/widget/CalendarWidgetProvider.kt` — Gestion des widgets, redimensionnement et navigation.
- `app/src/main/java/com/verrecal/app/MainActivity.kt` — Éditeur Android Material 3 + import JSON.
