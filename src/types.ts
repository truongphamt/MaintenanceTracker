export type ItemCategory = 'home' | 'car' | 'person' | 'other';

export interface Attachment {
  id: string;
  name: string;
  type: string;
  size: number;
  dataUrl: string;
}

export interface ServiceRecord {
  id: string;
  date: string;
  notes: string;
  /** Person or company who completed the service. */
  performedBy?: string;
  cost?: number;
  attachments?: Attachment[];
}

export interface ScheduledService {
  id: string;
  dueDate: string;
  notes: string;
  /** True once its alert was cleared, so the same alert is not raised again. */
  notified: boolean;
  /** Created by moving a recurring service forward, not entered by the user. */
  auto?: boolean;
}

export type ServiceStatus = 'current' | 'due-soon' | 'overdue' | 'no-history';

export type IntervalUnit = 'days' | 'months' | 'years';

export interface ServiceInterval {
  value: number;
  unit: IntervalUnit;
}

export interface SubItem {
  id: string;
  name: string;
  /**
   * Legacy field. New data uses `interval`. Kept so previously saved
   * localStorage records continue to compute next-due correctly.
   */
  intervalDays?: number;
  interval?: ServiceInterval;
  notes?: string;
  history: ServiceRecord[];
  scheduled: ScheduledService[];
}

export interface MaintenanceItem {
  id: string;
  name: string;
  category: ItemCategory;
  icon?: string;
  /** Freeform note shown on the item detail screen. */
  notes?: string;
  subItems: SubItem[];
  createdAt: string;
}

export interface Notification {
  id: string;
  itemId: string;
  subItemId: string;
  message: string;
  dueDate: string;
  read: boolean;
  createdAt: string;
}

export type InsuranceType = 'home' | 'auto' | 'life' | 'health' | 'other';

export interface InsurancePolicy {
  id: string;
  type: InsuranceType;
  provider: string;
  policyNumber: string;
  groupNumber?: string;
  holderName: string;
  effectiveDate: string;
  expirationDate: string;
  premium?: number;
  premiumFrequency?: 'monthly' | 'quarterly' | 'semi-annual' | 'annual';
  deductible?: number;
  coverageAmount?: number;
  agentName?: string;
  agentPhone?: string;
  claimsPhone?: string;
  notes?: string;
  cardImageData?: string;
  linkedItemIds?: string[];
  createdAt: string;
}
