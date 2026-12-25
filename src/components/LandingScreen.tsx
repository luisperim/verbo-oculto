import { useState } from 'react';
import { BookOpen, Sparkles, Users, ArrowRight, Loader2, HelpCircle } from 'lucide-react';
import { AVATARS } from '../data/avatars';
import type { GameConfig } from '../types/game';

interface LandingScreenProps {
  initialRoomId: string | null;
  connectionStatus: 'idle' | 'connecting' | 'connected' | 'error';
  errorMsg: string | null;
  onCreateRoom: (nick: string, avatarId: string, config: GameConfig) => void;
  onJoinRoom: (roomId: string, nick: string, avatarId: string) => void;
}

export function LandingScreen({
  initialRoomId,
  connectionStatus,
  errorMsg,
  onCreateRoom,
  onJoinRoom,
}: LandingScreenProps) {
  const [mode, setMode] = useState<'create' | 'join'>(initialRoomId ? 'join' : 'create');
  const [nick, setNick] = useState('');
  const [avatarId, setAvatarId] = useState(AVATARS[0].id);
  const [roomCode, setRoomCode] = useState(initialRoomId ?? '');
  const [totalRounds, setTotalRounds] = useState(5);
  const [answerTimeSeconds, setAnswerTimeSeconds] = useState(90);
  const [showRules, setShowRules] = useState(false);

  const isConnecting = connectionStatus === 'connecting';

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!nick.trim() || isConnecting) return;

    if (mode === 'join') {
      if (!roomCode.trim()) return;
      onJoinRoom(roomCode.trim(), nick.trim(), avatarId);
    } else {
      onCreateRoom(nick.trim(), avatarId, { totalRounds, answerTimeSeconds });
    }
  };

  return (
    <div className="min-h-screen flex flex-col items-center justify-center px-4 py-10 relative overflow-hidden">
      {/* Ambient background glow */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        <div className="absolute -top-32 left-1/2 -translate-x-1/2 w-[620px] h-[420px] bg-amber-500/10 blur-[130px] rounded-full" />
        <div className="absolute bottom-0 right-1/4 w-[420px] h-[320px] bg-indigo-500/10 blur-[130px] rounded-full" />
      </div>

      <div className="w-full max-w-xl relative z-10 space-y-6">
        {/* Header */}
        <div className="text-center space-y-3">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-amber-500/10 border border-amber-400/25 text-amber-300 text-xs font-semibold tracking-wide uppercase">
            <BookOpen className="w-3.5 h-3.5" />
            Jogo de Significados • PT-BR
          </div>
          <h1 className="font-display text-4xl sm:text-5xl font-bold tracking-tight text-white">
            Verbo <span className="text-amber-400 italic">Oculto</span>
          </h1>
          <p className="text-slate-400 text-sm sm:text-base max-w-md mx-auto">
            Invente significados convincentes para palavras difíceis, engane seus amigos e descubra a definição verdadeira.
          </p>
        </div>

        {/* Main Card */}
        <div className="bg-[#151824]/90 backdrop-blur-xl border border-white/10 rounded-3xl p-6 sm:p-8 shadow-2xl space-y-6">
          {initialRoomId ? (
            <div className="flex items-center justify-between bg-emerald-500/10 border border-emerald-400/25 rounded-2xl px-4 py-3">
              <div className="flex items-center gap-2.5">
                <Users className="w-4 h-4 text-emerald-400" />
                <span className="text-sm text-emerald-200">
                  Você foi convidado para a sala <strong className="font-mono text-white">{initialRoomId}</strong>
                </span>
              </div>
              <button
                type="button"
                onClick={() => {
                  setMode('create');
                  setRoomCode('');
                  window.history.replaceState({}, '', window.location.pathname);
                }}
                className="text-xs text-slate-400 hover:text-white underline cursor-pointer"
              >
                Criar outra
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-2 p-1 bg-black/30 rounded-2xl border border-white/5">
              <button
                type="button"
                onClick={() => setMode('create')}
                className={`py-2.5 rounded-xl text-sm font-semibold transition-all cursor-pointer ${
                  mode === 'create'
                    ? 'bg-amber-400 text-slate-950 shadow-md'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                Criar Sala
              </button>
              <button
                type="button"
                onClick={() => setMode('join')}
                className={`py-2.5 rounded-xl text-sm font-semibold transition-all cursor-pointer ${
                  mode === 'join'
                    ? 'bg-amber-400 text-slate-950 shadow-md'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                Entrar com Código
              </button>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-5">
            {mode === 'join' && !initialRoomId && (
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">
                  Código da Sala
                </label>
                <input
                  type="text"
                  value={roomCode}
                  onChange={(e) => setRoomCode(e.target.value)}
                  placeholder="Ex: verbo-k7m2p9"
                  className="w-full px-4 py-3 rounded-xl bg-black/35 border border-white/10 text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-amber-400/60 font-mono text-sm"
                  required
                />
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">
                Seu Apelido (Nick)
              </label>
              <input
                type="text"
                value={nick}
                onChange={(e) => setNick(e.target.value)}
                placeholder="Como quer ser chamado?"
                maxLength={20}
                className="w-full px-4 py-3 rounded-xl bg-black/35 border border-white/10 text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-amber-400/60 text-base"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2.5">
                Escolha seu Avatar
              </label>
              <div className="grid grid-cols-4 sm:grid-cols-6 gap-2.5">
                {AVATARS.map((av) => {
                  const selected = avatarId === av.id;
                  return (
                    <button
                      key={av.id}
                      type="button"
                      onClick={() => setAvatarId(av.id)}
                      className={`group flex flex-col items-center gap-1 p-2 rounded-2xl border transition-all cursor-pointer ${
                        selected
                          ? `bg-gradient-to-br ${av.bg} border-amber-400 ring-2 ring-amber-400/40 scale-105`
                          : 'bg-black/25 border-white/5 hover:border-white/20 hover:bg-white/5'
                      }`}
                      title={av.name}
                    >
                      <span className="text-2xl">{av.emoji}</span>
                      <span className="text-[10px] text-slate-300 truncate w-full text-center">
                        {av.name.split(' ')[0]}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {mode === 'create' && (
              <div className="grid grid-cols-2 gap-3 pt-1">
                <div className="bg-black/25 border border-white/5 rounded-2xl p-3">
                  <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-1.5">
                    Rodadas
                  </label>
                  <select
                    value={totalRounds}
                    onChange={(e) => setTotalRounds(Number(e.target.value))}
                    className="w-full bg-transparent text-white font-semibold text-sm focus:outline-none cursor-pointer"
                  >
                    {[3, 5, 7, 10, 12, 15].map((n) => (
                      <option key={n} value={n} className="bg-[#151824]">
                        {n} rodadas
                      </option>
                    ))}
                  </select>
                </div>

                <div className="bg-black/25 border border-white/5 rounded-2xl p-3">
                  <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-1.5">
                    Tempo p/ Resposta
                  </label>
                  <select
                    value={answerTimeSeconds}
                    onChange={(e) => setAnswerTimeSeconds(Number(e.target.value))}
                    className="w-full bg-transparent text-white font-semibold text-sm focus:outline-none cursor-pointer"
                  >
                    {[45, 60, 90, 120, 150, 180].map((s) => (
                      <option key={s} value={s} className="bg-[#151824]">
                        {s} segundos
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            )}

            {errorMsg && (
              <div className="p-3.5 rounded-xl bg-rose-500/15 border border-rose-400/30 text-rose-200 text-sm">
                {errorMsg}
              </div>
            )}

            <button
              type="submit"
              disabled={isConnecting || !nick.trim() || (mode === 'join' && !roomCode.trim())}
              className="w-full py-3.5 px-6 rounded-2xl bg-gradient-to-r from-amber-400 to-orange-400 hover:from-amber-300 hover:to-orange-300 disabled:opacity-50 disabled:cursor-not-allowed text-slate-950 font-bold text-base shadow-lg shadow-amber-500/20 flex items-center justify-center gap-2 transition-all cursor-pointer"
            >
              {isConnecting ? (
                <>
                  <Loader2 className="w-5 h-5 animate-spin" />
                  Conectando...
                </>
              ) : mode === 'create' ? (
                <>
                  <Sparkles className="w-5 h-5" />
                  Criar Sala e Gerar Link
                </>
              ) : (
                <>
                  Entrar na Sala
                  <ArrowRight className="w-5 h-5" />
                </>
              )}
            </button>
          </form>
        </div>

        {/* How to Play Toggle */}
        <div className="text-center">
          <button
            type="button"
            onClick={() => setShowRules((v) => !v)}
            className="inline-flex items-center gap-1.5 text-xs text-slate-400 hover:text-amber-300 transition-colors cursor-pointer"
          >
            <HelpCircle className="w-4 h-4" />
            {showRules ? 'Ocultar regras' : 'Como funciona o jogo?'}
          </button>

          {showRules && (
            <div className="mt-3 text-left bg-[#151824]/80 border border-white/10 rounded-2xl p-5 text-xs sm:text-sm text-slate-300 space-y-2.5">
              <p>
                <strong className="text-amber-300">1. Invente o significado:</strong> Uma palavra difícil aparece na tela. Todos têm {answerTimeSeconds}s para escrever uma definição convincente (ou verdadeira, se souber!).
              </p>
              <p>
                <strong className="text-amber-300">2. Vote na verdadeira:</strong> Todas as respostas são misturadas com o significado real. Cada voto que sua definição receber vale <strong>+1 ponto</strong>, e acertar o significado real vale <strong>+1 ponto</strong>.
              </p>
              <p>
                <strong className="text-amber-300">3. Votação Bônus (+2 pts):</strong> Ao final da rodada, o grupo vota se alguém realmente acertou o verdadeiro significado. Quem receber a maioria dos votos ganha <strong>+2 pontos extras</strong>!
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
