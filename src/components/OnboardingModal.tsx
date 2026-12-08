import { Shield } from 'lucide-react';
import { useGameStore } from '../store/gameStore';
import { matchAudio } from '../audio/matchAudio';
import { ClubIdentityEditor } from './ClubIdentityEditor';

export function OnboardingModal() {
  const club = useGameStore((s) => s.club);
  const completeOnboarding = useGameStore((s) => s.completeOnboarding);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-950/90 p-4 backdrop-blur-sm">
      <div className="my-auto w-full max-w-2xl rounded-2xl border border-slate-800 bg-slate-900 p-6 shadow-2xl">
        <div className="mb-5 flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-400 ring-1 ring-emerald-500/30">
            <Shield className="h-6 w-6" />
          </div>
          <div>
            <h2 className="text-xl font-black tracking-tight text-white">
              Bem-vindo ao Vambola!
            </h2>
            <p className="text-xs text-slate-400">
              Crie a identidade do seu clube para assumir o complexo esportivo, finanças e táticas.
            </p>
          </div>
        </div>

        <ClubIdentityEditor
          initial={{
            name: club.name,
            shortName: club.shortName,
            badge: club.badge,
            homeKit: club.homeKit,
            awayKit: club.awayKit,
          }}
          submitLabel="Fundar Clube e Entrar"
          onSubmit={(identity) => {
            matchAudio.playWhistle('kickoff');
            completeOnboarding(identity);
          }}
          secondaryAction={{
            label: 'Usar Clube Padrão',
            onClick: () => {
              matchAudio.playClick();
              completeOnboarding();
            },
          }}
        />
      </div>
    </div>
  );
}
