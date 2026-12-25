import { useEffect } from 'react';
import confetti from 'canvas-confetti';
import { Crown, RotateCcw, Trophy } from 'lucide-react';
import type { GameState } from '../types/game';
import { AvatarBadge } from './AvatarBadge';

interface FinishedScreenProps {
  gameState: GameState;
  isHost: boolean;
  onPlayAgain: () => void;
}

export function FinishedScreen({ gameState, isHost, onPlayAgain }: FinishedScreenProps) {
  const ranked = [...gameState.players].sort((a, b) => b.score - a.score);
  const champion = ranked[0];

  useEffect(() => {
    confetti({
      particleCount: 90,
      spread: 75,
      origin: { y: 0.6 },
    });
  }, []);

  return (
    <div className="min-h-screen flex flex-col items-center justify-center px-4 py-10">
      <div className="w-full max-w-2xl space-y-6">
        {/* Champion Hero */}
        <div className="bg-gradient-to-b from-amber-500/20 via-[#151824] to-[#151824] border border-amber-400/35 rounded-3xl p-8 text-center shadow-2xl space-y-4">
          <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-amber-400 text-slate-950 text-xs font-extrabold uppercase tracking-wider">
            <Trophy className="w-3.5 h-3.5" />
            Fim de Jogo • {gameState.config.totalRounds} Rodadas
          </div>

          {champion && (
            <div className="space-y-3 pt-2">
              <div className="relative inline-flex justify-center">
                <AvatarBadge avatarId={champion.avatarId} size="xl" />
                <span className="absolute -top-3 -right-3 bg-amber-400 text-slate-950 rounded-full p-1.5 shadow-lg">
                  <Crown className="w-5 h-5" />
                </span>
              </div>
              <h1 className="font-display text-3xl sm:text-4xl font-bold text-white">
                {champion.nick} venceu!
              </h1>
              <p className="text-amber-300 font-bold text-xl">{champion.score} pontos</p>
            </div>
          )}
        </div>

        {/* Full Ranking */}
        <div className="bg-[#151824]/90 border border-white/10 rounded-3xl p-6 space-y-3">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-3">
            Ranking Final
          </h2>

          {ranked.map((p, idx) => (
            <div
              key={p.id}
              className={`flex items-center justify-between p-4 rounded-2xl border ${
                idx === 0
                  ? 'bg-amber-400/10 border-amber-400/30'
                  : 'bg-black/30 border-white/5'
              }`}
            >
              <div className="flex items-center gap-3.5 min-w-0">
                <span
                  className={`w-7 h-7 rounded-xl flex items-center justify-center font-extrabold text-sm shrink-0 ${
                    idx === 0
                      ? 'bg-amber-400 text-slate-950'
                      : idx === 1
                      ? 'bg-slate-300 text-slate-950'
                      : idx === 2
                      ? 'bg-orange-400/80 text-slate-950'
                      : 'bg-white/5 text-slate-400'
                  }`}
                >
                  {idx + 1}º
                </span>
                <AvatarBadge avatarId={p.avatarId} size="md" isHost={p.isHost} />
                <div className="min-w-0">
                  <p className="font-bold text-white truncate">{p.nick}</p>
                  <p className="text-xs text-slate-400">
                    {p.stats.votesReceived} enganações • {p.stats.correctGuesses} acertos •{' '}
                    {p.stats.bonusWins} bônus
                  </p>
                </div>
              </div>

              <span className="text-lg font-extrabold text-amber-400 shrink-0 ml-3">
                {p.score} pts
              </span>
            </div>
          ))}
        </div>

        {isHost ? (
          <button
            type="button"
            onClick={onPlayAgain}
            className="w-full py-4 rounded-2xl bg-gradient-to-r from-amber-400 to-orange-400 hover:from-amber-300 hover:to-orange-300 text-slate-950 font-bold text-base shadow-lg flex items-center justify-center gap-2 transition-all cursor-pointer"
          >
            <RotateCcw className="w-5 h-5" />
            Jogar Novamente (Voltar à Sala)
          </button>
        ) : (
          <div className="text-center text-sm text-slate-400">
            Aguardando o host iniciar uma nova partida...
          </div>
        )}
      </div>
    </div>
  );
}
