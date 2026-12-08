import { useState } from 'react';
import type { ClubBadge, KitColors } from '../types';
import type { ClubIdentityUpdate } from '../store/gameStore';
import { ClubBadgeSvg, KitPreviewSvg } from './ClubBadgeSvg';

interface ClubIdentityEditorProps {
  initial: ClubIdentityUpdate;
  submitLabel: string;
  onSubmit: (value: ClubIdentityUpdate) => void;
  secondaryAction?: {
    label: string;
    onClick: () => void;
  };
}

const COLOR_SWATCHES = [
  '#10b981',
  '#3b82f6',
  '#ef4444',
  '#f59e0b',
  '#8b5cf6',
  '#06b6d4',
  '#f97316',
  '#0f172a',
  '#f8fafc',
  '#eab308',
];

const SHAPES: Array<{ id: ClubBadge['shape']; label: string }> = [
  { id: 'shield', label: 'Escudo' },
  { id: 'crest', label: 'Brasão' },
  { id: 'circle', label: 'Circular' },
  { id: 'diamond', label: 'Losango' },
];

const PATTERNS: Array<{ id: ClubBadge['pattern']; label: string }> = [
  { id: 'solid', label: 'Sólido' },
  { id: 'stripes', label: 'Listras' },
  { id: 'halves', label: 'Bicolor' },
  { id: 'sash', label: 'Faixa Diagonal' },
];

export function ClubIdentityEditor({
  initial,
  submitLabel,
  onSubmit,
  secondaryAction,
}: ClubIdentityEditorProps) {
  const [name, setName] = useState(initial.name);
  const [shortName, setShortName] = useState(initial.shortName);
  const [badge, setBadge] = useState<ClubBadge>(initial.badge);
  const [homeKit, setHomeKit] = useState<KitColors>(initial.homeKit);
  const [awayKit, setAwayKit] = useState<KitColors>(initial.awayKit);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    onSubmit({
      name: name.trim() || 'Atlético Vambola',
      shortName: shortName.trim().toUpperCase().slice(0, 3) || 'VMB',
      badge,
      homeKit,
      awayKit,
    });
  };

  return (
    <form onSubmit={handleSave} className="space-y-5">
      {/* Preview em destaque */}
      <div className="flex flex-wrap items-center justify-around gap-4 rounded-xl border border-slate-800 bg-slate-950/70 p-4">
        <div className="flex items-center gap-4">
          <ClubBadgeSvg badge={badge} shortName={shortName || 'VMB'} size={84} />
          <div>
            <div className="text-lg font-bold text-white">
              {name.trim() || 'Seu Clube'}
            </div>
            <div className="text-xs font-semibold tracking-wider text-emerald-400">
              SIGLA: {(shortName.trim() || 'VMB').toUpperCase().slice(0, 3)}
            </div>
          </div>
        </div>
        <div className="flex items-center gap-4">
          <KitPreviewSvg kit={homeKit} label="Uniforme 1 (Casa)" />
          <KitPreviewSvg kit={awayKit} label="Uniforme 2 (Fora)" />
        </div>
      </div>

      {/* Nome e Sigla */}
      <div className="grid gap-3 sm:grid-cols-3">
        <label className="text-xs text-slate-400 sm:col-span-2">
          Nome do Clube
          <input
            type="text"
            maxLength={28}
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Ex.: Esporte Clube Vambola"
            className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-emerald-500 focus:outline-none"
          />
        </label>
        <label className="text-xs text-slate-400">
          Sigla (3 letras)
          <input
            type="text"
            maxLength={3}
            value={shortName}
            onChange={(e) => setShortName(e.target.value.toUpperCase())}
            placeholder="VMB"
            className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm font-bold uppercase tracking-widest text-white focus:border-emerald-500 focus:outline-none"
          />
        </label>
      </div>

      {/* Formato e Padrão do Escudo */}
      <div className="grid gap-4 md:grid-cols-2">
        <div>
          <span className="text-xs font-medium text-slate-400">Formato do Escudo</span>
          <div className="mt-1.5 grid grid-cols-2 gap-2">
            {SHAPES.map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => setBadge((b) => ({ ...b, shape: s.id }))}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                  badge.shape === s.id
                    ? 'bg-emerald-500 text-slate-950'
                    : 'border border-slate-700 bg-slate-900 text-slate-300 hover:border-slate-500'
                }`}
              >
                {s.label}
              </button>
            ))}
          </div>
        </div>

        <div>
          <span className="text-xs font-medium text-slate-400">Estilo do Escudo</span>
          <div className="mt-1.5 grid grid-cols-2 gap-2">
            {PATTERNS.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => setBadge((b) => ({ ...b, pattern: p.id }))}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                  badge.pattern === p.id
                    ? 'bg-emerald-500 text-slate-950'
                    : 'border border-slate-700 bg-slate-900 text-slate-300 hover:border-slate-500'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Paleta do Escudo + Sincronizar Uniformes */}
      <div className="grid gap-4 md:grid-cols-3">
        {(
          [
            { key: 'primaryColor', label: 'Cor Primária' },
            { key: 'secondaryColor', label: 'Cor Secundária' },
            { key: 'accentColor', label: 'Borda / Detalhe' },
          ] as const
        ).map(({ key, label }) => (
          <div key={key} className="rounded-lg border border-slate-800 bg-slate-900/60 p-3">
            <div className="mb-2 flex items-center justify-between text-xs text-slate-300">
              <span>{label}</span>
              <input
                type="color"
                value={badge[key]}
                onChange={(e) => {
                  const val = e.target.value;
                  setBadge((b) => ({ ...b, [key]: val }));
                  if (key === 'primaryColor') {
                    setHomeKit((k) => ({ ...k, primary: val }));
                    setAwayKit((k) => ({ ...k, secondary: val, shorts: val }));
                  } else if (key === 'secondaryColor') {
                    setHomeKit((k) => ({ ...k, secondary: val, shorts: val }));
                    setAwayKit((k) => ({ ...k, primary: val }));
                  }
                }}
                className="h-5 w-7 cursor-pointer rounded border-0 bg-transparent"
              />
            </div>
            <div className="flex flex-wrap gap-1.5">
              {COLOR_SWATCHES.map((swatch) => (
                <button
                  key={swatch}
                  type="button"
                  onClick={() => {
                    setBadge((b) => ({ ...b, [key]: swatch }));
                    if (key === 'primaryColor') {
                      setHomeKit((k) => ({ ...k, primary: swatch }));
                      setAwayKit((k) => ({ ...k, secondary: swatch, shorts: swatch }));
                    } else if (key === 'secondaryColor') {
                      setHomeKit((k) => ({ ...k, secondary: swatch, shorts: swatch }));
                      setAwayKit((k) => ({ ...k, primary: swatch }));
                    }
                  }}
                  className={`h-5 w-5 rounded-full border transition ${
                    badge[key].toLowerCase() === swatch.toLowerCase()
                      ? 'scale-110 border-white ring-2 ring-emerald-400'
                      : 'border-slate-600'
                  }`}
                  style={{ backgroundColor: swatch }}
                  title={swatch}
                />
              ))}
            </div>
          </div>
        ))}
      </div>

      {/* Ajuste fino dos uniformes */}
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="flex items-center justify-between rounded-lg border border-slate-800 bg-slate-900/50 px-3 py-2 text-xs">
          <span className="font-medium text-slate-300">Uniforme 1 (Casa)</span>
          <div className="flex items-center gap-2">
            <label className="flex items-center gap-1 text-slate-400">
              Camisa
              <input
                type="color"
                value={homeKit.primary}
                onChange={(e) => setHomeKit((k) => ({ ...k, primary: e.target.value }))}
                className="h-5 w-6 cursor-pointer bg-transparent"
              />
            </label>
            <label className="flex items-center gap-1 text-slate-400">
              Calção
              <input
                type="color"
                value={homeKit.shorts}
                onChange={(e) => setHomeKit((k) => ({ ...k, shorts: e.target.value }))}
                className="h-5 w-6 cursor-pointer bg-transparent"
              />
            </label>
          </div>
        </div>

        <div className="flex items-center justify-between rounded-lg border border-slate-800 bg-slate-900/50 px-3 py-2 text-xs">
          <span className="font-medium text-slate-300">Uniforme 2 (Fora)</span>
          <div className="flex items-center gap-2">
            <label className="flex items-center gap-1 text-slate-400">
              Camisa
              <input
                type="color"
                value={awayKit.primary}
                onChange={(e) => setAwayKit((k) => ({ ...k, primary: e.target.value }))}
                className="h-5 w-6 cursor-pointer bg-transparent"
              />
            </label>
            <label className="flex items-center gap-1 text-slate-400">
              Calção
              <input
                type="color"
                value={awayKit.shorts}
                onChange={(e) => setAwayKit((k) => ({ ...k, shorts: e.target.value }))}
                className="h-5 w-6 cursor-pointer bg-transparent"
              />
            </label>
          </div>
        </div>
      </div>

      {/* Ações */}
      <div className="flex flex-wrap items-center justify-end gap-2 pt-2">
        {secondaryAction && (
          <button
            type="button"
            onClick={secondaryAction.onClick}
            className="rounded-lg border border-slate-700 bg-slate-800 px-4 py-2 text-xs font-semibold text-slate-300 transition hover:bg-slate-700 hover:text-white"
          >
            {secondaryAction.label}
          </button>
        )}
        <button
          type="submit"
          className="rounded-lg bg-emerald-500 px-5 py-2 text-xs font-bold text-slate-950 transition hover:bg-emerald-400"
        >
          {submitLabel}
        </button>
      </div>
    </form>
  );
}
