export interface ContactRole {
  role: string;
  contact: string;
  note: string;
}

export const CONTACTS: ContactRole[] = [
  {
    role: 'Tournament Convenor',
    contact: 'To be announced',
    note: 'Overall tournament oversight and official rulings.',
  },
  {
    role: 'Sports Committee Desk',
    contact: 'To be announced',
    note: 'Fixtures, team reporting, and referee enquiries.',
  },
  {
    role: 'Hostel & Hospitality Desk',
    contact: 'To be announced',
    note: 'Visiting hostel check-in, accommodation, and meal details.',
  },
  {
    role: 'Medical & First Aid',
    contact: 'To be announced',
    note: 'On-ground medical assistance location and desk.',
  },
  {
    role: 'National Emergency',
    contact: '112',
    note: 'Police, ambulance, and fire emergency helpline across India.',
  },
];

export interface FaqItem {
  q: string;
  a: string;
}

export const FAQ: FaqItem[] = [
  {
    q: 'When do teams need to report before a match?',
    a: 'Teams report 10 minutes before their scheduled match time according to the official schedule. Note: the Football page of the Boys rule book specifies reporting 30 minutes before kick-off with the toss 15 minutes prior.',
  },
  {
    q: 'Where can I read the official rule books?',
    a: 'Both official PDF rule books are available in the Rules section and on the Home page: Boys (8 pages, 8 sports) and Girls (9 pages, all 9 sports including Cricket, Throwball, Tug of War, and Kho-Kho).',
  },
  {
    q: 'Which sports do Boys and Girls play?',
    a: 'Boys and Girls compete in separate tournaments. Boys play 8 sports (Cricket, Football, Volleyball, Badminton, Table Tennis, Pickleball, Carrom, Chess). Girls play 9 sports (Cricket, Throwball, Kho-Kho, Tug of War, Badminton, Table Tennis, Pickleball, Carrom, Chess).',
  },
  {
    q: 'Where are the venue addresses, hostel rooms, and meal timings?',
    a: 'To be announced. Only venue codes (such as CR-01 and BD-01) from the official schedule are published so far.',
  },
];

export interface SystemNotice {
  id: string;
  time: string;
  title: string;
  body: string;
  actionLabel?: string;
  actionView?: 'rules' | 'fixtures';
}

export const SYSTEM_NOTICES: SystemNotice[] = [
  {
    id: 'sys-schedule',
    time: 'Schedule loaded',
    title: 'Official 3-day schedule (24–26 December 2026)',
    body: '134 fixtures across 11 sports are loaded for the Boys (80 matches) and Girls (54 matches) tournaments.',
    actionLabel: 'Open fixtures',
    actionView: 'fixtures',
  },
  {
    id: 'sys-rulebook',
    time: 'Rule books available',
    title: 'Boys (8 pp.) & Girls (9 pp.) rule book PDFs are live',
    body: 'Separate official PDFs are available for Boys (8 sports) and Girls (9 sports, including Cricket, Throwball, Tug of War, and Kho-Kho).',
    actionLabel: 'Open rules',
    actionView: 'rules',
  },
];

export interface Landmark {
  name: string;
  note: string;
}

export const VADODARA_LANDMARKS: Landmark[] = [
  { name: 'Laxmi Vilas Palace', note: 'Historic royal residence and gardens in Vadodara.' },
  { name: 'Sayaji Baug (Kamati Baug)', note: 'Large public garden along the Vishwamitri riverfront.' },
  { name: 'Baroda Museum and Picture Gallery', note: 'Museum inside Sayaji Baug with art and natural history collections.' },
  { name: 'Sursagar Lake', note: 'Central lake in the old city.' },
  { name: 'EME Temple (Dakshinamurthy)', note: 'Geodesic-dome temple maintained by the Indian Army EME Corps.' },
];
