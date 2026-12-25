import { useState } from 'react';
import { Check, Copy, Play, Settings2, Users, Clock, Layers } from 'lucide-react';
import type { GameConfig, GameState } from '../types/game';
import { AvatarBadge } from './AvatarBadge';

interface LobbyScreenProps {
  gameState: GameState;
  isHost: boolean;
  onUpdateConfig: (config: GameConfig) => void;
  onStartGame: () => void;
}

export function LobbyScreen({
  gameState,
  isHost,
  onUpdateConfig,
  onStartGame,
}: LobbyScreenProps) {
  const [copied, setCopied] = useState(false);

  const shareUrl = `${window.location.origin}${window.location.pathname}?sala=${gameState.roomId}`;
  const connectedCount = gameState.players.filter((p) => p.connected).length;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      // Fallback
    }
  };

  return (
    <div className="min-h-screen flex flex-col items-center justify-center px-4 py-10">
      <div className="w-full max-w-3xl space-y-6">
        {/* Top bar */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-amber-400">
              Sala de Espera
            </p>
            <h1 className="font-display text-3xl font-bold text-white">
              Verbo <span className="text-amber-400 italic">Oculto</span>
            </h1>
          </div>

          <div className="inline-flex items-center gap-2 px-4 py-2 rounded-2xl bg-[#151824] border border-white/10">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
            <span className="text-xs text-slate-400">Código:</span>
            <span className="font-mono text-sm font-bold text-white">{gameState.roomId}</span>
          </div>
        </div>

        {/* Shareable Link Box */}
        <div className="bg-gradient-to-br from-amber-500/15 via-[#151824] to-[#151824] border border-amber-400/25 rounded-3xl p-5 sm:p-6 shadow-xl space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-amber-200">
              Link direto da sua sala
            </h2>
            <span className="text-xs text-slate-400">
              Envie para seus amigos entrarem direto
            </span>
          </div>

          <div className="flex flex-col sm:flex-row gap-2.5">
            <input
              type="text"
              readOnly
              value={shareUrl}
              onClick={(e) => (e.target as HTMLInputElement).select()}
              className="flex-1 px-4 py-3 rounded-xl bg-black/40 border border-white/10 text-slate-200 font-mono text-xs sm:text-sm focus:outline-none"
            />
            <button
              type="button"
              onClick={handleCopy}
              className="px-5 py-3 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-sm flex items-center justify-center gap-2 transition-all cursor-pointer shrink-0"
            >
              {copied ? (
                <>
                  <Check className="w-4 h-4" />
                  Link Copiado!
                </>
              ) : (
                <>
                  <Copy className="w-4 h-4" />
                  Copiar Link
                </>
              )}
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-5 gap-6">
          {/* Players List */}
          <div className="md:col-span-3 bg-[#151824]/90 border border-white/10 rounded-3xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Users className="w-5 h-5 text-amber-400" />
                <h2 className="font-bold text-white">Jogadores ({connectedCount})</h2>
              </div>
              {connectedCount < 2 && (
                <span className="text-xs text-amber-300/80">
                  Mínimo 2 para começar
                </span>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {gameState.players.map((p) => (
                <div
                  key={p.id}
                  className="flex items-center gap-3 p-3 rounded-2xl bg-black/30 border border-white/5"
                >
                  <AvatarBadge
                    avatarId={p.avatarId}
                    size="md"
                    isHost={p.isHost}
                    disconnected={!p.connected}
                  />
                  <div className="min-w-0">
                    <p className="font-semibold text-white truncate">{p.nick}</p>
                    <p className="text-xs text-slate-400">
                      {p.isHost ? 'Host da sala' : p.connected ? 'Pronto' : 'Reconectando...'}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Host Config */}
          <div className="md:col-span-2 bg-[#151824]/90 border border-white/10 rounded-3xl p-6 flex flex-col justify-between space-y-6">
            <div className="space-y-5">
              <div className="flex items-center gap-2">
                <Settings2 className="w-5 h-5 text-amber-400" />
                <h2 className="font-bold text-white">Configurações</h2>
              </div>

              <div className="space-y-2">
                <label className="flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-slate-400">
                  <span className="flex items-center gap-1.5">
                    <Layers className="w-3.5 h-3.5" /> Rodadas
                  </span>
                  <span className="text-amber-300 font-bold text-sm">
                    {gameState.config.totalRounds}
                  </span>
                </label>
                {isHost ? (
                  <input
                    type="range"
                    min={1}
                    max={20}
                    value={gameState.config.totalRounds}
                    onChange={(e) =>
                      onUpdateConfig({
                        ...gameState.config,
                        totalRounds: Number(e.target.value),
                      })
                    }
                    className="w-full accent-amber-400 cursor-pointer"
                  />
                ) : (
                  <p className="text-sm text-slate-300">
                    {gameState.config.totalRounds} rodadas definidas pelo host
                  </p>
                )}
              </div>

              <div className="space-y-2">
                <label className="flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-slate-400">
                  <span className="flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5" /> Tempo de resposta
                  </span>
                  <span className="text-amber-300 font-bold text-sm">
                    {gameState.config.answerTimeSeconds}s
                  </span>
                </label>
                {isHost ? (
                  <div className="grid grid-cols-3 gap-1.5">
                    {[45, 60, 90, 120, 150, 180].map((sec) => (
                      <button
                        key={sec}
                        type="button"
                        onClick={() =>
                          onUpdateConfig({
                            ...gameState.config,
                            answerTimeSeconds: sec,
                          })
                        }
                        className={`py-1.5 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                          gameState.config.answerTimeSeconds === sec
                            ? 'bg-amber-400 text-slate-950'
                            : 'bg-black/30 text-slate-300 hover:bg-white/10'
                        }`}
                      >
                        {sec}s
                      </button>
                    ))}
                  </div>
                ) : (
                  <p className="text-sm text-slate-300">
                    {gameState.config.answerTimeSeconds} segundos por palavra
                  </p>
                )}
              </div>
            </div>

            {isHost ? (
              <button
                type="button"
                disabled={connectedCount < 2}
                onClick={onStartGame}
                className="w-full py-3.5 px-5 rounded-2xl bg-gradient-to-r from-emerald-400 to-teal-400 hover:from-emerald-300 hover:to-teal-300 disabled:opacity-40 disabled:cursor-not-allowed text-slate-950 font-bold text-base shadow-lg shadow-emerald-500/20 flex items-center justify-center gap-2 transition-all cursor-pointer"
              >
                <Play className="w-5 h-5 fill-current" />
                Iniciar Partida
              </button>
            ) : (
              <div className="p-3.5 rounded-2xl bg-black/30 border border-white/5 text-center text-xs text-slate-400">
                Aguardando o host iniciar a partida...
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
