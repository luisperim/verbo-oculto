export type GamePhase =
  | 'lobby'
  | 'writing'
  | 'voting'
  | 'reveal'
  | 'bonus_vote'
  | 'bonus_result'
  | 'finished';

export interface Player {
  id: string;
  nick: string;
  avatarId: string;
  isHost: boolean;
  connected: boolean;
  score: number;
  stats: {
    votesReceived: number;
    correctGuesses: number;
    bonusWins: number;
  };
}

export interface GameConfig {
  totalRounds: number;
  answerTimeSeconds: number;
}

export interface DefinitionOption {
  id: string; // '__REAL__' or playerId
  text: string;
  authorId?: string; // omitted for guests during 'voting'
  isReal?: boolean; // omitted for guests during 'voting'
  voterIds: string[];
}

export interface RoundScoreDelta {
  playerId: string;
  votesReceived: number;
  guessedCorrectly: boolean;
  pointsEarned: number;
}

export interface BonusResult {
  winnerId: string | null; // null if nobody got > 50%
  votesByTarget: Record<string, string[]>; // targetId ('__NONE__' or playerId) -> voterIds
  totalVotes: number;
}

export interface RoundState {
  roundNumber: number;
  word: string;
  realDefinition?: string; // hidden during writing/voting for guests
  phaseEndsAt: number | null; // epoch ms
  submittedPlayerIds: string[];
  options: DefinitionOption[];
  votedPlayerIds: string[];
  scoreDeltas: RoundScoreDelta[];
  bonusVotedPlayerIds: string[];
  bonusResult: BonusResult | null;
}

export interface GameState {
  roomId: string;
  phase: GamePhase;
  config: GameConfig;
  players: Player[];
  round: RoundState | null;
}

export type ClientMessage =
  | { type: 'JOIN'; payload: { playerId: string; nick: string; avatarId: string } }
  | { type: 'SUBMIT_DEFINITION'; payload: { playerId: string; text: string } }
  | { type: 'CAST_VOTE'; payload: { playerId: string; optionId: string } }
  | { type: 'CAST_BONUS_VOTE'; payload: { playerId: string; targetId: string } };

export type HostMessage =
  | { type: 'STATE_SYNC'; payload: GameState }
  | { type: 'ERROR'; payload: { message: string } };
