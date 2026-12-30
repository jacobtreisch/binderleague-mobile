export type Level = { xp: number; level: number; xpIntoLevel: number; xpForNextLevel: number; maxLevel: boolean };
export type XpGain = { gained: number; reasons: string[]; leveledUp: boolean; level: Level };

export type User = {
  id: string;
  email: string;
  username: string;
  displayName: string;
  level?: Level;
  bio?: string | null;
  /** The profile picture, a square. */
  avatarUrl?: string | null;
  /** When the picture came from one of your cards, which one. */
  avatarCardId?: string | null;
  /** My sports: the sports they have cards for. All four until they choose. Private to them. */
  sports?: string[];
};
export type PublicUser = { id: string; username: string; displayName: string; level?: number; avatarUrl?: string | null; bio?: string | null };

export type AuthResponse = {
  accessToken: string;
  accessTokenExpiresAt: string;
  refreshToken: string;
  user: User;
  /** True when this sign-in made the account. */
  newAccount?: boolean;
};

export type Rating = { key: string; label: string; value: number };
export type Images = { cropped: string | null; original: string | null; back: string | null; corners: number[] | null };

export type Tier = 'common' | 'rare' | 'epic' | 'legendary';
export type TraitBoost = { trait: 'rookie' | 'auto' | 'patch' | 'numbered' | 'grade'; label: string; value: number };

/** What makes a card special. The same shape on binder cards and draft pool cards. */
export type CardTraits = {
  isRookie: boolean;
  isAutograph: boolean;
  isPatch: boolean;
  serialNumber: number | null;
  printRun: number | null;
  parallel: string | null;
  gradingCompany: string | null;
  grade: number | null;
  gradeBadge: string | null;
  tier: Tier;
  boosts: TraitBoost[];
  boostCapped: boolean;
};

export type Grade = { company: string; grade: number | null; label: string | null; certNumber: string | null; badge: string; bonus: number };
export type GradeInput = { company: string; grade: number | null; label: string | null; certNumber: string | null };
export const GRADING_COMPANIES = ['PSA', 'BGS', 'SGC', 'CGC', 'CSG', 'TAG', 'HGA', 'ISA', 'OTHER'] as const;

export type League = 'NFL' | 'NBA' | 'NCAA_FOOTBALL' | 'NCAA_BASKETBALL' | 'MLB' | 'NHL' | 'OTHER' | 'UNKNOWN';
/** The leagues with games, lineups and ratings. */
export type PlayLeague = 'NFL' | 'NBA' | 'MLB' | 'NHL';
export const PLAY_LEAGUES: PlayLeague[] = ['NFL', 'NBA', 'MLB', 'NHL'];
export function asPlayLeague(v: string | null | undefined): PlayLeague | null {
  const up = (v ?? '').toUpperCase();
  return (PLAY_LEAGUES as string[]).includes(up) ? (up as PlayLeague) : null;
}

export type Card = {
  id: string;
  catalogCardId: string;
  league: League;
  playable: boolean;
  unplayableReason: string | null;
  playerName: string;
  year: string | null;
  brand: string | null;
  setName: string | null;
  cardNumber: string | null;
  parallel: string | null;
  serialNumber: number | null;
  printRun: number | null;
  isAutograph: boolean;
  isPatch: boolean;
  isRookie: boolean;
  team: string | null;
  position: string | null;
  positionName: string | null;
  statsSeason: string | null;
  ratings: Rating[];
  /** This copy's overall: the card's shared overall plus any grade bonus. */
  overall: number;
  boost: number;
  grade: Grade | null;
  /** The shared overall for this card, before the grade. */
  cardOverall: number;
  traits: CardTraits;
  scoutingNote: string | null;
  ratingsReady: boolean;
  needsReview: boolean;
  reviewReason: string | null;
  images: Images;
  addedAt: string;
  /** Only on the response that adds a card: the XP it earned, if any. */
  xp?: XpGain | null;
};

export type Identification = {
  isSportsCard: boolean;
  league: League;
  playerName: string | null;
  year: string | null;
  brand: string | null;
  setName: string | null;
  cardNumber: string | null;
  parallel: string | null;
  serialNumber: number | null;
  printRun: number | null;
  isAutograph: boolean;
  isPatch: boolean;
  isRookie: boolean;
  team: string | null;
  confidence: number;
  unsureAbout: string[];
  backWouldHelp: boolean;
  isGraded?: boolean;
  gradingCompany?: string | null;
  grade?: number | null;
  gradeLabel?: string | null;
  certNumber?: string | null;
};

export type Scan = {
  scanId: string;
  identification: Identification;
  playable: boolean;
  needsBack: boolean;
  hasBack: boolean;
  images: Images;
  model: string;
};

export type ConfirmScan = {
  league: string;
  playerName: string;
  year: string | null;
  brand: string | null;
  setName: string | null;
  cardNumber: string | null;
  parallel: string | null;
  serialNumber: number | null;
  printRun: number | null;
  isAutograph: boolean;
  isPatch: boolean;
  isRookie: boolean;
  team: string | null;
  grade: GradeInput | null;
};

export type Friend = { friendshipId: string; user: PublicUser; status: 'pending' | 'accepted'; incomingRequest: boolean };

export type Side = 'Home' | 'Away';

export type PoolCard = {
  id: string;
  nominatedBy: Side;
  yours: boolean;
  playerName: string;
  label: string;
  position: string;
  overall: number;
  ratings: Rating[];
  image: string | null;
  draftedBy: Side | null;
  pickNumber: number | null;
  /** Null for bot and walk-on players. */
  traits?: CardTraits | null;
};

export type FeedKind = 'play' | 'score' | 'big' | 'turnover' | 'run' | 'period' | 'final';
export type FeedEvent = {
  period: number;
  /** Seconds left in the period. */
  clock: number;
  /** Game seconds since kickoff or tip. */
  elapsed: number;
  side: Side | '';
  kind: FeedKind;
  text: string;
  homeScore: number;
  awayScore: number;
  poolCardId: string | null;
  /** Baseball only: outs in the half-inning after the play. */
  outs?: number | null;
  /** Baseball only: runners on base (1 = first, 2 = second, 4 = third). */
  bases?: number | null;
};

export type ChemistryLink = { kind: 'team' | 'year'; value: string; count: number; bonus: number; text: string };
/** Team chemistry: +1 each for two from the same team or year, +2 for three or more; +3 a player, +10 a team at most. */
export type Chemistry = { total: number; links: ChemistryLink[]; bonus: number[] };

export type GameFeat = { side: Side; code: string; poolCardId: string | null };

export type PlayLine = { period: number; side: Side; text: string; homeScore: number; awayScore: number };
export type PlayerLine = { side: Side; poolCardId: string; playerName: string; position: string; statLine: string; impact: number };

export type GameResult = {
  homeScore: number;
  awayScore: number;
  homeByPeriod: number[];
  awayByPeriod: number[];
  winner: Side | null;
  keyPlays: PlayLine[];
  playerStats: PlayerLine[];
  mvpPlayer: string | null;
  /** Play-by-play. Empty for games played before it existed. */
  feed?: FeedEvent[];
  regulationSeconds?: number;
  gameSeconds?: number;
  homeChemistry?: Chemistry | null;
  awayChemistry?: Chemistry | null;
  feats?: GameFeat[];
};

export type GameStatus = 'invited' | 'nominating' | 'drafting' | 'complete' | 'declined' | 'cancelled';

export type GameType = 'draft' | 'lineup';

export type LineupSlot = {
  slot: string;
  label: string;
  accepts: string[];
  card: Card | null;
  /** Who actually plays this spot: the starter, a bench card filling in, or null for a walk-on. */
  playsToday: Card | null;
  fromBench: boolean;
};

export type Lineup = {
  league: PlayLeague;
  starters: LineupSlot[];
  bench: Card[];
  benchMax: number;
  minPlayers: number;
  readyPlayers: number;
  ready: boolean;
  chemistry?: Chemistry | null;
};

export type Game = {
  id: string;
  league: PlayLeague;
  type: GameType;
  mode: 'ai' | 'friend';
  status: GameStatus;
  difficulty: string | null;
  yourSide: Side;
  opponent: PublicUser | null;
  opponentName: string;
  youNominated: boolean;
  opponentNominated: boolean;
  onClock: Side | null;
  yourTurn: boolean;
  minNominations: number;
  maxNominations: number;
  pool: PoolCard[];
  result: GameResult | null;
  recap: string | null;
  outcome: 'win' | 'loss' | 'tie' | null;
  xpEarned: number;
  createdAt: string;
  updatedAt: string;
  /** Trophies this game unlocked for you. */
  trophiesEarned?: Trophy[] | null;
};

export type TrophyTier = 'bronze' | 'silver' | 'gold' | 'platinum';
export type Trophy = {
  code: string;
  name: string;
  challenge: string;
  group: string;
  league: PlayLeague | null;
  tier: TrophyTier;
  /** An Ionicons name. */
  icon: string;
  earned: boolean;
  earnedAt: string | null;
  /** Count challenges only: how far along, out of target. */
  progress: number | null;
  target: number | null;
};
export type TrophyCase = { earned: number; total: number; trophies: Trophy[] };

export const LEAGUE_NAMES: Record<string, string> = {
  NFL: 'NFL',
  NBA: 'NBA',
  NCAA_FOOTBALL: 'College football',
  NCAA_BASKETBALL: 'College basketball',
  MLB: 'MLB',
  NHL: 'NHL',
  OTHER: 'Other',
  UNKNOWN: 'Unknown',
};

/** How full the binder is. limit is null when there's no cap (Premium, when it arrives). */
export type CardLimit = { count: number; limit: number | null; left: number | null; full: boolean; premium: boolean };

/** A card in the Daily Draft. Overall and ratings stay null until the season is played. */
export type DailyCard = {
  id: string;
  slot: string | null;
  playerName: string;
  label: string;
  position: string;
  positionName: string | null;
  team: string | null;
  year: string | null;
  image: string | null;
  traits: CardTraits | null;
  overall: number | null;
  ratings: Rating[] | null;
};
export type DailyRound = { round: number; slot: string; label: string; options: DailyCard[]; pickedId: string | null };
export type DailyGameLine = { opponent: number; score: number; opponentScore: number; result: 'win' | 'loss' | 'tie' };
export type DailyResult = {
  wins: number;
  losses: number;
  ties: number;
  pointsFor: number;
  pointsAgainst: number;
  team: DailyCard[];
  chemistry: Chemistry | null;
  mvp: DailyCard | null;
  rank: number | null;
  players: number;
  xpEarned: number;
  games: DailyGameLine[];
};
export type DailyStatus = 'new' | 'drafting' | 'complete';
export type DailyDraft = {
  day: string;
  league: PlayLeague;
  available: boolean;
  unavailable: string | null;
  roundCount: number;
  seasonGames: number;
  status: DailyStatus;
  currentRound: number;
  rounds: DailyRound[];
  result: DailyResult | null;
  resetsAt: string;
};
export type DailySport = {
  league: PlayLeague;
  available: boolean;
  status: DailyStatus;
  picks: number;
  roundCount: number;
  seasonGames: number;
  wins: number | null;
  losses: number | null;
  ties: number | null;
  rank: number | null;
  players: number;
};
export type DailyOverview = { day: string; resetsAt: string; sports: DailySport[] };
export type LeaderRow = { rank: number; user: PublicUser; wins: number; losses: number; ties: number; isMe: boolean };
export type Leaderboard = { day: string; league: PlayLeague; seasonGames: number; players: number; rows: LeaderRow[]; me: LeaderRow | null };
