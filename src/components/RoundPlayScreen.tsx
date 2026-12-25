import { useEffect, useState } from 'react';
import {
  Award,
  CheckCircle2,
  Clock,
  Crown,
  Send,
  Sparkles,
  Trophy,
  Vote,
  ArrowRight,
  SkipForward,
} from 'lucide-react';
import type { GameState, Player } from '../types/game';
import { AvatarBadge } from './AvatarBadge';

interface RoundPlayScreenProps {
  gameState: GameState;
  playerId: string;
  isHost: boolean;
  mySubmission: string;
  myVote: string | null;
  myBonusVote: string | null;
  onSubmitDefinition: (text: string) => void;
  onForceEndWriting: () => void;
  onCastVote: (optionId: string) => void;
  onForceEndVoting: () => void;
  onStartBonusVote: () => void;
  onCastBonusVote: (targetId: string) => void;
  onForceEndBonusVote: () => void;
  onNextRound: () => void;
}

export function RoundPlayScreen({
  gameState,
  playerId,
  isHost,
  mySubmission,
  myVote,
  myBonusVote,
  onSubmitDefinition,
  onForceEndWriting,
  onCastVote,
  onForceEndVoting,
  onStartBonusVote,
  onCastBonusVote,
  onForceEndBonusVote,
  onNextRound,
}: RoundPlayScreenProps) {
  const round = gameState.round!;
  const [draft, setDraft] = useState(mySubmission);
  const [secondsLeft, setSecondsLeft] = useState<number>(gameState.config.answerTimeSeconds);
  const [showScoreboard, setShowScoreboard] = useState(false);

  useEffect(() => {
    setDraft(mySubmission);
  }, [mySubmission, round.roundNumber]);

  useEffect(() => {
    if (gameState.phase !== 'writing' || !round.phaseEndsAt) return;
    const update = () => {
      const diff = Math.max(0, Math.ceil((round.phaseEndsAt! - Date.now()) / 1000));
      setSecondsLeft(diff);
    };
    update();
    const id = setInterval(update, 250);
    return () => clearInterval(id);
  }, [gameState.phase, round.phaseEndsAt]);

  const connectedPlayers = gameState.players.filter((p) => p.connected);
  const playerMap = new Map<string, Player>(gameState.players.map((p) => [p.id, p]));
  const sortedPlayers = [...gameState.players].sort((a, b) => b.score - a.score);

  const hasSubmitted = round.submittedPlayerIds.includes(playerId);
  const hasVoted = round.votedPlayerIds.includes(playerId);
  const hasBonusVoted = round.bonusVotedPlayerIds.includes(playerId);

  const timerProgress = Math.min(
    100,
    Math.max(0, (secondsLeft / gameState.config.answerTimeSeconds) * 100)
  );
  const isUrgent = secondsLeft <= 15;

  const isLastRound = round.roundNumber >= gameState.config.totalRounds;

  return (
    <div className="min-h-screen flex flex-col px-4 py-6 max-w-4xl mx-auto space-y-6">
      {/* Top Bar */}
      <header className="flex items-center justify-between gap-3 bg-[#151824]/90 border border-white/10 rounded-2xl px-4 py-3">
        <div className="flex items-center gap-3">
          <span className="px-3 py-1 rounded-xl bg-amber-400/15 border border-amber-400/30 text-amber-300 font-bold text-xs sm:text-sm">
            Rodada {round.roundNumber} / {gameState.config.totalRounds}
          </span>
          <span className="text-xs text-slate-400 hidden sm:inline">
            {gameState.phase === 'writing' && 'Escrevendo significados'}
            {gameState.phase === 'voting' && 'Votação no significado real'}
            {gameState.phase === 'reveal' && 'Revelação dos significados'}
            {gameState.phase === 'bonus_vote' && 'Votação Bônus (+2 pts)'}
            {gameState.phase === 'bonus_result' && 'Placar da rodada'}
          </span>
        </div>

        <button
          type="button"
          onClick={() => setShowScoreboard((v) => !v)}
          className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs sm:text-sm font-semibold text-white transition-colors cursor-pointer"
        >
          <Trophy className="w-4 h-4 text-amber-400" />
          Placar
        </button>
      </header>

      {/* Collapsible Live Scoreboard */}
      {showScoreboard && (
        <div className="bg-[#151824] border border-white/10 rounded-2xl p-4 space-y-2">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">
            Pontuação Acumulada
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {sortedPlayers.map((p, idx) => (
              <div
                key={p.id}
                className="flex items-center justify-between px-3 py-2 rounded-xl bg-black/30 border border-white/5"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="text-xs font-bold text-slate-500 w-4">#{idx + 1}</span>
                  <AvatarBadge avatarId={p.avatarId} size="sm" isHost={p.isHost} />
                  <span className="text-sm font-semibold text-white truncate">{p.nick}</span>
                </div>
                <span className="text-sm font-bold text-amber-400 shrink-0">{p.score} pts</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Mystery Word Hero Card */}
      <div className="bg-gradient-to-b from-[#1a1f33] to-[#131624] border border-amber-400/25 rounded-3xl p-6 sm:p-8 text-center shadow-2xl space-y-3">
        <p className="text-xs font-semibold uppercase tracking-widest text-amber-300/80">
          Palavra da Rodada
        </p>
        <h2 className="font-display text-4xl sm:text-6xl font-bold text-white tracking-tight break-words">
          {round.word}
        </h2>

        {gameState.phase === 'writing' && (
          <div className="max-w-md mx-auto pt-3 space-y-2">
            <div className="flex items-center justify-between text-xs font-semibold">
              <span className="flex items-center gap-1.5 text-slate-400">
                <Clock className="w-3.5 h-3.5" /> Tempo restante
              </span>
              <span className={isUrgent ? 'text-rose-400 font-bold animate-pulse' : 'text-amber-300'}>
                {secondsLeft}s
              </span>
            </div>
            <div className="h-2 rounded-full bg-black/40 overflow-hidden">
              <div
                className={`h-full transition-all duration-300 ${
                  isUrgent ? 'bg-rose-500' : 'bg-gradient-to-r from-amber-400 to-orange-400'
                }`}
                style={{ width: `${timerProgress}%` }}
              />
            </div>
          </div>
        )}
      </div>

      {/* PHASE 1: WRITING */}
      {gameState.phase === 'writing' && (
        <div className="bg-[#151824]/90 border border-white/10 rounded-3xl p-6 sm:p-8 space-y-5">
          {!hasSubmitted ? (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!draft.trim()) return;
                onSubmitDefinition(draft.trim());
              }}
              className="space-y-4"
            >
              <div>
                <label className="block text-sm font-semibold text-slate-200 mb-2">
                  Escreva o significado de <span className="text-amber-300">{round.word}</span>:
                </label>
                <textarea
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  maxLength={220}
                  rows={3}
                  placeholder="Ex: Sentimento passageiro de melancolia ao observar o entardecer..."
                  className="w-full px-4 py-3 rounded-2xl bg-black/40 border border-white/10 text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-amber-400/60 resize-none text-base"
                  required
                />
                <div className="flex justify-between text-xs text-slate-500 mt-1.5">
                  <span>Dica: escreva em tom de dicionário para enganar os outros!</span>
                  <span>{draft.length}/220</span>
                </div>
              </div>

              <button
                type="submit"
                disabled={!draft.trim()}
                className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-amber-400 to-orange-400 hover:from-amber-300 hover:to-orange-300 disabled:opacity-40 text-slate-950 font-bold text-base flex items-center justify-center gap-2 transition-all cursor-pointer"
              >
                <Send className="w-4 h-4" />
                Enviar Significado
              </button>
            </form>
          ) : (
            <div className="text-center py-4 space-y-3">
              <div className="inline-flex items-center justify-center w-12 h-12 rounded-full bg-emerald-500/20 text-emerald-400">
                <CheckCircle2 className="w-7 h-7" />
              </div>
              <h3 className="text-lg font-bold text-white">Significado enviado!</h3>
              <p className="text-sm text-slate-400 italic max-w-md mx-auto">"{mySubmission}"</p>
              <p className="text-xs text-slate-500">
                Aguardando os demais jogadores ({round.submittedPlayerIds.length} de{' '}
                {connectedPlayers.length} enviaram)...
              </p>
            </div>
          )}

          {/* Submission progress chips */}
          <div className="pt-3 border-t border-white/5 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-2">
              {connectedPlayers.map((p) => {
                const done = round.submittedPlayerIds.includes(p.id);
                return (
                  <span
                    key={p.id}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl text-xs font-medium border ${
                      done
                        ? 'bg-emerald-500/15 border-emerald-400/30 text-emerald-200'
                        : 'bg-black/30 border-white/5 text-slate-400'
                    }`}
                  >
                    {done ? '✓' : '…'} {p.nick}
                  </span>
                );
              })}
            </div>

            {isHost && (
              <button
                type="button"
                onClick={onForceEndWriting}
                className="text-xs text-slate-400 hover:text-amber-300 inline-flex items-center gap-1 cursor-pointer"
              >
                <SkipForward className="w-3.5 h-3.5" />
                Encerrar tempo
              </button>
            )}
          </div>
        </div>
      )}

      {/* PHASE 2: VOTING */}
      {gameState.phase === 'voting' && (
        <div className="bg-[#151824]/90 border border-white/10 rounded-3xl p-6 sm:p-8 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h3 className="text-lg font-bold text-white flex items-center gap-2">
                <Vote className="w-5 h-5 text-amber-400" />
                Qual é o significado verdadeiro?
              </h3>
              <p className="text-xs sm:text-sm text-slate-400">
                Vote na definição que você acha que é a do dicionário. Você não pode votar na sua.
              </p>
            </div>
            <span className="text-xs font-semibold text-amber-300 shrink-0">
              {round.votedPlayerIds.length}/{connectedPlayers.length} votaram
            </span>
          </div>

          <div className="space-y-3">
            {round.options.map((opt, idx) => {
              const isMine = opt.authorId === playerId;
              const isSelected = myVote === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  disabled={hasVoted || isMine}
                  onClick={() => onCastVote(opt.id)}
                  className={`w-full text-left p-4 sm:p-5 rounded-2xl border transition-all flex items-start gap-3.5 ${
                    isSelected
                      ? 'bg-amber-400/15 border-amber-400 ring-2 ring-amber-400/30'
                      : isMine
                      ? 'bg-black/20 border-white/5 opacity-60 cursor-not-allowed'
                      : hasVoted
                      ? 'bg-black/25 border-white/5 opacity-75 cursor-default'
                      : 'bg-black/35 border-white/10 hover:border-amber-400/50 hover:bg-white/5 cursor-pointer'
                  }`}
                >
                  <span className="w-7 h-7 rounded-xl bg-white/10 text-xs font-bold text-slate-300 flex items-center justify-center shrink-0 mt-0.5">
                    {String.fromCharCode(65 + idx)}
                  </span>
                  <div className="flex-1 space-y-1">
                    <p className="text-sm sm:text-base text-slate-100 leading-relaxed">{opt.text}</p>
                    {isMine && (
                      <span className="inline-block text-[11px] font-semibold text-amber-300/80">
                        Sua definição (você não pode votar nela)
                      </span>
                    )}
                    {isSelected && (
                      <span className="inline-block text-[11px] font-semibold text-amber-300">
                        ✓ Seu voto
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>

          {isHost && (
            <div className="flex justify-end pt-2">
              <button
                type="button"
                onClick={onForceEndVoting}
                className="text-xs text-slate-400 hover:text-amber-300 inline-flex items-center gap-1 cursor-pointer"
              >
                <SkipForward className="w-3.5 h-3.5" />
                Encerrar votação agora
              </button>
            </div>
          )}
        </div>
      )}

      {/* PHASE 3: REVEAL */}
      {gameState.phase === 'reveal' && (
        <div className="space-y-5">
          <div className="bg-[#151824]/90 border border-white/10 rounded-3xl p-6 sm:p-8 space-y-4">
            <h3 className="text-lg font-bold text-white flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-amber-400" />
              Revelação da Rodada
            </h3>

            <div className="space-y-3">
              {round.options.map((opt) => {
                const isReal = opt.id === '__REAL__' || opt.isReal;
                const author = opt.authorId ? playerMap.get(opt.authorId) : null;
                const voters = opt.voterIds.map((vid) => playerMap.get(vid)).filter(Boolean) as Player[];

                return (
                  <div
                    key={opt.id}
                    className={`p-4 sm:p-5 rounded-2xl border space-y-3 ${
                      isReal
                        ? 'bg-emerald-500/15 border-emerald-400/50 shadow-lg shadow-emerald-500/10'
                        : 'bg-black/30 border-white/10'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      {isReal ? (
                        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-400 text-slate-950 text-xs font-extrabold uppercase tracking-wide">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Significado Verdadeiro
                        </span>
                      ) : author ? (
                        <div className="flex items-center gap-2">
                          <AvatarBadge avatarId={author.avatarId} size="sm" />
                          <span className="text-sm font-bold text-white">{author.nick}</span>
                          {voters.length > 0 && (
                            <span className="text-xs font-semibold text-amber-300 bg-amber-400/15 px-2 py-0.5 rounded-full">
                              +{voters.length} pt{voters.length > 1 ? 's' : ''}
                            </span>
                          )}
                        </div>
                      ) : null}

                      {voters.length > 0 && (
                        <div className="flex items-center gap-1.5 text-xs text-slate-300">
                          <span className="text-slate-400">Votos:</span>
                          {voters.map((v) => (
                            <span
                              key={v.id}
                              className="px-2 py-0.5 rounded-lg bg-white/10 text-white font-medium"
                            >
                              {v.nick}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>

                    <p className="text-sm sm:text-base text-slate-100 leading-relaxed">{opt.text}</p>
                  </div>
                );
              })}
            </div>

            {/* Points gained this round */}
            <div className="pt-3 border-t border-white/10">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2.5">
                Pontos ganhos nesta rodada
              </p>
              <div className="flex flex-wrap gap-2">
                {round.scoreDeltas.map((d) => {
                  const p = playerMap.get(d.playerId);
                  if (!p) return null;
                  return (
                    <div
                      key={d.playerId}
                      className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-black/35 border border-white/5 text-xs"
                    >
                      <span className="font-semibold text-white">{p.nick}</span>
                      <span className="text-amber-300 font-bold">+{d.pointsEarned}</span>
                      <span className="text-slate-500">
                        ({d.votesReceived} voto{d.votesReceived !== 1 ? 's' : ''}
                        {d.guessedCorrectly ? ' + acertou' : ''})
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {isHost ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                onClick={onStartBonusVote}
                className="w-full py-4 px-5 rounded-2xl bg-gradient-to-r from-amber-400 to-orange-400 hover:from-amber-300 hover:to-orange-300 text-slate-950 font-bold text-base shadow-lg flex items-center justify-center gap-2 transition-all cursor-pointer"
              >
                <Award className="w-5 h-5" />
                Abrir Votação Bônus (+2 pts)
              </button>

              <button
                type="button"
                onClick={onNextRound}
                className="w-full py-4 px-5 rounded-2xl bg-gradient-to-r from-emerald-400 to-teal-400 hover:from-emerald-300 hover:to-teal-300 text-slate-950 font-bold text-base shadow-lg flex items-center justify-center gap-2 transition-all cursor-pointer"
              >
                {isLastRound ? (
                  <>
                    <Trophy className="w-5 h-5" />
                    Ver Ranking Final
                  </>
                ) : (
                  <>
                    Próxima Rodada
                    <ArrowRight className="w-5 h-5" />
                  </>
                )}
              </button>
            </div>
          ) : (
            <div className="text-center text-sm text-slate-400 py-2">
              Aguardando o host avançar ou abrir a votação bônus...
            </div>
          )}
        </div>
      )}

      {/* PHASE 4: BONUS VOTE */}
      {gameState.phase === 'bonus_vote' && (
        <div className="bg-[#151824]/90 border border-amber-400/30 rounded-3xl p-6 sm:p-8 space-y-5">
          <div className="space-y-1">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-amber-300">
                <Award className="w-4 h-4" /> Votação Bônus • +2 Pontos
              </span>
              <span className="text-xs font-semibold text-amber-300">
                {round.bonusVotedPlayerIds.length}/{connectedPlayers.length} votaram
              </span>
            </div>
            <h3 className="text-xl font-bold text-white">
              Alguém acertou o verdadeiro significado?
            </h3>
            <p className="text-xs sm:text-sm text-slate-400">
              Significado real: <span className="text-emerald-300 font-medium">"{round.realDefinition}"</span>
            </p>
            <p className="text-xs text-slate-400">
              Se um jogador receber a maioria dos votos (&gt; 50%), ganha +2 pontos extras!
            </p>
          </div>

          <div className="space-y-2.5">
            {connectedPlayers.map((p) => {
              const playerOpt = round.options.find((o) => o.authorId === p.id);
              const isSelected = myBonusVote === p.id;
              return (
                <button
                  key={p.id}
                  type="button"
                  disabled={hasBonusVoted}
                  onClick={() => onCastBonusVote(p.id)}
                  className={`w-full text-left p-4 rounded-2xl border transition-all flex items-start gap-3 ${
                    isSelected
                      ? 'bg-amber-400/15 border-amber-400 ring-2 ring-amber-400/30'
                      : hasBonusVoted
                      ? 'bg-black/25 border-white/5 opacity-75 cursor-default'
                      : 'bg-black/35 border-white/10 hover:border-amber-400/50 hover:bg-white/5 cursor-pointer'
                  }`}
                >
                  <AvatarBadge avatarId={p.avatarId} size="sm" />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-white text-sm">{p.nick}</span>
                      {isSelected && (
                        <span className="text-xs font-semibold text-amber-300">✓ Seu voto</span>
                      )}
                    </div>
                    <p className="text-xs sm:text-sm text-slate-300 mt-1 italic">
                      {playerOpt ? `"${playerOpt.text}"` : '(Não enviou definição nesta rodada)'}
                    </p>
                  </div>
                </button>
              );
            })}

            <button
              type="button"
              disabled={hasBonusVoted}
              onClick={() => onCastBonusVote('__NONE__')}
              className={`w-full text-center p-4 rounded-2xl border font-bold text-sm transition-all ${
                myBonusVote === '__NONE__'
                  ? 'bg-slate-200 text-slate-950 border-white'
                  : hasBonusVoted
                  ? 'bg-black/25 border-white/5 text-slate-500 cursor-default'
                  : 'bg-black/40 border-white/15 text-slate-200 hover:bg-white/10 cursor-pointer'
              }`}
            >
              Ninguém acertou o significado
            </button>
          </div>

          {isHost && (
            <div className="flex justify-end pt-2">
              <button
                type="button"
                onClick={onForceEndBonusVote}
                className="text-xs text-slate-400 hover:text-amber-300 inline-flex items-center gap-1 cursor-pointer"
              >
                <SkipForward className="w-3.5 h-3.5" />
                Apurar votação agora
              </button>
            </div>
          )}
        </div>
      )}

      {/* PHASE 5: BONUS RESULT & LEADERBOARD */}
      {gameState.phase === 'bonus_result' && round.bonusResult && (
        <div className="space-y-5">
          <div className="bg-[#151824]/90 border border-white/10 rounded-3xl p-6 sm:p-8 text-center space-y-4">
            {round.bonusResult.winnerId ? (
              (() => {
                const winner = playerMap.get(round.bonusResult.winnerId);
                return (
                  <div className="space-y-3">
                    <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-400/20 text-amber-300 text-xs font-bold uppercase">
                      <Crown className="w-4 h-4" /> Maioria dos Votos!
                    </div>
                    <div className="flex justify-center">
                      {winner && <AvatarBadge avatarId={winner.avatarId} size="lg" />}
                    </div>
                    <h3 className="text-2xl font-bold text-white">
                      {winner?.nick} ganhou <span className="text-amber-400">+2 pontos bônus!</span>
                    </h3>
                    <p className="text-sm text-slate-400">
                      O grupo concordou que {winner?.nick} acertou o significado verdadeiro.
                    </p>
                  </div>
                );
              })()
            ) : (
              <div className="space-y-2">
                <h3 className="text-xl font-bold text-white">Sem bônus nesta rodada</h3>
                <p className="text-sm text-slate-400">
                  Nenhum jogador recebeu a maioria dos votos para o bônus de +2 pontos.
                </p>
              </div>
            )}

            {/* Cumulative Scoreboard */}
            <div className="pt-5 border-t border-white/10 text-left space-y-2.5">
              <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                Placar Geral (Acumulado)
              </h4>
              {sortedPlayers.map((p, idx) => (
                <div
                  key={p.id}
                  className="flex items-center justify-between px-4 py-3 rounded-2xl bg-black/35 border border-white/5"
                >
                  <div className="flex items-center gap-3">
                    <span
                      className={`w-6 text-center font-bold text-sm ${
                        idx === 0 ? 'text-amber-400' : 'text-slate-500'
                      }`}
                    >
                      #{idx + 1}
                    </span>
                    <AvatarBadge avatarId={p.avatarId} size="sm" isHost={p.isHost} />
                    <span className="font-semibold text-white">{p.nick}</span>
                  </div>
                  <span className="font-bold text-amber-400">{p.score} pts</span>
                </div>
              ))}
            </div>
          </div>

          {isHost ? (
            <button
              type="button"
              onClick={onNextRound}
              className="w-full py-4 rounded-2xl bg-gradient-to-r from-emerald-400 to-teal-400 hover:from-emerald-300 hover:to-teal-300 text-slate-950 font-bold text-base shadow-lg flex items-center justify-center gap-2 transition-all cursor-pointer"
            >
              {isLastRound ? (
                <>
                  <Trophy className="w-5 h-5" />
                  Ver Ranking Final
                </>
              ) : (
                <>
                  Próxima Rodada
                  <ArrowRight className="w-5 h-5" />
                </>
              )}
            </button>
          ) : (
            <div className="text-center text-sm text-slate-400 py-2">
              Aguardando o host avançar...
            </div>
          )}
        </div>
      )}
    </div>
  );
}
