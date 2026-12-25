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
  authorId?: string;
  isReal?: boolean;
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
  realDefinition?: string;
  phaseEndsAt: number | null; // epoch ms
  submittedPlayerIds: string[];
  submissions?: Record<string, string>;
  options: DefinitionOption[];
  votedPlayerIds: string[];
  votes?: Record<string, string>;
  scoreDeltas: RoundScoreDelta[];
  bonusVotedPlayerIds: string[];
  bonusVotes?: Record<string, string>;
  bonusResult: BonusResult | null;
}

export interface GameState {
  roomId: string;
  phase: GamePhase;
  config: GameConfig;
  players: Player[];
  round: RoundState | null;
  usedWords?: string[];
}
