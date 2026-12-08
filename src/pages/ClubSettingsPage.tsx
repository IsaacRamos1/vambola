import { useRef, useState } from 'react';
import { Download, RotateCcw, Upload } from 'lucide-react';
import { useGameStore } from '../store/gameStore';
import { ClubIdentityEditor } from '../components/ClubIdentityEditor';
import { matchAudio } from '../audio/matchAudio';

export function ClubSettingsPage() {
  const club = useGameStore((s) => s.club);
  const updateClubIdentity = useGameStore((s) => s.updateClubIdentity);
  const exportSaveJson = useGameStore((s) => s.exportSaveJson);
  const importSaveJson = useGameStore((s) => s.importSaveJson);
  const resetCareer = useGameStore((s) => s.resetCareer);

  const [feedback, setFeedback] = useState<{ ok: boolean; message: string } | null>(
    null,
  );
  const [confirmReset, setConfirmReset] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleExport = () => {
    matchAudio.playClick();
    const json = exportSaveJson();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `vambola-save-${club.shortName.toLowerCase()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setFeedback({ ok: true, message: 'Save exportado em JSON com sucesso!' });
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const res = importSaveJson(text);
    setFeedback(res);
    if (res.ok) matchAudio.playGoal();
    else matchAudio.playCard();
    e.target.value = '';
  };

  return (
    <div className="space-y-5">
      {feedback && (
        <div
          className={`rounded-xl px-4 py-3 text-xs font-semibold ${
            feedback.ok
              ? 'bg-emerald-500/15 text-emerald-300 ring-1 ring-emerald-500/30'
              : 'bg-rose-500/15 text-rose-300 ring-1 ring-rose-500/30'
          }`}
        >
          {feedback.message}
        </div>
      )}

      {/* Identidade Visual do Clube */}
      <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-5">
        <h2 className="mb-1 text-base font-bold text-white">Identidade do Clube</h2>
        <p className="mb-4 text-xs text-slate-400">
          Personalize nome, sigla, escudo e uniformes do seu time a qualquer momento.
        </p>

        <ClubIdentityEditor
          initial={{
            name: club.name,
            shortName: club.shortName,
            badge: club.badge,
            homeKit: club.homeKit,
            awayKit: club.awayKit,
          }}
          submitLabel="Salvar Identidade"
          onSubmit={(identity) => {
            matchAudio.playClick();
            updateClubIdentity(identity);
            setFeedback({ ok: true, message: 'Identidade do clube atualizada!' });
          }}
        />
      </div>

      {/* Persistência & Backup JSON */}
      <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-5">
        <h2 className="text-base font-bold text-white">Save Local & Backup (JSON)</h2>
        <p className="mt-1 text-xs text-slate-400">
          Seu progresso é salvo automaticamente no navegador (<code className="text-slate-300">localStorage</code>). Você também pode exportar ou importar seu clube em JSON.
        </p>

        <div className="mt-4 flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={handleExport}
            className="inline-flex items-center gap-2 rounded-lg bg-emerald-500/15 px-4 py-2 text-xs font-bold text-emerald-300 ring-1 ring-emerald-500/30 transition hover:bg-emerald-500/25"
          >
            <Download className="h-4 w-4" />
            Exportar Save (.json)
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-700 bg-slate-800 px-4 py-2 text-xs font-bold text-slate-200 transition hover:bg-slate-700"
          >
            <Upload className="h-4 w-4" />
            Importar Save (.json)
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json,.json"
            onChange={handleImportFile}
            className="hidden"
          />

          {!confirmReset ? (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="ml-auto inline-flex items-center gap-2 rounded-lg border border-rose-500/30 bg-rose-500/10 px-4 py-2 text-xs font-bold text-rose-300 transition hover:bg-rose-500/20"
            >
              <RotateCcw className="h-4 w-4" />
              Reiniciar Carreira
            </button>
          ) : (
            <div className="ml-auto flex items-center gap-2 rounded-lg border border-rose-500/40 bg-rose-500/15 px-3 py-1.5 text-xs">
              <span className="font-semibold text-rose-200">Apagar save atual?</span>
              <button
                type="button"
                onClick={() => {
                  matchAudio.playCard();
                  resetCareer();
                  setConfirmReset(false);
                }}
                className="rounded bg-rose-500 px-2.5 py-1 font-bold text-white hover:bg-rose-400"
              >
                Confirmar
              </button>
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="rounded bg-slate-800 px-2.5 py-1 text-slate-300 hover:bg-slate-700"
              >
                Cancelar
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
