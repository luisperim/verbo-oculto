import { useCallback, useEffect, useRef, useState } from 'react';
import { doc, onSnapshot, runTransaction, setDoc, updateDoc } from 'firebase/firestore';
import { DIFFICULT_WORDS, type WordEntry } from '../data/words';
import { db } from '../lib/firebase';
import type {
  BonusResult,
  DefinitionOption,
  GameConfig,
  GameState,
  Player,
  RoundScoreDelta,
} from '../types/game';

const ROOMS_COLLECTION = 'rooms';

function getOrCreatePlayerId(): string {
  const key = 'verbo_oculto_player_id';
  let id = sessionStorage.getItem(key);
  if (!id) {
    id = 'p_' + Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
    sessionStorage.setItem(key, id);
  }
  return id;
}

function generateRoomCode(): string {
  const chars = 'abcdefghjkmnpqrstuvwxyz23456789';
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return `verbo-${code}`;
}

function shuffleArray<T>(items: T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function pickNextWord(usedWords: string[]): { entry: WordEntry; nextUsed: string[] } {
  const usedSet = new Set(usedWords);
  const available = DIFFICULT_WORDS.filter((w) => !usedSet.has(w.word));
  const pool = available.length > 0 ? available : DIFFICULT_WORDS;
  const baseUsed = available.length > 0 ? usedWords : [];
  const chosen = pool[Math.floor(Math.random() * pool.length)];
  return { entry: chosen, nextUsed: [...baseUsed, chosen.word] };
}

function buildVotingState(state: GameState): GameState {
  if (!state.round || state.phase !== 'writing') return state;
  const submissions = state.round.submissions ?? {};

  const rawOptions: DefinitionOption[] = [
    {
      id: '__REAL__',
      text: state.round.realDefinition ?? '',
      isReal: true,
      voterIds: [],
    },
  ];

  for (const [authorId, text] of Object.entries(submissions)) {
    rawOptions.push({
      id: authorId,
      text,
      authorId,
      isReal: false,
      voterIds: [],
    });
  }

  return {
    ...state,
    phase: 'voting',
    round: {
      ...state.round,
      phaseEndsAt: null,
      options: shuffleArray(rawOptions),
      votedPlayerIds: [],
      votes: {},
    },
  };
}

function buildRevealState(state: GameState): GameState {
  if (!state.round || state.phase !== 'voting') return state;
  const votes = state.round.votes ?? {};

  const optionsWithVotes: DefinitionOption[] = state.round.options.map((opt) => {
    const voterIds: string[] = [];
    for (const [voterId, votedOptId] of Object.entries(votes)) {
      if (votedOptId === opt.id) voterIds.push(voterId);
    }
    return { ...opt, voterIds };
  });

  const realOption = optionsWithVotes.find((o) => o.id === '__REAL__');
  const realVoterSet = new Set(realOption?.voterIds ?? []);

  const votesReceivedByPlayer = new Map<string, number>();
  for (const opt of optionsWithVotes) {
    if (opt.id !== '__REAL__' && opt.authorId) {
      votesReceivedByPlayer.set(opt.authorId, opt.voterIds.length);
    }
  }

  const scoreDeltas: RoundScoreDelta[] = [];
  const updatedPlayers: Player[] = state.players.map((p) => {
    const votesReceived = votesReceivedByPlayer.get(p.id) ?? 0;
    const guessedCorrectly = realVoterSet.has(p.id);
    const pointsEarned = votesReceived + (guessedCorrectly ? 1 : 0);

    scoreDeltas.push({
      playerId: p.id,
      votesReceived,
      guessedCorrectly,
      pointsEarned,
    });

    return {
      ...p,
      score: p.score + pointsEarned,
      stats: {
        ...p.stats,
        votesReceived: p.stats.votesReceived + votesReceived,
        correctGuesses: p.stats.correctGuesses + (guessedCorrectly ? 1 : 0),
      },
    };
  });

  return {
    ...state,
    phase: 'reveal',
    players: updatedPlayers,
    round: {
      ...state.round,
      options: optionsWithVotes,
      scoreDeltas,
    },
  };
}

function buildBonusResultState(state: GameState): GameState {
  if (!state.round || state.phase !== 'bonus_vote') return state;
  const bonusVotes = state.round.bonusVotes ?? {};

  const votesByTarget: Record<string, string[]> = {};
  for (const [voterId, targetId] of Object.entries(bonusVotes)) {
    if (!votesByTarget[targetId]) votesByTarget[targetId] = [];
    votesByTarget[targetId].push(voterId);
  }

  const totalVotes = Object.keys(bonusVotes).length;
  let winnerId: string | null = null;

  if (totalVotes > 0) {
    for (const [targetId, voters] of Object.entries(votesByTarget)) {
      if (targetId !== '__NONE__' && voters.length > totalVotes / 2) {
        winnerId = targetId;
        break;
      }
    }
  }

  const updatedPlayers = state.players.map((p) => {
    if (p.id === winnerId) {
      return {
        ...p,
        score: p.score + 2,
        stats: {
          ...p.stats,
          bonusWins: p.stats.bonusWins + 1,
        },
      };
    }
    return p;
  });

  const bonusResult: BonusResult = {
    winnerId,
    votesByTarget,
    totalVotes,
  };

  return {
    ...state,
    phase: 'bonus_result',
    players: updatedPlayers,
    round: {
      ...state.round,
      bonusResult,
    },
  };
}

export function useGameRoom() {
  const [playerId] = useState<string>(() => getOrCreatePlayerId());
  const [gameState, setGameState] = useState<GameState | null>(null);
  const [connectionStatus, setConnectionStatus] = useState<
    'idle' | 'connecting' | 'connected' | 'error'
  >('idle');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const unsubRef = useRef<(() => void) | null>(null);
  const roomIdRef = useRef<string | null>(null);
  const stateRef = useRef<GameState | null>(null);

  const isHost = Boolean(
    gameState?.players.find((p) => p.id === playerId && p.isHost)
  );

  const mySubmission = gameState?.round?.submissions?.[playerId] ?? '';
  const myVote = gameState?.round?.votes?.[playerId] ?? null;
  const myBonusVote = gameState?.round?.bonusVotes?.[playerId] ?? null;

  const subscribeToRoom = useCallback((roomId: string) => {
    unsubRef.current?.();
    roomIdRef.current = roomId;

    const roomRef = doc(db, ROOMS_COLLECTION, roomId);
    const unsub = onSnapshot(
      roomRef,
      (snap) => {
        if (!snap.exists()) {
          setConnectionStatus('error');
          setErrorMsg('Sala não encontrada.');
          return;
        }
        const data = snap.data() as GameState;
        stateRef.current = data;
        setGameState(data);
        setConnectionStatus('connected');
        setErrorMsg(null);
      },
      (err) => {
        setConnectionStatus('error');
        setErrorMsg(`Erro de conexão com a sala: ${err.message}`);
      }
    );

    unsubRef.current = unsub;
  }, []);

  useEffect(() => {
    return () => {
      unsubRef.current?.();
    };
  }, []);

  // Timer da fase de escrita controlado pelo Host
  useEffect(() => {
    if (!isHost || gameState?.phase !== 'writing' || !gameState.round?.phaseEndsAt) return;

    const interval = setInterval(() => {
      const current = stateRef.current;
      const roomId = roomIdRef.current;
      if (current?.phase === 'writing' && current.round?.phaseEndsAt && roomId) {
        if (Date.now() >= current.round.phaseEndsAt) {
          const roomRef = doc(db, ROOMS_COLLECTION, roomId);
          runTransaction(db, async (tx) => {
            const snap = await tx.get(roomRef);
            if (!snap.exists()) return;
            const latest = snap.data() as GameState;
            if (latest.phase === 'writing') {
              tx.set(roomRef, buildVotingState(latest));
            }
          }).catch(() => {});
        }
      }
    }, 500);

    return () => clearInterval(interval);
  }, [isHost, gameState?.phase, gameState?.round?.phaseEndsAt]);

  const createRoom = useCallback(
    async (
      nick: string,
      avatarId: string,
      config: GameConfig = { totalRounds: 5, answerTimeSeconds: 90 }
    ) => {
      setConnectionStatus('connecting');
      setErrorMsg(null);

      try {
        const roomId = generateRoomCode();
        const hostPlayer: Player = {
          id: playerId,
          nick: nick.trim(),
          avatarId,
          isHost: true,
          connected: true,
          score: 0,
          stats: { votesReceived: 0, correctGuesses: 0, bonusWins: 0 },
        };

        const initialState: GameState & { isPrivate: boolean; gameType: string } = {
          roomId,
          phase: 'lobby',
          config,
          players: [hostPlayer],
          round: null,
          usedWords: [],
          isPrivate: true,
          gameType: 'verbo-oculto',
        };

        await setDoc(doc(db, ROOMS_COLLECTION, roomId), initialState);

        const url = new URL(window.location.href);
        url.searchParams.set('sala', roomId);
        window.history.replaceState({}, '', url.toString());

        subscribeToRoom(roomId);
      } catch (err) {
        setConnectionStatus('error');
        setErrorMsg(
          err instanceof Error ? `Erro ao criar sala: ${err.message}` : 'Erro ao criar sala.'
        );
      }
    },
    [playerId, subscribeToRoom]
  );

  const joinRoom = useCallback(
    async (rawRoomId: string, nick: string, avatarId: string) => {
      setConnectionStatus('connecting');
      setErrorMsg(null);

      const roomId = rawRoomId.trim().toLowerCase();
      const roomRef = doc(db, ROOMS_COLLECTION, roomId);

      try {
        await runTransaction(db, async (tx) => {
          const snap = await tx.get(roomRef);
          if (!snap.exists()) {
            throw new Error('Sala não encontrada. Verifique o código ou peça um novo link ao host.');
          }
          const current = snap.data() as GameState;
          const existingIdx = current.players.findIndex((p) => p.id === playerId);
          let nextPlayers: Player[];

          if (existingIdx >= 0) {
            nextPlayers = current.players.map((p) =>
              p.id === playerId
                ? { ...p, nick: nick.trim(), avatarId, connected: true }
                : p
            );
          } else {
            nextPlayers = [
              ...current.players,
              {
                id: playerId,
                nick: nick.trim(),
                avatarId,
                isHost: false,
                connected: true,
                score: 0,
                stats: { votesReceived: 0, correctGuesses: 0, bonusWins: 0 },
              },
            ];
          }

          tx.update(roomRef, { players: nextPlayers });
        });

        subscribeToRoom(roomId);
      } catch (err) {
        setConnectionStatus('error');
        setErrorMsg(
          err instanceof Error ? err.message : 'Erro ao entrar na sala.'
        );
      }
    },
    [playerId, subscribeToRoom]
  );

  const updateConfig = useCallback(
    async (config: GameConfig) => {
      if (!isHost || !roomIdRef.current) return;
      await updateDoc(doc(db, ROOMS_COLLECTION, roomIdRef.current), { config });
    },
    [isHost]
  );

  const startGame = useCallback(async () => {
    if (!isHost || !roomIdRef.current) return;
    const roomRef = doc(db, ROOMS_COLLECTION, roomIdRef.current);

    await runTransaction(db, async (tx) => {
      const snap = await tx.get(roomRef);
      if (!snap.exists()) return;
      const current = snap.data() as GameState;
      const { entry, nextUsed } = pickNextWord([]);

      const resetPlayers = current.players.map((p) => ({
        ...p,
        score: 0,
        stats: { votesReceived: 0, correctGuesses: 0, bonusWins: 0 },
      }));

      const nextState: GameState = {
        ...current,
        phase: 'writing',
        players: resetPlayers,
        usedWords: nextUsed,
        round: {
          roundNumber: 1,
          word: entry.word,
          realDefinition: entry.definition,
          phaseEndsAt: Date.now() + current.config.answerTimeSeconds * 1000,
          submittedPlayerIds: [],
          submissions: {},
          options: [],
          votedPlayerIds: [],
          votes: {},
          scoreDeltas: [],
          bonusVotedPlayerIds: [],
          bonusVotes: {},
          bonusResult: null,
        },
      };

      tx.set(roomRef, nextState);
    });
  }, [isHost]);

  const submitDefinition = useCallback(
    async (text: string) => {
      const cleanText = text.trim();
      if (!cleanText || !roomIdRef.current) return;
      const roomRef = doc(db, ROOMS_COLLECTION, roomIdRef.current);

      await runTransaction(db, async (tx) => {
        const snap = await tx.get(roomRef);
        if (!snap.exists()) return;
        const current = snap.data() as GameState;
        if (current.phase !== 'writing' || !current.round) return;

        const nextSubmissions = { ...(current.round.submissions ?? {}), [playerId]: cleanText };
        const nextSubmittedIds = Object.keys(nextSubmissions);

        let nextState: GameState = {
          ...current,
          round: {
            ...current.round,
            submissions: nextSubmissions,
            submittedPlayerIds: nextSubmittedIds,
          },
        };

        const connectedPlayers = current.players.filter((p) => p.connected);
        if (
          connectedPlayers.length > 0 &&
          connectedPlayers.every((p) => Boolean(nextSubmissions[p.id]))
        ) {
          nextState = buildVotingState(nextState);
        }

        tx.set(roomRef, nextState);
      });
    },
    [playerId]
  );

  const forceEndWriting = useCallback(async () => {
    if (!isHost || !roomIdRef.current) return;
    const roomRef = doc(db, ROOMS_COLLECTION, roomIdRef.current);
    await runTransaction(db, async (tx) => {
      const snap = await tx.get(roomRef);
      if (!snap.exists()) return;
      const current = snap.data() as GameState;
      if (current.phase === 'writing') {
        tx.set(roomRef, buildVotingState(current));
      }
    });
  }, [isHost]);

  const castVote = useCallback(
    async (optionId: string) => {
      if (!roomIdRef.current || optionId === playerId) return;
      const roomRef = doc(db, ROOMS_COLLECTION, roomIdRef.current);

      await runTransaction(db, async (tx) => {
        const snap = await tx.get(roomRef);
        if (!snap.exists()) return;
        const current = snap.data() as GameState;
        if (current.phase !== 'voting' || !current.round) return;

        const nextVotes = { ...(current.round.votes ?? {}), [playerId]: optionId };
        const nextVotedIds = Object.keys(nextVotes);

        let nextState: GameState = {
          ...current,
          round: {
            ...current.round,
            votes: nextVotes,
            votedPlayerIds: nextVotedIds,
          },
        };

        const connectedPlayers = current.players.filter((p) => p.connected);
        if (connectedPlayers.length > 0 && connectedPlayers.every((p) => Boolean(nextVotes[p.id]))) {
          nextState = buildRevealState(nextState);
        }

        tx.set(roomRef, nextState);
      });
    },
    [playerId]
  );

  const forceEndVoting = useCallback(async () => {
    if (!isHost || !roomIdRef.current) return;
    const roomRef = doc(db, ROOMS_COLLECTION, roomIdRef.current);
    await runTransaction(db, async (tx) => {
      const snap = await tx.get(roomRef);
      if (!snap.exists()) return;
      const current = snap.data() as GameState;
      if (current.phase === 'voting') {
        tx.set(roomRef, buildRevealState(current));
      }
    });
  }, [isHost]);

  const startBonusVote = useCallback(async () => {
    if (!isHost || !roomIdRef.current) return;
    const roomRef = doc(db, ROOMS_COLLECTION, roomIdRef.current);
    await runTransaction(db, async (tx) => {
      const snap = await tx.get(roomRef);
      if (!snap.exists()) return;
      const current = snap.data() as GameState;
      if (current.phase !== 'reveal' || !current.round) return;

      tx.set(roomRef, {
        ...current,
        phase: 'bonus_vote',
        round: {
          ...current.round,
          bonusVotedPlayerIds: [],
          bonusVotes: {},
          bonusResult: null,
        },
      });
    });
  }, [isHost]);

  const castBonusVote = useCallback(
    async (targetId: string) => {
      if (!roomIdRef.current) return;
      const roomRef = doc(db, ROOMS_COLLECTION, roomIdRef.current);

      await runTransaction(db, async (tx) => {
        const snap = await tx.get(roomRef);
        if (!snap.exists()) return;
        const current = snap.data() as GameState;
        if (current.phase !== 'bonus_vote' || !current.round) return;

        const nextBonusVotes = { ...(current.round.bonusVotes ?? {}), [playerId]: targetId };
        const nextBonusVotedIds = Object.keys(nextBonusVotes);

        let nextState: GameState = {
          ...current,
          round: {
            ...current.round,
            bonusVotes: nextBonusVotes,
            bonusVotedPlayerIds: nextBonusVotedIds,
          },
        };

        const connectedPlayers = current.players.filter((p) => p.connected);
        if (
          connectedPlayers.length > 0 &&
          connectedPlayers.every((p) => Boolean(nextBonusVotes[p.id]))
        ) {
          nextState = buildBonusResultState(nextState);
        }

        tx.set(roomRef, nextState);
      });
    },
    [playerId]
  );

  const forceEndBonusVote = useCallback(async () => {
    if (!isHost || !roomIdRef.current) return;
    const roomRef = doc(db, ROOMS_COLLECTION, roomIdRef.current);
    await runTransaction(db, async (tx) => {
      const snap = await tx.get(roomRef);
      if (!snap.exists()) return;
      const current = snap.data() as GameState;
      if (current.phase === 'bonus_vote') {
        tx.set(roomRef, buildBonusResultState(current));
      }
    });
  }, [isHost]);

  const nextRound = useCallback(async () => {
    if (!isHost || !roomIdRef.current) return;
    const roomRef = doc(db, ROOMS_COLLECTION, roomIdRef.current);

    await runTransaction(db, async (tx) => {
      const snap = await tx.get(roomRef);
      if (!snap.exists()) return;
      const current = snap.data() as GameState;
      if (!current.round) return;

      const currentRoundNum = current.round.roundNumber;
      if (currentRoundNum >= current.config.totalRounds) {
        tx.set(roomRef, { ...current, phase: 'finished' });
        return;
      }

      const { entry, nextUsed } = pickNextWord(current.usedWords ?? []);
      tx.set(roomRef, {
        ...current,
        phase: 'writing',
        usedWords: nextUsed,
        round: {
          roundNumber: currentRoundNum + 1,
          word: entry.word,
          realDefinition: entry.definition,
          phaseEndsAt: Date.now() + current.config.answerTimeSeconds * 1000,
          submittedPlayerIds: [],
          submissions: {},
          options: [],
          votedPlayerIds: [],
          votes: {},
          scoreDeltas: [],
          bonusVotedPlayerIds: [],
          bonusVotes: {},
          bonusResult: null,
        },
      });
    });
  }, [isHost]);

  const playAgain = useCallback(async () => {
    if (!isHost || !roomIdRef.current) return;
    const roomRef = doc(db, ROOMS_COLLECTION, roomIdRef.current);

    await runTransaction(db, async (tx) => {
      const snap = await tx.get(roomRef);
      if (!snap.exists()) return;
      const current = snap.data() as GameState;
      const resetPlayers = current.players.map((p) => ({
        ...p,
        score: 0,
        stats: { votesReceived: 0, correctGuesses: 0, bonusWins: 0 },
      }));

      tx.set(roomRef, {
        ...current,
        phase: 'lobby',
        players: resetPlayers,
        usedWords: [],
        round: null,
      });
    });
  }, [isHost]);

  return {
    playerId,
    gameState,
    isHost,
    connectionStatus,
    errorMsg,
    mySubmission,
    myVote,
    myBonusVote,
    createRoom,
    joinRoom,
    updateConfig,
    startGame,
    submitDefinition,
    forceEndWriting,
    castVote,
    forceEndVoting,
    startBonusVote,
    castBonusVote,
    forceEndBonusVote,
    nextRound,
    playAgain,
  };
}
