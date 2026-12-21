import type { Category, SportId } from './schedule';

export interface RulePdfPage {
  page: number;
  sportId: SportId;
  label: string;
}

export const BOYS_RULEBOOK_PDF = {
  href: '/docs/boys-rulebook.pdf',
  downloadName: 'SMJV-YOUTH-FESTIVAL-2026-Boys-Rulebook.pdf',
  title: 'SMJV YOUTH FESTIVAL 2026 Sports Tournament — Official Rule Book (Boys)',
  pages: [
    { page: 1, sportId: 'carrom' as SportId, label: 'Carrom' },
    { page: 2, sportId: 'chess' as SportId, label: 'Chess' },
    { page: 3, sportId: 'cricket' as SportId, label: 'Cricket' },
    { page: 4, sportId: 'badminton' as SportId, label: 'Badminton' },
    { page: 5, sportId: 'tt' as SportId, label: 'Table Tennis' },
    { page: 6, sportId: 'volleyball' as SportId, label: 'Volleyball' },
    { page: 7, sportId: 'football' as SportId, label: 'Football' },
    { page: 8, sportId: 'pickleball' as SportId, label: 'Pickleball' },
  ] satisfies RulePdfPage[],
};

export const GIRLS_RULEBOOK_PDF = {
  href: '/docs/girls-rulebook.pdf',
  downloadName: 'SMJV-YOUTH-FESTIVAL-2026-Girls-Rulebook.pdf',
  title: 'SMJV YOUTH FESTIVAL 2026 Sports Tournament — Official Rule Book (Girls)',
  pages: [
    { page: 1, sportId: 'carrom' as SportId, label: 'Carrom' },
    { page: 2, sportId: 'chess' as SportId, label: 'Chess' },
    { page: 3, sportId: 'cricket' as SportId, label: 'Cricket' },
    { page: 4, sportId: 'badminton' as SportId, label: 'Badminton' },
    { page: 5, sportId: 'tt' as SportId, label: 'Table Tennis' },
    { page: 6, sportId: 'throwball' as SportId, label: 'Throwball' },
    { page: 8, sportId: 'tug' as SportId, label: 'Tug of War' },
    { page: 9, sportId: 'pickleball' as SportId, label: 'Pickleball' },
    { page: 10, sportId: 'khokho' as SportId, label: 'Kho-Kho' },
  ] satisfies RulePdfPage[],
};

export interface RuleSection {
  title: string;
  meta?: string;
  note?: string;
  items: string[];
}

export const GENERAL_RULES: RuleSection[] = [
  {
    title: 'Reporting & Match Timings',
    meta: 'Official schedule & rule book PDF',
    items: [
      'Teams must report 10 minutes before their scheduled match time (Football rule page specifies reporting 30 minutes before start and toss 15 minutes prior).',
      'All fixtures follow Indian Standard Time (IST, +05:30) from 24 to 26 December 2026.',
      'Rules may be clarified by the organisers before play. The referee or umpire decision is final.',
    ],
  },
];

export const SPORT_RULES: Partial<Record<SportId, RuleSection[]>> = {
  carrom: [
    {
      title: 'Carrom — Playing Conditions',
      meta: 'Page 1 of Boys Rule Book PDF · 3 + 2 extras · S-D-S',
      items: [
        'Team format: 3 players + 2 extra players (5 total).',
        'Match format: Singles - Doubles - Singles (S-D-S). The team that wins any 2 of the 3 games advances to the next round.',
        'Tapping is not allowed from the striker line. Tapping is allowed elsewhere, but moving a coin during tapping is a foul (number of fouls depends on coins moved). Last coin touch is allowed.',
        'While placing a coin on the board, no other coin should be moved. Movement of chair is a foul; once a player gets up from the chair, the match ends.',
        'Keeping a hand on the board during the opponent turn is a foul. Not saying "break" while breaking is a foul, and a break is not considered if no coin moves out of the circle.',
        'All fouls are considered only if the opponent appeals to the referee. In doubles, any partner may claim a foul, but only the player sitting on the right side places it; the striker stays below the striking line.',
        'Face expressions in doubles lead directly to a foul without warning. Powder is used only by the player taking the break and is not available in between the game.',
        'For double due in case of the queen, only the queen and one extra coin are called. In case of due in the last coin, the set is won by the team pocketing the coin. If the queen goes off-board or a foul is placed, a coin already at the centre is not replaced.',
        'Rotation is clockwise; break rotation is anticlockwise. If two different coins remain at last and a player pockets both, that player wins the set regardless of order. Referee decision is final.',
      ],
    },
  ],
  chess: [
    {
      title: 'Chess — Playing Conditions',
      meta: 'Page 2 of Boys Rule Book PDF · 3 + 2 extras · 3 Singles (10+5)',
      items: [
        'Team format: 3 players + 2 extra players (5 total). Match format: 3 singles matches (no doubles). Team winning 2 of the 3 singles matches advances.',
        'Time control: 10 minutes + 5 seconds increment per move (10+5). Each singles match is played as a single game.',
        'Touch-and-move is strictly followed. Say "adjust" before adjusting a chess piece; otherwise touch-and-move applies.',
        'Only one hand may be used to move pieces, and the same hand must be used to press the clock.',
        'Maximum of 2 illegal moves allowed; the game ends on the third illegal move. Players are not required to announce "check".',
        'A draw may be claimed if 50 moves by each player pass without a pawn move or a capture.',
        'Castling is not allowed while the king is in check, if the king has moved previously, or if any square the king crosses or lands on is under attack.',
        'The en-passant rule applies. All other standard FIDE rules apply. Referee decision is final.',
      ],
    },
  ],
  cricket: [
    {
      title: 'Cricket — Playing Conditions',
      meta: 'Page 3 of Boys Rule Book PDF · 11 + 4 extras · 10/12/15 overs',
      items: [
        'Team of 11 players with 4 extras (11 players + 4 extras).',
        'League matches: 10 overs per innings (powerplay 3 overs, bowling ends changed after 5 overs, max 3+3+2+2 overs). Semi-finals: 12 overs (powerplay 4 overs, ends after 6 overs, max 4+3+3+2). Final: 15 overs (powerplay 5 overs, ends after 8 overs, max 4+3+3+3+2). Overs may be reduced according to the match situation.',
        'Ball used: green hard tennis ball of Nivia company (changed after every innings). After powerplay, max 5 fielders outside the 30-yard circle.',
        'Over rates apply (1-2 min between overs; new batsman must enter within 2-2.5 min). A 5-run penalty applies if any player not in play enters the ground during play.',
        'Chucking is not allowed. Two bouncers are allowed per over. Free hit is awarded for a no-ball. After two beamers, the bowler cannot bowl further in the match.',
        'Runner and player substitutions require umpires permission. In case of a tie, a Super Over is played; if tied again, more boundaries wins. Umpires decision is final.',
      ],
    },
  ],
  badminton: [
    {
      title: 'Badminton — Singles (1 vs 1)',
      meta: 'Page 4 of Boys Rule Book PDF · Best of 3 sets to 15',
      items: [
        'A team consists of 2 players competing individually, one against one.',
        'Each match is best of 3 sets, with 15 points per set. Win by 2 points at 15-15; at 20-20, the player scoring the 20th point wins.',
        'Serve diagonally into the opponent service court: right side when score is even, left side when odd.',
        'Singles court uses the inner side lines and outer back boundary lines. Touching the net with racket or body is a fault.',
        'In the 3rd set, both players change ends of the court after 8 points.',
      ],
    },
    {
      title: 'Badminton — Doubles (2 vs 2) & Equipment',
      meta: 'Page 4 of Boys Rule Book PDF · Best of 3 sets to 15',
      items: [
        'A team consists of 2 players playing together against another pair; best of 3 sets to 15 points (win by 2 at 15-15, capped at 20).',
        'Doubles uses outer side lines during rallies, and a wider, shorter service court.',
        'Either partner may hit the shuttle, but the same player cannot hit it twice consecutively. Change ends at 8 points in the 3rd set.',
        'Mavis 350 Nylon Shuttle Cock is used. Non-marking shoes are compulsory; otherwise the player is ruled out and the opponent receives a bye if no substitute with non-marking shoes is available.',
        'Players must wait until the serve is delivered before attempting to return it. Referee decision is final.',
      ],
    },
  ],
  tt: [
    {
      title: 'Table Tennis — Playing Conditions',
      meta: 'Page 5 of Boys Rule Book PDF · 3 + 2 extras · S-D-S',
      items: [
        'Team format: 3 players + 2 extra players (5 total). Match format: Singles - Doubles - Singles (S-D-S); team winning any 2 of 3 games advances.',
        'Scoring: Singles games are played to 11 points, and Doubles games to 21 points. In the Final, all 3 games (S-D-S) are played to 21 points.',
        'Ball used: Stiga 3 Star 40+ ball. Cross service in doubles is compulsory. Any number of re-serves are allowed.',
        'Moving or shaking the table costs a point; bat touching the table is not a foul unless the table moves. Ball touching the hand (except fingers) is a foul. Touching the downward-facing side edge awards the point to the opponent.',
        'ITTF serve rules: serve from behind the end line with some part of the body inside the line of the table; ball must be visible, tossed at least 16 cm nearly vertically upwards, and not hidden by body or arm.',
        'Improper toss or serving before the referee reads the score gets 1 warning, then a point to the opponent henceforth. 1 time-out per set (1 minute) is allowed.',
        'Manipulative rackets (dead bats, rubber gum) lead to disqualification. Referee decision is final.',
      ],
    },
  ],
  volleyball: [
    {
      title: 'Volleyball — Playing Conditions',
      meta: 'Page 6 of Boys Rule Book PDF · 6 + 4 extras · Best of 3 sets to 15',
      items: [
        'Team of 10 players (6 playing + 4 extra). Rotation is allowed during the set; any number of substitutes are allowed.',
        'All matches except the Final are best of 3 sets (15 points per set); the Final is best of 5 sets (21 points per set). Each set must be won by a margin of 2 points.',
        'One time-out per set (2 minutes) is allowed. Only 8 seconds after the whistle is given to serve.',
        'Serve continues until a wrong serve is committed; once service breaks, the same player cannot serve again until the next service break. Tossing the ball during serve is compulsory.',
        'Legs can be used only once per set. Libero cannot smash (over the shoulder) one-handed. Leg crossing the net line is considered a point.',
        'Touching the net, serving before the whistle, crossing the line before the ball enters the other half during serve, and carrying or rolling the ball are fouls. Referee decision is final.',
      ],
    },
  ],
  football: [
    {
      title: 'Football — Playing Conditions',
      meta: 'Page 7 of Boys Rule Book PDF · 8 + 5 extras',
      note: 'Note: The PDF states conflicting match durations (35 minutes with 15-minute halves in one section and 10-minute halves in another). Organisers must confirm the official duration.',
      items: [
        'Event is for SMJV students only; each player may represent only one team. Team format: 8 playing players + 5 extra players (13 total).',
        'Teams must report 30 minutes before the match; the toss is 15 minutes before scheduled start. Teams change sides at half-time; substitutions come from the registered roster.',
        'A tied match is decided by a penalty shootout (5 kicks per team; any 5 rostered players may kick; goalkeeper changes only in unavoidable circumstances).',
        'Closed-toe athletic shoes are required; metal cleats, jeans, watches and jewelry are not allowed (permitted religious items excepted). Goalkeepers may bring gloves.',
        'Indirect kicks apply for fouls outside the goal area and penalty kicks for fouls inside it. Dangerous contact, sliding tackles, abusive language, or arguing with officials may result in a red card or disqualification.',
      ],
    },
  ],
  pickleball: [
    {
      title: 'Pickleball — Playing Conditions',
      meta: 'Page 8 of Boys Rule Book PDF · 3 + 2 extras · S-D-S',
      items: [
        'Team composition: 5 players (3 + 2). Match format: Singles - Doubles - Singles (S-D-S); team winning any 2 of 3 matches wins the tie.',
        'Scoring (league & knockout): 3 single games (no sets) — Singles to 11 points, Doubles to 21 points (win by 2). Final: all 3 games (S-D-S) played to 21 points.',
        'Serve underhand from below the waist diagonally into the opponent service court (right when even, left when odd). Only the serving side can score a point. Let serves are allowed and replayed.',
        'Non-Volley Zone (Kitchen): 7 feet from the net on both sides. Players cannot volley while standing inside the Kitchen, though they may enter after the ball has bounced.',
        'The serving side can hit the ball only if it has bounced once at the third touch of play. Touching the net with paddle or body is a fault. Referee decision is final.',
      ],
    },
  ],
};

export const GIRLS_SPORT_RULES: Partial<Record<SportId, RuleSection[]>> = {
  carrom: [
    {
      title: 'Carrom (Girls) — Playing Conditions',
      meta: 'Page 1 of Girls Rule Book PDF · 3 + 2 extras · S-D-S · 10-min sets',
      items: [
        'Team format: 3 players + 2 extra players (5 total). Match format: Singles - Doubles - Singles (S-D-S).',
        'The match consists of 3 sets; each set is 10 minutes long. The team winning any 2 of 3 games advances.',
        'Tapping is not allowed from the striker line. Elsewhere, moving a coin during tapping is a foul. Last coin touch is allowed.',
        'Movement of chair is a foul; once a player gets up from the chair, the match ends. Keeping hand on the board during the opponent turn is a foul.',
        'Not saying "break" while breaking is a foul; break is not valid if no coin moves out of the circle. Powder only before breaking, never mid-game.',
        'All fouls apply only on appeal. In doubles, any partner may claim a foul, but only the player on the right places it; striker stays below the striking line. Facial expressions in doubles are an immediate foul.',
        'Double due on queen calls only queen + 1 extra coin. Last-coin due wins for the pocketing team. Centre coin is not replaced if queen leaves the board or a foul is placed.',
        'Rotation is clockwise; break rotation is anticlockwise. Referee decision is final.',
      ],
    },
  ],
  chess: [
    {
      title: 'Chess (Girls) — Playing Conditions',
      meta: 'Page 2 of Girls Rule Book PDF · 3 + 2 subs · 10+5',
      note: 'Note: Page 2 prints both standard castling rules and a line allowing castling if squares beside the king have a threat. Organisers should confirm before play.',
      items: [
        'Each team consists of 5 players (3 play + 2 substitutes). Best-of-three format; winning 2 of 3 games wins.',
        'Touch-and-move is strictly followed. Say "adjust" before adjusting a piece. Only one hand may be used to move pieces.',
        'Same-Hand Rule: players must press the chess clock with the same hand used to move the piece.',
        'Time control: 10 minutes + 5 seconds increment per move. No 50-move rule; unlimited moves allowed if only the king remains.',
        'Maximum of 2 illegal moves allowed; the game ends at the third illegal move. Announcing "check" is not required.',
        'En-passant applies. All fouls apply only on appeal. Standard FIDE rules otherwise apply. Referee decision is final.',
      ],
    },
  ],
  cricket: [
    {
      title: 'Cricket (Girls) — Playing Conditions',
      meta: 'Page 3 of Girls Rule Book PDF · 9 + 3 extras · 8/10 overs',
      items: [
        'Team of 9 players with 3 extras (9 + 3).',
        '8 overs per innings in preliminary stages and 10 overs per innings in the finals. Over rates apply.',
        'Maximum 3 overs per bowler in preliminary stages; 4 overs in the final. Providing a runner is decided by the umpires.',
        'Use of a wooden bat is compulsory. Overarm bowling is mandatory for all deliveries; underarm bowling is strictly prohibited.',
        'Standard wide ball and no-ball rules apply, with a free hit for a no-ball.',
        'In case of a tie, a Super Over is played. If tied again, the team scoring more boundaries wins.',
        'Common out rules: bowled, caught, run out, hit wicket, and wall/net out (if specified by ground rules). Umpire decision is final.',
      ],
    },
  ],
  badminton: [
    {
      title: 'Badminton (Girls) — Singles & Doubles',
      meta: 'Page 4 of Girls Rule Book PDF · Best of 3 sets to 15',
      items: [
        'Singles (1v1): 2 players competing individually; best of 3 sets to 15 points (win by 2 at 15-15, capped at 20). Change ends at 8 points in the 3rd set.',
        'Singles uses inner side lines and outer back boundary lines. Serve diagonally (right even, left odd).',
        'Doubles (2v2): 2 players per pair; best of 3 sets to 15 points (cap 20). Uses outer side lines during rallies and a wider, shorter service court.',
        'Either partner may hit the shuttle, never the same player twice consecutively. Wait until the serve is delivered before returning.',
        'Touching the net with racket or body is a fault. Non-marking shoes are compulsory. Referee decision is final.',
      ],
    },
  ],
  throwball: [
    {
      title: 'Throwball (Girls) — Playing Conditions',
      meta: 'Page 6 of Girls Rule Book PDF · 7 + 3 subs · Best of 3 sets to 15',
      items: [
        'Team structure: 7 active players on the court per team (with up to 3 substitutes).',
        'Catching the ball: must be caught simultaneously with both hands without any movement or sound ("dubs"). You must be in contact with the ground when catching.',
        'Throwing the ball: must be released from above the shoulder/shoulder-line using only one hand within 3 seconds of catching.',
        'Footwork: players are permitted only one step (forward, backward, or sideways) after receiving the ball.',
        'Serving: from behind the end line within 5 seconds of the whistle, released with the palm.',
        'Scoring: rally points (typically best of 3 sets up to 15 points per set). Teams change sides between sets.',
      ],
    },
  ],
  tug: [
    {
      title: 'Tug of War (Girls) — Playing Conditions',
      meta: 'Page 8 of Girls Rule Book PDF · 8 + 2 subs · 1 match',
      items: [
        'Each team must have 8 players on the rope and 2 substitutes. Equal number of players on opposite sides in zig-zag formation.',
        'Only 1 match will be played instead of a best-of-three format. Only the last player may tie or wrap the rope.',
        'Referee commands: "Pick up the rope", "Take the strain", and "Pull". Start pulling only after the signal.',
        'A team wins a pull when the opponent designated rope marker crosses the centre line (26m rope, 4m winning lines).',
        'Prohibited: wrapping the rope around hands, arms, waist or body; sitting or deliberately lying down; false starts; releasing the rope during the pull; unfair spikes/footwear; abusing officials.',
      ],
    },
  ],
  khokho: [
    {
      title: 'Kho-Kho (Girls) — Playing Conditions',
      meta: 'Page 10 of Girls Rule Book PDF · 12 squad · 2 × 5 min sets',
      items: [
        '12 players per match squad: 9 chasers on the field at a time; defending team sends 3 runners at a time.',
        '8 chasers sit in the central lane facing alternate directions; the 9th starts as the active attacker trying to touch runners.',
        'Attacker gives "Kho" to a seated teammate by touching from behind and saying "Kho" clearly; new attacker follows direction, central lane, and pole rules.',
        'Match duration: each team gets two innings in two sets of 5 minutes each, with a 7-minute break between turns and a 3-minute interval between innings.',
        'Traditional scoring: each runner put out earns 1 point. Higher total score wins; tie-break per tournament regulations.',
        'Important fouls: invalid Kho, crossing central lane improperly, receding during a chase, missing the first compulsory Kho, or 3 runners failing to enter within 5 seconds.',
        'A runner cannot be declared out due to a foul. Turning away after dismissing a runner invalidates the dismissal.',
      ],
    },
  ],
};

export function getSportRules(sportId: SportId, category: Category): RuleSection[] | null {
  if (category === 'girls') {
    return GIRLS_SPORT_RULES[sportId] ?? SPORT_RULES[sportId] ?? null;
  }
  return SPORT_RULES[sportId] ?? null;
}
