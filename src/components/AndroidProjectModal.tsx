import React, { useState } from 'react';
import { X, Download, Copy, Check, FolderGit2, Smartphone } from 'lucide-react';
import { WidgetConfig } from '../types/widgetConfig';

interface AndroidProjectModalProps {
  open: boolean;
  onClose: () => void;
  config: WidgetConfig;
  onExportJson: () => void;
}

export const AndroidProjectModal: React.FC<AndroidProjectModalProps> = ({
  open,
  onClose,
  config,
  onExportJson,
}) => {
  const [copied, setCopied] = useState(false);

  if (!open) return null;

  const copyConfigJson = async () => {
    try {
      await navigator.clipboard.writeText(JSON.stringify(config, null, 2));
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback ignored inside restricted clipboard contexts
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/45 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl bg-white rounded-2xl border border-slate-200 shadow-2xl overflow-hidden flex flex-col max-h-[86vh]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
          <div className="min-w-0">
            <h2 className="font-display text-base font-semibold text-slate-900">
              Projet Android & compilation APK via GitHub Actions
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Le projet Kotlin natif et le workflow CI sont déjà intégrés dans ce dépôt.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer"
            className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition-colors shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 overflow-y-auto space-y-5 text-sm text-slate-700 inspector-scroll">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5">
              <div className="flex items-center gap-2 text-xs font-semibold text-slate-900">
                <Smartphone className="w-4 h-4 text-slate-700" />
                Application native Android
              </div>
              <p className="text-xs text-slate-600 leading-relaxed">
                Dossier <span className="font-mono text-slate-800">android/</span> (Kotlin, Jetpack Compose, Material 3,
                AppWidgetProvider + rendu de fond Liquid Glass en Canvas haute densité, CalendarContract et jours fériés
                français ISO 8601).
              </p>
            </div>
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5">
              <div className="flex items-center gap-2 text-xs font-semibold text-slate-900">
                <FolderGit2 className="w-4 h-4 text-slate-700" />
                Compilation automatique
              </div>
              <p className="text-xs text-slate-600 leading-relaxed">
                Workflow <span className="font-mono text-slate-800">.github/workflows/build-apk.yml</span> : à chaque push
                sur GitHub, Gradle compile automatiquement <span className="font-mono text-slate-800">app-debug.apk</span>{' '}
                en téléchargement direct.
              </p>
            </div>
          </div>

          <div className="space-y-2.5">
            <h3 className="text-xs font-semibold text-slate-900">Étapes pour récupérer votre APK</h3>
            <ol className="space-y-2 text-xs text-slate-600 list-decimal list-inside leading-relaxed">
              <li>
                Ouvrez le panneau <strong className="text-slate-900">GitHub</strong> dans AI Studio pour envoyer ce projet
                vers votre dépôt GitHub.
              </li>
              <li>
                Sur GitHub, ouvrez l’onglet <strong className="text-slate-900">Actions</strong> puis sélectionnez le
                workflow <span className="font-mono text-slate-800">Build Android APK</span>.
              </li>
              <li>
                Une fois la compilation terminée, téléchargez l’artefact{' '}
                <span className="font-mono text-slate-800">verrecal-debug-apk</span>, décompressez-le et installez le
                fichier <span className="font-mono text-slate-800">.apk</span> sur votre téléphone Android.
              </li>
              <li>
                Pour appliquer exactement les réglages de cet aperçu web dans l’application, exportez{' '}
                <span className="font-mono text-slate-800">widget_config.json</span> ci-dessous puis importez-le depuis
                l’écran principal de l’application VerreCal.
              </li>
            </ol>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-xs font-semibold text-slate-900">Configuration JSON du widget actif</h3>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={copyConfigJson}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                  {copied ? 'Copié' : 'Copier'}
                </button>
                <button
                  type="button"
                  onClick={onExportJson}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-slate-900 text-white text-xs font-medium hover:bg-slate-800"
                >
                  <Download className="w-3.5 h-3.5" />
                  Télécharger
                </button>
              </div>
            </div>
            <pre className="p-3 rounded-xl bg-slate-950 text-slate-200 font-mono text-[11px] leading-relaxed max-h-44 overflow-auto">
              {JSON.stringify(config, null, 2)}
            </pre>
          </div>

          <p className="text-[11px] text-slate-500 leading-relaxed">
            Note technique sur Liquid Glass : Android n’expose pas encore un flou dynamique universel du fond d’écran sur
            tous les launchers pour les widgets tiers. L’application utilise donc un rendu hybride (flou natif lorsque le
            système le permet + simulation verre réaliste, reflets spéculaires et bordure irisée).
          </p>
        </div>
      </div>
    </div>
  );
};
