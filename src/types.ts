export type ItemType = 'lost' | 'found';

export type ItemStatus = 'open' | 'reunited';

export type ItemCategory =
  | 'Electronics'
  | 'Eyewear'
  | 'Accessories'
  | 'Drinkware'
  | 'Keys & IDs'
  | 'Study Gear';

export type SpecimenKind =
  | 'laptop'
  | 'headphones'
  | 'glasses'
  | 'bottle'
  | 'keys'
  | 'calculator'
  | 'generic';

export type UserRole = 'Student' | 'Faculty' | 'Library Staff' | 'Campus Security';

export interface UserProfile {
  id: string;
  fullName: string;
  email: string;
  role: UserRole;
  department: string;
  campusZone: string;
  phone: string;
  bio: string;
  avatarUrl: string | null;
  createdAt: string;
}

export interface CatalogItem {
  id: string;
  accessionCode: string;
  type: ItemType;
  status: ItemStatus;
  title: string;
  description: string;
  category: ItemCategory;
  location: string;
  campusZone: string;
  dateTime: string;
  photoUrl: string | null;
  specimenKind: SpecimenKind;
  tags: string[];
  distinctiveFeature?: string;
  contactName: string;
  contactInfo: string;
  ownerUserId?: string;
  aiAnalyzed?: boolean;
  isMock?: boolean;
}

export type MatchTier = 'Strong Match' | 'Likely Match' | 'Possible Match';

export type MatchStatus = 'pending' | 'confirmed' | 'dismissed';

export interface ItemMatch {
  id: string;
  lostItemId: string;
  foundItemId: string;
  confidence: number;
  tier: MatchTier;
  explanation: string;
  sharedTraits: string[];
  status: MatchStatus;
  source: 'initial' | 'gemini';
  updatedAt: string;
}

export type ActiveView =
  | 'dashboard'
  | 'matches'
  | 'report-lost'
  | 'report-found'
  | 'login'
  | 'profile';

export interface PhotoAnalysisResult {
  title: string;
  description: string;
  category: ItemCategory;
  tags: string[];
  distinctiveFeatures: string;
}

export const ITEM_CATEGORIES: ItemCategory[] = [
  'Electronics',
  'Eyewear',
  'Accessories',
  'Drinkware',
  'Keys & IDs',
  'Study Gear',
];

export const CAMPUS_ZONES: string[] = [
  'Main Science Library',
  'Engineering Hall',
  'Student Union Café',
  'University Recreation Center',
  'Humanities Quad',
  'Mathematics Building',
  'Central Reading Room',
  'Arts & Design Pavilion',
];

export const USER_ROLES: UserRole[] = [
  'Student',
  'Faculty',
  'Library Staff',
  'Campus Security',
];
