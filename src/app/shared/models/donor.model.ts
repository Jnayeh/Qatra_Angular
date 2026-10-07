export type BloodType =
  | 'A_POSITIVE'
  | 'A_NEGATIVE'
  | 'B_POSITIVE'
  | 'B_NEGATIVE'
  | 'AB_POSITIVE'
  | 'AB_NEGATIVE'
  | 'O_POSITIVE'
  | 'O_NEGATIVE'
  | 'UNKNOWN';

export type AvailabilityStatus =
  | 'AVAILABLE'
  | 'TEMPORARILY_UNAVAILABLE'
  | 'VACATION_MODE'
  | 'PERMANENTLY_RESTRICTED';

export type DonorStatus =
  | 'ACTIVE'
  | 'PENDING_DELETION'
  | 'INACTIVE'
  | 'DELETED';

export type NotificationFrequency =
  | 'IMMEDIATE'
  | 'DAILY_DIGEST'
  | 'EMERGENCY_ONLY'
  | 'DISABLED';

export interface QuietHours {
  start: string;
  end: string;
}

export interface NotificationPreferences {
  frequency: NotificationFrequency;
  quietHours: QuietHours | null;
  allowEmergencyNotifications: boolean;
  maxNotificationDistanceKm: number;
}

export interface DonorProfile {
  id: number;
  userId: number;
  bloodType: BloodType;
  bloodTypeVerified: boolean;
  profileComplete: boolean;
  permanentlyRestricted: boolean;
  restrictionReason: string | null;
  flaggedForManualReview: boolean;
  reliabilityScore: number;
  totalDonations: number;
  availability: AvailabilityStatus;
  latitude: number | null;
  longitude: number | null;
  city: string | null;
  country: string | null;
  eligibleFromDate: string | null;
  notificationPreferences: NotificationPreferences;
  createdAt: string;
  updatedAt: string;
}

export interface DonorDetail {
  id: number;
  userId: number;
  bloodType: BloodType;
  bloodTypeVerified: boolean;
  latitude: number | null;
  longitude: number | null;
  city: string | null;
  availability: AvailabilityStatus;
  notificationPreferences: NotificationPreferences | null;
  permanentlyRestricted: boolean;
  restrictionReason: string | null;
  flaggedForManualReview: boolean;
  reliabilityScore: number | null;
  eligibleFromDate: string | null;
  profileComplete: boolean;
  totalDonations: number;
  healthQuestionnaire: HealthQuestionnaire | null;
  createdAt: string;
  updatedAt: string;
}

export interface ImpactSummary {
  totalDonations: number;
  milestones: string[];
  donationsByType: Record<string, number>;
  monthlyDonations: Record<string, number>;
}

export interface HealthQuestionnaire {
  id: number;
  donorId: number;
  hasChronicIllness: boolean;
  lastSurgeryAt: string | null;
  lastTravelAt: string | null;
  lastTattooOrPiercingAt: string | null;
  onMedication: boolean;
  medicalConditionsDetails: string | null;
  medicationDetails: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface Certificate {
  id: number;
  appointmentId: number;
  donorName: string;
  centerName: string;
  mlCollected: number;
  donationDate: string;
  downloadUrl: string;
}

export interface EligibilityStatus {
  eligible: boolean;
  eligibleFromDate: string | null;
  reason: string | null;
}
