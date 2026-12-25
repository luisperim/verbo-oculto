import { useCallback, useEffect, useRef, useState } from 'react';
import mqtt, { type MqttClient } from 'mqtt';
import { DIFFICULT_WORDS, type WordEntry } from '../data/words';
import type {
  BonusResult,
  DefinitionOption,
  GameConfig,
  GameState,
  Player,
  RoundScoreDelta,
} from '../types/game';

const MQTT_BROKERS = [
  'wss://broker.emqx.io:8084/mqtt',
  'wss://broker.hivemq.com:8884/mqtt',
];
const TOPIC_PREFIX = 'verbo-oculto/v2';

type ClientMessage =
  | { type: 'JOIN'; payload: { playerId: string; nick: string; avatarId: string } }
  | { type: 'SUBMIT_DEFINITION'; payload: { playerId: string; text: string } }
  | { type: 'CAST_VOTE'; payload: { playerId: string; optionId: string } }
  | { type: 'CAST_BONUS_VOTE'; payload: { playerId: string; targetId: string } };

type HostMessage =
  | { type: 'STATE_SYNC'; payload: GameState }
  | { type: 'ERROR'; payload: { message: string } };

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

function sanitizeStateForGuest(state: GameState, guestId: string): GameState {
  if (!state.round) return state;
  const hideTruth = state.phase === 'writing' || state.phase === 'voting';
  if (!hideTruth) return state;

  return {
    ...state,
    round: {
      ...state.round,
      realDefinition: undefined,
      options: state.round.options.map((opt) => ({
        id: opt.id === '__REAL__' ? 'opt_real_hidden' : opt.id,
        text: opt.text,
        authorId: opt.authorId === guestId ? guestId : undefined,
        isReal: undefined,
        voterIds: [],
      })),
    },
  };
}

export function useGameRoom() {
  const [playerId] = useState<string>(() => getOrCreatePlayerId());
  const [gameState, setGameState] = useState<GameState | null>(null);
  const [isHost, setIsHost] = useState(false);
  const [connectionStatus, setConnectionStatus] = useState<
    'idle' | 'connecting' | 'connected' | 'error'
  >('idle');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [mySubmission, setMySubmission] = useState<string>('');
  const [myVote, setMyVote] = useState<string | null>(null);
  const [myBonusVote, setMyBonusVote] = useState<string | null>(null);

  const clientRef = useRef<MqttClient | null>(null);
  const roomIdRef = useRef<string | null>(null);
  const stateRef = useRef<GameState | null>(null);

  const currentWordRef = useRef<WordEntry | null>(null);
  const usedWordsRef = useRef<Set<string>>(new Set());
  const submissionsRef = useRef<Map<string, string>>(new Map());
  const votesRef = useRef<Map<string, string>>(new Map());
  const bonusVotesRef = useRef<Map<string, string>>(new Map());

  const broadcastState = useCallback((nextState: GameState) => {
    stateRef.current = nextState;
    setGameState(nextState);

    const client = clientRef.current;
    const roomId = roomIdRef.current;
    if (!client || !client.connected || !roomId) return;

    for (const p of nextState.players) {
      if (p.isHost) continue;
      const sanitized = sanitizeStateForGuest(nextState, p.id);
      const msg: HostMessage = { type: 'STATE_SYNC', payload: sanitized };
      client.publish(`${TOPIC_PREFIX}/${roomId}/state/${p.id}`, JSON.stringify(msg), {
        qos: 1,
      });
    }
  }, []);

  const pickNextWord = useCallback((): WordEntry => {
    const available = DIFFICULT_WORDS.filter((w) => !usedWordsRef.current.has(w.word));
    const pool = available.length > 0 ? available : DIFFICULT_WORDS;
    if (available.length === 0) {
      usedWordsRef.current.clear();
    }
    const chosen = pool[Math.floor(Math.random() * pool.length)];
    usedWordsRef.current.add(chosen.word);
    return chosen;
  }, []);

function humanizeRealDefinition(definition: string, playerTexts: string[]): string {
  let text = definition.trim().replace(/;/g, ',');

  const hasPlayers = playerTexts.length > 0;
  const lowercaseCount = playerTexts.filter((t) => /^[a-zà-ú]/.test(t.trim())).length;
  const periodCount = playerTexts.filter((t) => t.trim().endsWith('.')).length;

  const useLowercase = hasPlayers
    ? lowercaseCount >= playerTexts.length / 2
    : Math.random() < 0.75;
  const keepPeriod = hasPlayers ? periodCount > playerTexts.length / 2 : false;

  if (!keepPeriod) {
    text = text.replace(/\.+$/, '');
  }
  if (useLowercase && text.length > 0) {
    text = text[0].toLowerCase() + text.slice(1);
  }
  return text;
}

  const advanceToVoting = useCallback(() => {
    const current = stateRef.current;
    const wordEntry = currentWordRef.current;
    if (!current || !current.round || !wordEntry || current.phase !== 'writing') return;

    const playerTexts = Array.from(submissionsRef.current.values());
    const humanizedReal = humanizeRealDefinition(wordEntry.definition, playerTexts);

    const rawOptions: DefinitionOption[] = [
      {
        id: '__REAL__',
        text: humanizedReal,
        isReal: true,
        voterIds: [],
      },
    ];

    for (const [authorId, text] of submissionsRef.current.entries()) {
      rawOptions.push({
        id: authorId,
        text,
        authorId,
        isReal: false,
        voterIds: [],
      });
    }

    votesRef.current.clear();

    const nextState: GameState = {
      ...current,
      phase: 'voting',
      round: {
        ...current.round,
        phaseEndsAt: null,
        options: shuffleArray(rawOptions),
        votedPlayerIds: [],
      },
    };
    broadcastState(nextState);
  }, [broadcastState]);

  const advanceToReveal = useCallback(() => {
    const current = stateRef.current;
    const wordEntry = currentWordRef.current;
    if (!current || !current.round || !wordEntry || current.phase !== 'voting') return;

    const optionsWithVotes: DefinitionOption[] = current.round.options.map((opt) => {
      const voterIds: string[] = [];
      for (const [voterId, votedOptId] of votesRef.current.entries()) {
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
    const updatedPlayers: Player[] = current.players.map((p) => {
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

    const nextState: GameState = {
      ...current,
      phase: 'reveal',
      players: updatedPlayers,
      round: {
        ...current.round,
        realDefinition: wordEntry.definition,
        options: optionsWithVotes,
        scoreDeltas,
      },
    };
    broadcastState(nextState);
  }, [broadcastState]);

  const finishBonusVote = useCallback(() => {
    const current = stateRef.current;
    if (!current || !current.round || current.phase !== 'bonus_vote') return;

    const votesByTarget: Record<string, string[]> = {};
    for (const [voterId, targetId] of bonusVotesRef.current.entries()) {
      if (!votesByTarget[targetId]) votesByTarget[targetId] = [];
      votesByTarget[targetId].push(voterId);
    }

    const totalVotes = bonusVotesRef.current.size;
    let winnerId: string | null = null;

    if (totalVotes > 0) {
      for (const [targetId, voters] of Object.entries(votesByTarget)) {
        if (targetId !== '__NONE__' && voters.length > totalVotes / 2) {
          winnerId = targetId;
          break;
        }
      }
    }

    const updatedPlayers = current.players.map((p) => {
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

    const nextState: GameState = {
      ...current,
      phase: 'bonus_result',
      players: updatedPlayers,
      round: {
        ...current.round,
        bonusResult,
      },
    };
    broadcastState(nextState);
  }, [broadcastState]);

  const handleHostAction = useCallback(
    (msg: ClientMessage) => {
      const current = stateRef.current;
      if (!current) return;

      if (msg.type === 'JOIN') {
        const { playerId: guestId, nick: guestNick, avatarId: guestAvatar } = msg.payload;
        const existingIdx = current.players.findIndex((p) => p.id === guestId);
        let nextPlayers: Player[];
        if (existingIdx >= 0) {
          nextPlayers = current.players.map((p) =>
            p.id === guestId
              ? { ...p, nick: guestNick.trim(), avatarId: guestAvatar, connected: true }
              : p
          );
        } else {
          nextPlayers = [
            ...current.players,
            {
              id: guestId,
              nick: guestNick.trim(),
              avatarId: guestAvatar,
              isHost: false,
              connected: true,
              score: 0,
              stats: { votesReceived: 0, correctGuesses: 0, bonusWins: 0 },
            },
          ];
        }
        broadcastState({ ...current, players: nextPlayers });
      } else if (msg.type === 'SUBMIT_DEFINITION') {
        if (current.phase !== 'writing' || !current.round) return;
        const cleanText = msg.payload.text.trim();
        if (!cleanText) return;

        submissionsRef.current.set(msg.payload.playerId, cleanText);
        const submittedIds = Array.from(submissionsRef.current.keys());
        const connectedPlayers = current.players.filter((p) => p.connected);

        const nextState: GameState = {
          ...current,
          round: {
            ...current.round,
            submittedPlayerIds: submittedIds,
          },
        };
        broadcastState(nextState);

        if (connectedPlayers.length > 0 && connectedPlayers.every((p) => submissionsRef.current.has(p.id))) {
          advanceToVoting();
        }
      } else if (msg.type === 'CAST_VOTE') {
        if (current.phase !== 'voting' || !current.round) return;
        const { playerId: voterId, optionId } = msg.payload;
        const resolvedOptionId = optionId === 'opt_real_hidden' ? '__REAL__' : optionId;
        if (resolvedOptionId === voterId) return;

        votesRef.current.set(voterId, resolvedOptionId);
        const votedIds = Array.from(votesRef.current.keys());
        const connectedPlayers = current.players.filter((p) => p.connected);

        const nextState: GameState = {
          ...current,
          round: {
            ...current.round,
            votedPlayerIds: votedIds,
          },
        };
        broadcastState(nextState);

        if (connectedPlayers.length > 0 && connectedPlayers.every((p) => votesRef.current.has(p.id))) {
          advanceToReveal();
        }
      } else if (msg.type === 'CAST_BONUS_VOTE') {
        if (current.phase !== 'bonus_vote' || !current.round) return;
        const { playerId: voterId, targetId } = msg.payload;
        bonusVotesRef.current.set(voterId, targetId);

        const bonusVotedIds = Array.from(bonusVotesRef.current.keys());
        const connectedPlayers = current.players.filter((p) => p.connected);

        const nextState: GameState = {
          ...current,
          round: {
            ...current.round,
            bonusVotedPlayerIds: bonusVotedIds,
          },
        };
        broadcastState(nextState);

        if (
          connectedPlayers.length > 0 &&
          connectedPlayers.every((p) => bonusVotesRef.current.has(p.id))
        ) {
          finishBonusVote();
        }
      }
    },
    [advanceToReveal, advanceToVoting, broadcastState, finishBonusVote]
  );

  useEffect(() => {
    if (!isHost || gameState?.phase !== 'writing' || !gameState.round?.phaseEndsAt) return;

    const interval = setInterval(() => {
      const current = stateRef.current;
      if (current?.phase === 'writing' && current.round?.phaseEndsAt) {
        if (Date.now() >= current.round.phaseEndsAt) {
          advanceToVoting();
        }
      }
    }, 500);

    return () => clearInterval(interval);
  }, [isHost, gameState?.phase, gameState?.round?.phaseEndsAt, advanceToVoting]);

  useEffect(() => {
    if (gameState?.phase === 'writing') {
      setMyVote(null);
      setMyBonusVote(null);
      if (!gameState.round?.submittedPlayerIds.includes(playerId)) {
        setMySubmission('');
      }
    }
  }, [gameState?.phase, gameState?.round?.roundNumber, gameState?.round?.submittedPlayerIds, playerId]);

  const cleanupClient = useCallback(() => {
    if (clientRef.current) {
      clientRef.current.end(true);
      clientRef.current = null;
    }
  }, []);

  useEffect(() => {
    const onVisibility = () => {
      if (document.visibilityState === 'visible' && clientRef.current && !clientRef.current.connected) {
        clientRef.current.reconnect();
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, []);

  useEffect(() => {
    return () => {
      cleanupClient();
    };
  }, [cleanupClient]);

  const createRoom = useCallback(
    (nick: string, avatarId: string, config: GameConfig = { totalRounds: 5, answerTimeSeconds: 90 }) => {
      cleanupClient();
      setConnectionStatus('connecting');
      setErrorMsg(null);
      setIsHost(true);

      const roomId = generateRoomCode();
      roomIdRef.current = roomId;

      const client = mqtt.connect(MQTT_BROKERS[0], {
        clientId: `host_${roomId}`,
        clean: false,
        reconnectPeriod: 2000,
        connectTimeout: 8000,
        keepalive: 25,
        servers: [
          { host: 'broker.emqx.io', port: 8084, protocol: 'wss' },
          { host: 'broker.hivemq.com', port: 8884, protocol: 'wss' },
        ],
      });
      clientRef.current = client;

      client.on('connect', () => {
        client.subscribe(`${TOPIC_PREFIX}/${roomId}/to-host`, { qos: 1 }, (err) => {
          if (err) {
            setConnectionStatus('error');
            setErrorMsg('Erro ao inscrever no canal da sala.');
            return;
          }

          client.publish(
            `${TOPIC_PREFIX}/${roomId}/meta`,
            JSON.stringify({ alive: true, createdAt: Date.now() }),
            { qos: 1, retain: true }
          );

          if (!stateRef.current) {
            const hostPlayer: Player = {
              id: playerId,
              nick: nick.trim(),
              avatarId,
              isHost: true,
              connected: true,
              score: 0,
              stats: { votesReceived: 0, correctGuesses: 0, bonusWins: 0 },
            };

            const initialState: GameState = {
              roomId,
              phase: 'lobby',
              config,
              players: [hostPlayer],
              round: null,
            };
            broadcastState(initialState);
          } else {
            broadcastState(stateRef.current);
          }
          setConnectionStatus('connected');
        });
      });

      client.on('message', (_topic, payload) => {
        try {
          const msg = JSON.parse(payload.toString()) as ClientMessage;
          handleHostAction(msg);
        } catch {
          // Ignora payload inválido
        }
      });

      client.on('error', (err) => {
        setConnectionStatus('error');
        setErrorMsg(`Erro de conexão: ${err.message}`);
      });
    },
    [broadcastState, cleanupClient, handleHostAction, playerId]
  );

  const joinRoom = useCallback(
    (rawRoomId: string, nick: string, avatarId: string) => {
      cleanupClient();
      setConnectionStatus('connecting');
      setErrorMsg(null);
      setIsHost(false);

      const roomId = rawRoomId.trim().toLowerCase();
      roomIdRef.current = roomId;

      const client = mqtt.connect(MQTT_BROKERS[0], {
        clientId: `guest_${roomId}_${playerId}`,
        clean: true,
        reconnectPeriod: 2000,
        connectTimeout: 8000,
        keepalive: 25,
        servers: [
          { host: 'broker.emqx.io', port: 8084, protocol: 'wss' },
          { host: 'broker.hivemq.com', port: 8884, protocol: 'wss' },
        ],
      });
      clientRef.current = client;

      let receivedState = false;
      let retryInterval: ReturnType<typeof setInterval> | null = null;
      let failTimeout: ReturnType<typeof setTimeout> | null = null;

      const clearTimers = () => {
        if (retryInterval) clearInterval(retryInterval);
        if (failTimeout) clearTimeout(failTimeout);
      };

      const sendJoin = () => {
        if (!client.connected) return;
        const joinMsg: ClientMessage = {
          type: 'JOIN',
          payload: { playerId, nick: nick.trim(), avatarId },
        };
        client.publish(`${TOPIC_PREFIX}/${roomId}/to-host`, JSON.stringify(joinMsg), {
          qos: 1,
        });
      };

      client.on('connect', () => {
        client.subscribe(`${TOPIC_PREFIX}/${roomId}/state/${playerId}`, { qos: 1 }, (err) => {
          if (err) {
            setConnectionStatus('error');
            setErrorMsg('Erro ao conectar ao canal da sala.');
            return;
          }

          sendJoin();

          if (!receivedState) {
            clearTimers();
            retryInterval = setInterval(() => {
              if (!receivedState) sendJoin();
            }, 2000);

            failTimeout = setTimeout(() => {
              if (!receivedState) {
                clearTimers();
                setConnectionStatus('error');
                setErrorMsg(
                  'Sala não encontrada ou host offline. Peça ao host para criar uma nova sala e enviar o link atualizado.'
                );
              }
            }, 45000);
          }
        });
      });

      client.on('message', (_topic, payload) => {
        try {
          const msg = JSON.parse(payload.toString()) as HostMessage;
          if (msg.type === 'STATE_SYNC') {
            receivedState = true;
            clearTimers();
            setConnectionStatus('connected');
            setErrorMsg(null);
            stateRef.current = msg.payload;
            setGameState(msg.payload);
          } else if (msg.type === 'ERROR') {
            setErrorMsg(msg.payload.message);
          }
        } catch {
          // Ignora payload inválido
        }
      });

      client.on('error', () => {
        if (!receivedState) {
          clearTimers();
          setConnectionStatus('error');
          setErrorMsg('Erro ao conectar ao servidor da sala.');
        }
      });
    },
    [cleanupClient, playerId]
  );

  const sendToHost = useCallback(
    (msg: ClientMessage) => {
      if (isHost) {
        handleHostAction(msg);
      } else if (clientRef.current?.connected && roomIdRef.current) {
        clientRef.current.publish(
          `${TOPIC_PREFIX}/${roomIdRef.current}/to-host`,
          JSON.stringify(msg),
          { qos: 1 }
        );
      }
    },
    [handleHostAction, isHost]
  );

  const updateConfig = useCallback(
    (config: GameConfig) => {
      if (!isHost || !stateRef.current) return;
      broadcastState({ ...stateRef.current, config });
    },
    [broadcastState, isHost]
  );

  const startRound = useCallback(
    (roundNumber: number) => {
      if (!isHost || !stateRef.current) return;
      const wordEntry = pickNextWord();
      currentWordRef.current = wordEntry;
      submissionsRef.current.clear();
      votesRef.current.clear();
      bonusVotesRef.current.clear();

      const endsAt = Date.now() + stateRef.current.config.answerTimeSeconds * 1000;

      const nextState: GameState = {
        ...stateRef.current,
        phase: 'writing',
        round: {
          roundNumber,
          word: wordEntry.word,
          phaseEndsAt: endsAt,
          submittedPlayerIds: [],
          options: [],
          votedPlayerIds: [],
          scoreDeltas: [],
          bonusVotedPlayerIds: [],
          bonusResult: null,
        },
      };
      broadcastState(nextState);
    },
    [broadcastState, isHost, pickNextWord]
  );

  const startGame = useCallback(() => {
    if (!isHost || !stateRef.current) return;
    usedWordsRef.current.clear();
    const resetPlayers = stateRef.current.players.map((p) => ({
      ...p,
      score: 0,
      stats: { votesReceived: 0, correctGuesses: 0, bonusWins: 0 },
    }));
    stateRef.current = { ...stateRef.current, players: resetPlayers };
    startRound(1);
  }, [isHost, startRound]);

  const submitDefinition = useCallback(
    (text: string) => {
      setMySubmission(text);
      sendToHost({ type: 'SUBMIT_DEFINITION', payload: { playerId, text } });
    },
    [playerId, sendToHost]
  );

  const castVote = useCallback(
    (optionId: string) => {
      setMyVote(optionId);
      sendToHost({ type: 'CAST_VOTE', payload: { playerId, optionId } });
    },
    [playerId, sendToHost]
  );

  const startBonusVote = useCallback(() => {
    if (!isHost || !stateRef.current || !stateRef.current.round) return;
    bonusVotesRef.current.clear();
    broadcastState({
      ...stateRef.current,
      phase: 'bonus_vote',
      round: {
        ...stateRef.current.round,
        bonusVotedPlayerIds: [],
        bonusResult: null,
      },
    });
  }, [broadcastState, isHost]);

  const castBonusVote = useCallback(
    (targetId: string) => {
      setMyBonusVote(targetId);
      sendToHost({ type: 'CAST_BONUS_VOTE', payload: { playerId, targetId } });
    },
    [playerId, sendToHost]
  );

  const nextRound = useCallback(() => {
    if (!isHost || !stateRef.current || !stateRef.current.round) return;
    const { roundNumber } = stateRef.current.round;
    if (roundNumber >= stateRef.current.config.totalRounds) {
      broadcastState({ ...stateRef.current, phase: 'finished' });
    } else {
      startRound(roundNumber + 1);
    }
  }, [broadcastState, isHost, startRound]);

  const playAgain = useCallback(() => {
    if (!isHost || !stateRef.current) return;
    usedWordsRef.current.clear();
    const resetPlayers = stateRef.current.players.map((p) => ({
      ...p,
      score: 0,
      stats: { votesReceived: 0, correctGuesses: 0, bonusWins: 0 },
    }));
    broadcastState({
      ...stateRef.current,
      phase: 'lobby',
      players: resetPlayers,
      round: null,
    });
  }, [broadcastState, isHost]);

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
    forceEndWriting: advanceToVoting,
    castVote,
    forceEndVoting: advanceToReveal,
    startBonusVote,
    castBonusVote,
    forceEndBonusVote: finishBonusVote,
    nextRound,
    playAgain,
  };
}
