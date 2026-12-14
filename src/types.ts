export type ContractStatus = 'Active' | 'Expiring' | 'Expired' | 'Terminated' | 'In Renewal' | 'Draft' | 'Archived';
export type RiskLevel = 'Low' | 'Medium' | 'High';

export interface Document {
  id: string;
  name: string;
  size: string;
  uploadedAt: string;
}

export interface Note {
  id: string;
  date: string;
  author: string;
  text: string;
}

export interface Milestone {
  id: string;
  title: string;
  date: string;
  completed: boolean;
}

export interface Reminder {
  id: string;
  daysBefore: number;
  sent: boolean;
  date: string;
  label: string;
}

export interface ContractAuditLog {
  id: string;
  date: string;
  action: string;
  operator: string;
  details: string;
}

export interface Contract {
  id: string;
  referenceNumber: string;
  title: string;
  vendorName: string;
  department: string;
  startDate: string;
  endDate: string;
  managerEmail?: string;
  status: ContractStatus;
  category: string;
  description: string;
  riskLevel: RiskLevel;
  reminderSchedule: Reminder[];
  documents: Document[];
  notes: Note[];
  milestones: Milestone[];
  auditLogs: ContractAuditLog[];
}

export interface AuditTrailEntry {
  id: string;
  timestamp: string;
  action: string;
  category: string;
  operator: string;
  targetId?: string;
  targetName?: string;
  prevValues?: string;
  newValues?: string;
}

export interface SystemLogEntry {
  id: string;
  timestamp: string;
  level: 'info' | 'warn' | 'error' | 'success';
  module: string;
  message: string;
}

export interface Vendor {
  id: string;
  name: string;
  contactPerson: string;
  email: string;
  phone: string;
  activeContractsCount: number;
  riskRating: 'A' | 'B' | 'C' | 'D' | 'F';
  address: string;
}

export interface EmailNotificationLog {
  id: string;
  date: string;
  time?: string;
  sender?: string;
  recipient: string;
  subject: string;
  status: 'Sent' | 'Failed' | 'Queued';
  contractId: string;
  contractTitle: string;
  retryCount: number;
  errorMessage?: string;
}

export interface EmailConfig {
  senderEmail: string;
  recipientEmail: string;
  smtpHost: string;
  smtpPort: string;
  encryption: 'SSL' | 'TLS' | 'None';
  appName: string;
  smtpPassword?: string;
}
