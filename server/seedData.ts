export interface ServerCatalogItem {
  id: string;
  accessionCode: string;
  type: 'lost' | 'found';
  status: 'open' | 'reunited';
  title: string;
  description: string;
  category:
    | 'Electronics'
    | 'Eyewear'
    | 'Accessories'
    | 'Drinkware'
    | 'Keys & IDs'
    | 'Study Gear';
  location: string;
  campusZone: string;
  dateTime: string;
  photoUrl: string | null;
  specimenKind:
    | 'laptop'
    | 'headphones'
    | 'glasses'
    | 'bottle'
    | 'keys'
    | 'calculator'
    | 'generic';
  tags: string[];
  distinctiveFeature?: string;
  contactName: string;
  contactInfo: string;
  ownerUserId?: string;
  aiAnalyzed?: boolean;
  isMock?: boolean;
}

export interface ServerItemMatch {
  id: string;
  lostItemId: string;
  foundItemId: string;
  confidence: number;
  tier: 'Strong Match' | 'Likely Match' | 'Possible Match';
  explanation: string;
  sharedTraits: string[];
  status: 'pending' | 'confirmed' | 'dismissed';
  source: 'initial' | 'gemini';
  updatedAt: string;
}

export const SEED_ITEMS: ServerCatalogItem[] = [
  {
    id: 'item-lst-101',
    accessionCode: 'LST-101',
    type: 'lost',
    status: 'open',
    title: 'Silver 14-inch MacBook Pro with Botanical Fern Decals',
    description:
      'Left on the long oak study table near the north leaded-glass windows on the 3rd floor quiet wing while stepping down to pick up course reserves. Two matte green botanical leaf stickers sit on the silver lid.',
    category: 'Electronics',
    location: 'Main Science Library, 3rd Floor Quiet Study Wing',
    campusZone: 'Main Science Library',
    dateTime: '2026-12-08T14:20',
    photoUrl: '/src/assets/images/lost_macbook_library_1796886607205.jpg',
    specimenKind: 'laptop',
    tags: ['silver aluminum', '14-inch laptop', 'green botanical stickers', 'study wing'],
    distinctiveFeature: 'Two matte sage-green botanical fern decals on the aluminum lid',
    contactName: 'Maya Chen',
    contactInfo: 'm.chen@campus.edu',
    aiAnalyzed: true,
    isMock: true,
  },
  {
    id: 'item-fnd-201',
    accessionCode: 'FND-201',
    type: 'found',
    status: 'open',
    title: 'Silver Aluminum Laptop with Green Leaf Stickers on Lid',
    description:
      'Turned in to the main circulation desk after being left unattended at Carrel 14 on the third floor quiet reading wing. Sleek silver chassis with small green botanical leaf decals arranged on the upper lid.',
    category: 'Electronics',
    location: 'Main Science Library, Circulation & Inquiries Desk',
    campusZone: 'Main Science Library',
    dateTime: '2026-12-08T15:05',
    photoUrl: '/src/assets/images/found_macbook_desk_1796886609678.jpg',
    specimenKind: 'laptop',
    tags: ['silver laptop', 'green leaf decals', 'library desk', 'carrel 14'],
    distinctiveFeature: 'Cluster of matte green botanical leaf decals on a silver aluminum shell',
    contactName: 'Library Circulation Staff',
    contactInfo: 'circulation@library.campus.edu',
    aiAnalyzed: true,
    isMock: true,
  },
  {
    id: 'item-lst-102',
    accessionCode: 'LST-102',
    type: 'lost',
    status: 'open',
    title: 'Sony Matte Black Over-Ear Noise-Canceling Headphones',
    description:
      'Misplaced immediately after the 10:30 AM Structural Mechanics lecture in Auditorium B. Left resting on the timber folding desk in Row 6, near the center aisle. Subtle bronze Sony wordmark on the hinge.',
    category: 'Electronics',
    location: 'Engineering Hall, Auditorium B (Row 6)',
    campusZone: 'Engineering Hall',
    dateTime: '2026-12-08T11:45',
    photoUrl: '/src/assets/images/lost_headphones_hall_1796886608290.jpg',
    specimenKind: 'headphones',
    tags: ['sony', 'matte black', 'wireless headphones', 'over-ear'],
    distinctiveFeature: 'Matte black over-ear wireless design with bronze Sony arm branding',
    contactName: 'Daniel Okafor',
    contactInfo: 'd.okafor@campus.edu',
    aiAnalyzed: true,
    isMock: true,
  },
  {
    id: 'item-fnd-202',
    accessionCode: 'FND-202',
    type: 'found',
    status: 'open',
    title: 'Matte Black Sony Wireless Headphones in Charcoal Fabric Case',
    description:
      'Collected by custodial staff outside Lecture Hall B during midday room turnover and logged at the Engineering Hall atrium desk. Matte black over-ear Sony headphones neatly zipped inside a dark charcoal woven case.',
    category: 'Electronics',
    location: 'Engineering Hall, Ground Atrium Security Desk',
    campusZone: 'Engineering Hall',
    dateTime: '2026-12-08T12:30',
    photoUrl: '/src/assets/images/found_headphones_case_1796886608504.jpg',
    specimenKind: 'headphones',
    tags: ['sony headphones', 'matte black', 'charcoal fabric case', 'lecture b'],
    distinctiveFeature: 'Sony over-ear matte black headphones stored in a charcoal woven travel case',
    contactName: 'Engineering Hall Desk',
    contactInfo: 'enghall-desk@campus.edu',
    aiAnalyzed: true,
    isMock: true,
  },
  {
    id: 'item-lst-103',
    accessionCode: 'LST-103',
    type: 'lost',
    status: 'open',
    title: 'Amber Tortoiseshell Reading Glasses with Tan Leather Sleeve',
    description:
      'Left on the sunlit timber window table at the Student Union Café while finishing seminar readings. Warm honey-amber tortoiseshell acetate frames paired with a saddle-stitched camel leather slip pouch.',
    category: 'Eyewear',
    location: 'Student Union Café, East Window Tables',
    campusZone: 'Student Union Café',
    dateTime: '2026-12-09T09:35',
    photoUrl: '/src/assets/images/lost_glasses_cafe_1796886608757.jpg',
    specimenKind: 'glasses',
    tags: ['tortoiseshell', 'reading glasses', 'tan leather sleeve', 'amber frames'],
    distinctiveFeature: 'Round honey-amber tortoiseshell frames with stitched camel leather pouch',
    contactName: 'Claire Novak',
    contactInfo: 'c.novak@campus.edu',
    aiAnalyzed: true,
    isMock: true,
  },
  {
    id: 'item-fnd-203',
    accessionCode: 'FND-203',
    type: 'found',
    status: 'open',
    title: 'Tortoiseshell Optical Glasses Inside Camel Leather Slip Case',
    description:
      'Found by a barista clearing the sunlit east booths right before the 10 AM coffee rush. Warm amber tortoiseshell prescription glasses tucked halfway into a soft camel-colored stitched leather pouch.',
    category: 'Eyewear',
    location: 'Student Union Café, Espresso Counter',
    campusZone: 'Student Union Café',
    dateTime: '2026-12-09T10:05',
    photoUrl: '/src/assets/images/found_glasses_pouch_1796886609897.jpg',
    specimenKind: 'glasses',
    tags: ['amber tortoiseshell', 'optical glasses', 'camel leather case', 'union cafe'],
    distinctiveFeature: 'Honey tortoiseshell round frames inside a stitched tan leather slip case',
    contactName: 'Union Café Barista Desk',
    contactInfo: 'unioncafe@campus.edu',
    aiAnalyzed: true,
    isMock: true,
  },
  {
    id: 'item-lst-104',
    accessionCode: 'LST-104',
    type: 'lost',
    status: 'open',
    title: 'Sage Green 32oz Insulated Water Bottle with Rowing Club Decal',
    description:
      'Forgot my wide-mouth matte sage green stainless steel Hydro Flask on the concrete bleachers next to the turf practice field after morning conditioning. Has a faded cream university rowing oars vinyl decal near the base.',
    category: 'Drinkware',
    location: 'University Recreation Center, Turf Field Bleachers',
    campusZone: 'University Recreation Center',
    dateTime: '2026-12-07T08:15',
    photoUrl: null,
    specimenKind: 'bottle',
    tags: ['sage green', '32oz hydro flask', 'rowing decal', 'insulated steel'],
    distinctiveFeature: 'Matte sage 32oz steel bottle with cream campus rowing oars sticker',
    contactName: 'Liam Patel',
    contactInfo: 'l.patel@campus.edu',
    aiAnalyzed: false,
    isMock: true,
  },
  {
    id: 'item-fnd-204',
    accessionCode: 'FND-204',
    type: 'found',
    status: 'open',
    title: 'Olive Insulated Stainless Bottle with Crew Team Oars Sticker',
    description:
      'Picked up along the north entry bench between the turf bleachers and locker corridor. Wide-mouth 32oz matte sage-olive insulated steel flask with a black loop cap and a white varsity crew sticker near the bottom.',
    category: 'Drinkware',
    location: 'University Recreation Center, Athletics Locker Entry',
    campusZone: 'University Recreation Center',
    dateTime: '2026-12-07T09:00',
    photoUrl: null,
    specimenKind: 'bottle',
    tags: ['olive steel bottle', '32oz', 'crew oars sticker', 'black loop lid'],
    distinctiveFeature: '32oz olive-sage insulated flask with crossed oars decal near base',
    contactName: 'Rec Center Front Desk',
    contactInfo: 'reccenter@campus.edu',
    aiAnalyzed: false,
    isMock: true,
  },
  {
    id: 'item-lst-105',
    accessionCode: 'LST-105',
    type: 'lost',
    status: 'open',
    title: 'Brass Keyring with West Hall Dorm Fob & Cognac Leather Tassel',
    description:
      'Slipped out of my wool coat pocket somewhere along the stone benches near North Arch while walking from the seminar room. Includes two brass apartment keys, a charcoal RFID dorm fob, and a short cognac leather tassel.',
    category: 'Keys & IDs',
    location: 'Humanities Quad, Stone Bench near North Arch',
    campusZone: 'Humanities Quad',
    dateTime: '2026-12-09T16:10',
    photoUrl: null,
    specimenKind: 'keys',
    tags: ['brass keyring', 'dorm rfid fob', 'cognac leather tassel', 'two keys'],
    distinctiveFeature: 'Solid brass ring holding a dark RFID dorm fob and cognac leather tassel',
    contactName: 'Hannah Brooks',
    contactInfo: 'h.brooks@campus.edu',
    aiAnalyzed: false,
    isMock: true,
  },
  {
    id: 'item-fnd-205',
    accessionCode: 'FND-205',
    type: 'found',
    status: 'open',
    title: 'Graphite TI-84 Plus CE Graphing Calculator with Slide Cover',
    description:
      'Left underneath the second-row desk in Room 204 following the afternoon Linear Algebra exam. Matte graphite gray casing with matching hard slide-on cover and small initials "J.R." written faintly on the back label.',
    category: 'Study Gear',
    location: 'Mathematics Building, Room 204',
    campusZone: 'Mathematics Building',
    dateTime: '2026-12-09T17:20',
    photoUrl: null,
    specimenKind: 'calculator',
    tags: ['ti-84 plus ce', 'graphite calculator', 'slide cover', 'math building'],
    distinctiveFeature: 'Graphite TI-84 Plus CE with faint J.R. initials on rear sticker',
    contactName: 'Math Dept. Office',
    contactInfo: 'mathoffice@campus.edu',
    aiAnalyzed: false,
    isMock: true,
  },
];

export const SEED_MATCHES: ServerItemMatch[] = [
  {
    id: 'match-101-201',
    lostItemId: 'item-lst-101',
    foundItemId: 'item-fnd-201',
    confidence: 96,
    tier: 'Strong Match',
    explanation:
      'Both reports describe a silver aluminum laptop with green botanical leaf decals on the lid inside the Main Science Library 3rd Floor quiet study area, logged 45 minutes apart.',
    sharedTraits: [
      'Silver aluminum chassis',
      'Green botanical leaf decals',
      'Main Science Library 3F',
      '45 min apart',
    ],
    status: 'pending',
    source: 'initial',
    updatedAt: '2026-12-08T15:10:00Z',
  },
  {
    id: 'match-103-203',
    lostItemId: 'item-lst-103',
    foundItemId: 'item-fnd-203',
    confidence: 95,
    tier: 'Strong Match',
    explanation:
      'Exact visual alignment on warm amber tortoiseshell optical frames paired with a stitched camel leather slip pouch, recovered at the Student Union Café east booths 30 minutes after being left.',
    sharedTraits: [
      'Amber tortoiseshell frames',
      'Camel leather slip sleeve',
      'Student Union Café',
      '30 min apart',
    ],
    status: 'pending',
    source: 'initial',
    updatedAt: '2026-12-09T10:12:00Z',
  },
  {
    id: 'match-102-202',
    lostItemId: 'item-lst-102',
    foundItemId: 'item-fnd-202',
    confidence: 91,
    tier: 'Strong Match',
    explanation:
      'Matte black Sony over-ear wireless headphones reported missing from Engineering Hall Auditorium B match the pair recovered outside Lecture Hall B 45 minutes later.',
    sharedTraits: ['Sony matte black over-ear', 'Engineering Hall Lecture B', 'Same midday window'],
    status: 'pending',
    source: 'initial',
    updatedAt: '2026-12-08T12:38:00Z',
  },
  {
    id: 'match-104-204',
    lostItemId: 'item-lst-104',
    foundItemId: 'item-fnd-204',
    confidence: 87,
    tier: 'Strong Match',
    explanation:
      'Both entries refer to a 32oz matte sage/olive insulated stainless steel bottle bearing a varsity rowing oars decal near the base, located between the turf bleachers and locker entry at the Recreation Center.',
    sharedTraits: [
      '32oz sage-olive steel flask',
      'Rowing/crew oars decal',
      'University Recreation Center',
    ],
    status: 'pending',
    source: 'initial',
    updatedAt: '2026-12-07T09:15:00Z',
  },
];
