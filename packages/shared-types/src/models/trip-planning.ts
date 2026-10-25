export interface ITripPlanningRequest {
  destinationId: string | null;
  startDate: string | null;
  endDate: string | null;
  flexibleDates: boolean;
  travelers: {
    adults: number;
    children: number;
  };
  budget: {
    amount: number | null;
    currency: 'INR';
    type: 'total';
  };
  travelStyles: string[];
}
