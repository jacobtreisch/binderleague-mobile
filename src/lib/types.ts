export type User = { id: string; email: string; username: string; displayName: string };
export type PublicUser = { id: string; username: string; displayName: string };

export type AuthResponse = {
  accessToken: string;
  accessTokenExpiresAt: string;
  refreshToken: string;
  user: User;
};

export type Rating = { key: string; label: string; value: number };
export type Images = { cropped: string | null; original: string | null; back: string | null; corners: number[] | null };

export type League = 'NFL' | 'NBA' | 'NCAA_FOOTBALL' | 'NCAA_BASKETBALL' | 'MLB' | 'NHL' | 'OTHER' | 'UNKNOWN';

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
  overall: number;
  boost: number;
  scoutingNote: string | null;
  ratingsReady: boolean;
  needsReview: boolean;
  reviewReason: string | null;
  images: Images;
  addedAt: string;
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
};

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
};

export type GameStatus = 'invited' | 'nominating' | 'drafting' | 'complete' | 'declined' | 'cancelled';

export type Game = {
  id: string;
  league: 'NFL' | 'NBA';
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
  createdAt: string;
  updatedAt: string;
};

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
