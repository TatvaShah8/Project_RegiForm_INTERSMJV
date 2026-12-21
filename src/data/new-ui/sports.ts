import type { SportId } from './schedule';

export interface SportInfo {
  id: SportId;
  name: string;
  tag: string;
  shortFormat: string;
  teamSize: string;
  howWon: string;
  hasRules: boolean;
  photo?: {
    src: string;
    width: number;
    height: number;
    alt: string;
  };
}

export const SPORTS: SportInfo[] = [
  {
    id: 'cricket',
    name: 'Cricket',
    tag: '8/10 & 10/12/15 ov',
    shortFormat: 'Boys 11+4 (10/12/15 ov) · Girls 9+3 (8/10 ov)',
    teamSize: 'Boys: 11+4 extras · Girls: 9+3 extras',
    howWon: 'Highest score after innings; Super Over on tie, then boundary count',
    hasRules: true,
    photo: {
      src: '/assets/photos/cricket.jpg',
      width: 1170,
      height: 1735,
      alt: 'Cricket helmet, bat, gloves, and wooden stumps on a grass pitch',
    },
  },
  {
    id: 'football',
    name: 'Football',
    tag: '8-a-side',
    shortFormat: '8 + 5 extras · 5-kick penalty shootout on tie',
    teamSize: '8 playing + 5 extras (13 total)',
    howWon: 'Goals in regulation (duration to be confirmed by organisers); 5 penalties on tie',
    hasRules: true,
  },
  {
    id: 'volleyball',
    name: 'Volleyball',
    tag: 'Best of 3 sets',
    shortFormat: '6 + 4 extras · Best of 3 sets to 25 (Final best of 5 to 15)',
    teamSize: '6 playing + 4 extras (10 total)',
    howWon: 'Best of 3 sets to 25 points; Final is best of 5 sets to 15 points',
    hasRules: true,
    photo: {
      src: '/assets/photos/team-hands.jpg',
      width: 1170,
      height: 1110,
      alt: 'Players raising hands together in a team huddle before play',
    },
  },
  {
    id: 'throwball',
    name: 'Throwball',
    tag: 'Best of 3 to 15',
    shortFormat: '7 + 3 subs · 3-second release · Best of 3 sets to 15',
    teamSize: '7 active + up to 3 substitutes',
    howWon: 'Rally points; typically best of 3 sets up to 15 points per set',
    hasRules: true,
  },
  {
    id: 'khokho',
    name: 'Kho-Kho',
    tag: '2 × 9 min innings',
    shortFormat: '12 squad · 9 chasers vs 3 runners · 2 × 9 min',
    teamSize: '12 players per squad (9 play, 3 runners)',
    howWon: '1 point per runner dismissed; highest total score after both innings wins',
    hasRules: true,
  },
  {
    id: 'tug',
    name: 'Tug of War',
    tag: 'Best of 3 pulls',
    shortFormat: '8 on rope + 2 subs · Best of 3 pulls',
    teamSize: '8 players on the rope + 2 substitutes',
    howWon: 'Win 2 of 3 pulls by pulling opponent marker past the centre line',
    hasRules: true,
  },
  {
    id: 'badminton',
    name: 'Badminton',
    tag: 'Singles & Doubles',
    shortFormat: 'Singles & Doubles · Best of 3 sets to 15 (cap 20)',
    teamSize: '2 players (Singles 1v1 and Doubles 2v2)',
    howWon: 'Best of 3 sets to 15 points (win by 2 at 15-15, capped at 20)',
    hasRules: true,
    photo: {
      src: '/assets/photos/badminton.jpg',
      width: 1170,
      height: 1725,
      alt: 'Badminton racket swinging in motion toward a shuttlecock',
    },
  },
  {
    id: 'tt',
    name: 'Table Tennis',
    tag: 'S-D-S tie',
    shortFormat: '3 + 2 extras · Singles-Doubles-Singles tie',
    teamSize: '3 players + 2 extras (5 total)',
    howWon: 'Singles-Doubles-Singles format; team winning any 2 of 3 games advances',
    hasRules: true,
    photo: {
      src: '/assets/photos/table-tennis.jpg',
      width: 1174,
      height: 840,
      alt: 'Orange table tennis ball hovering above the net and blue table',
    },
  },
  {
    id: 'pickleball',
    name: 'Pickleball',
    tag: 'S-D-S to 11',
    shortFormat: '3 + 2 extras · S-D-S tie, games to 11 (win by 2)',
    teamSize: '3 players + 2 extras (5 total)',
    howWon: 'Singles-Doubles-Singles format; games to 11 points, win by 2',
    hasRules: true,
  },
  {
    id: 'carrom',
    name: 'Carrom',
    tag: 'S-D-S tie',
    shortFormat: '3 + 2 extras · Singles-Doubles-Singles tie',
    teamSize: '3 players + 2 extras (5 total)',
    howWon: 'Singles-Doubles-Singles format; team winning any 2 of 3 games advances',
    hasRules: true,
  },
  {
    id: 'chess',
    name: 'Chess',
    tag: 'Rapid S-D-S',
    shortFormat: '3 + 2 extras · S-D-S tie (25+5 / 30+5 in PDF)',
    teamSize: '3 players + 2 extras (5 total)',
    howWon: 'Team scoring 1.5 points wins (PDF lists both 25+5 and 30+5 controls)',
    hasRules: true,
  },
];

export const SPORTS_BY_ID: Record<SportId, SportInfo> = SPORTS.reduce(
  (acc, s) => {
    acc[s.id] = s;
    return acc;
  },
  {} as Record<SportId, SportInfo>,
);

export const PHOTO_SPORT_IDS: SportId[] = ['cricket', 'volleyball', 'tt', 'badminton'];
