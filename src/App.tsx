import { useState } from 'react';
import {
  Building2,
  Dumbbell,
  Infinity as InfinityIcon,
  Palette,
  Swords,
  Users,
  Volume2,
  VolumeX,
  Wallet,
} from 'lucide-react';
import { useGameStore } from './store/gameStore';
import { matchAudio } from './audio/matchAudio';
import { ClubBadgeSvg } from './components/ClubBadgeSvg';
import { OnboardingModal } from './components/OnboardingModal';
import { ComplexPage } from './pages/ComplexPage';
import { SquadPage } from './pages/SquadPage';
import { TrainingPage } from './pages/TrainingPage';
import { FinancePage } from './pages/FinancePage';
import { MatchPage } from './pages/MatchPage';
import { ClubSettingsPage } from './pages/ClubSettingsPage';

type TabId = 'complex' | 'squad' | 'training' | 'finance' | 'match' | 'club';

const NAV_TABS: Array<{ id: TabId; label: string; icon: typeof Building2 }> = [
  { id: 'complex', label: 'Complexo', icon: Building2 },
  { id: 'squad', label: 'Elenco & Tática', icon: Users },
  { id: 'training', label: 'Treino & DM', icon: Dumbbell },
  { id: 'finance', label: 'Finanças', icon: Wallet },
  { id: 'match', label: 'Jogar / Lab', icon: Swords },
  { id: 'club', label: 'Clube & Save', icon: Palette },
];

export function App() {
  const club = useGameStore((s) => s.club);
  const round = useGameStore((s) => s.round);
  const hasCompletedOnboarding = useGameStore((s) => s.hasCompletedOnboarding);
  const infiniteMoney = useGameStore((s) => s.infiniteMoney);
  const toggleInfiniteMoney = useGameStore((s) => s.toggleInfiniteMoney);

  const [activeTab, setActiveTab] = useState<TabId>('complex');
  const [muted, setMuted] = useState<boolean>(false);

  const handleToggleMute = () => {
    const nextMuted = !muted;
    setMuted(nextMuted);
    matchAudio.setMuted(nextMuted);
    if (!nextMuted) {
      matchAudio.playClick();
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      {!hasCompletedOnboarding && <OnboardingModal />}

      {/* Barra Superior */}
      <header className="sticky top-0 z-30 border-b border-slate-800/80 bg-slate-900/85 backdrop-blur">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3">
          {/* Identidade do Clube */}
          <div className="flex items-center gap-3">
            <ClubBadgeSvg badge={club.badge} shortName={club.shortName} size={42} />
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-base font-black tracking-tight text-white">
                  {club.name}
                </h1>
                <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold text-emerald-300 ring-1 ring-emerald-500/30">
                  VAMBOLA • Rodada {round}
                </span>
              </div>
              <div className="flex items-center gap-3 text-xs text-slate-400">
                <span>
                  Caixa:{' '}
                  {infiniteMoney ? (
                    <strong className="text-amber-300">∞ Infinito</strong>
                  ) : (
                    <strong className={club.funds >= 0 ? 'text-emerald-300' : 'text-rose-400'}>
                      R$ {club.funds.toLocaleString('pt-BR')}
                    </strong>
                  )}
                </span>
                <span>
                  Entrosamento: <strong className="text-violet-300">{club.chemistry}</strong>
                </span>
              </div>
            </div>
          </div>

          {/* Controles rápidos */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                matchAudio.playClick();
                toggleInfiniteMoney();
              }}
              title="Alternar modo dinheiro infinito para testes"
              className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-bold transition ${
                infiniteMoney
                  ? 'border-amber-400/60 bg-amber-500/20 text-amber-300'
                  : 'border-slate-700 bg-slate-800/80 text-slate-300 hover:border-amber-400/50'
              }`}
            >
              <InfinityIcon className="h-4 w-4" />
              {infiniteMoney ? 'Infinito ON' : 'Infinito OFF'}
            </button>

            <button
              type="button"
              onClick={handleToggleMute}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800/80 px-3 py-1.5 text-xs font-medium text-slate-200 transition hover:border-emerald-500/50 hover:text-white"
            >
              {muted ? (
                <VolumeX className="h-4 w-4 text-rose-400" />
              ) : (
                <Volume2 className="h-4 w-4 text-emerald-400" />
              )}
              {muted ? 'Mudo' : 'Áudio'}
            </button>
          </div>
        </div>

        {/* Navegação de Abas */}
        <nav className="mx-auto flex max-w-7xl flex-wrap gap-1 px-4 pb-2.5">
          {NAV_TABS.map(({ id, label, icon: Icon }) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => {
                  matchAudio.playClick();
                  setActiveTab(id);
                }}
                className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-bold transition ${
                  active
                    ? 'bg-emerald-500 text-slate-950 shadow-sm'
                    : 'text-slate-400 hover:bg-slate-800/80 hover:text-white'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {label}
              </button>
            );
          })}
        </nav>
      </header>

      {/* Conteúdo da Aba Ativa */}
      <main className="mx-auto max-w-7xl px-4 py-5">
        {activeTab === 'complex' && <ComplexPage />}
        {activeTab === 'squad' && <SquadPage />}
        {activeTab === 'training' && <TrainingPage />}
        {activeTab === 'finance' && <FinancePage />}
        {activeTab === 'match' && <MatchPage />}
        {activeTab === 'club' && <ClubSettingsPage />}
      </main>
    </div>
  );
}

export default App;
