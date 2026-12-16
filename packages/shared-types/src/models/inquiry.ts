export type InquiryStatus = 'new' | 'contacted' | 'qualified' | 'converted' | 'closed';

export interface IInquiryStatusHistoryEntry {
  fromStatus: InquiryStatus;
  toStatus: InquiryStatus;
  changedBy: {
    id: string;
    email: string;
    role: string;
  };
  changedAt: string;
  note?: string;
}

export const INQUIRY_STATUS_TRANSITIONS: Record<InquiryStatus, readonly InquiryStatus[]> = {
  new: ['contacted', 'closed'],
  contacted: ['qualified', 'closed'],
  qualified: ['contacted', 'converted', 'closed'],
  closed: ['contacted'],
  converted: [],
} as const;

export interface IInquiry {
  id: string;
  destination?: string;
  destinationName?: string;
  name: string;
  email: string;
  phone?: string;
  travelersCount: number;
  preferredSeason?: string;
  estimatedBudget?: string;
  notes?: string;
  status: InquiryStatus;
  statusHistory?: IInquiryStatusHistoryEntry[];
  createdAt: string;
  updatedAt: string;
}
