import { createSlice, PayloadAction } from '@reduxjs/toolkit';
import type { ITripPlanningRequest } from '@aurevia/shared-types';

export interface TripPlanningState {
  draft: ITripPlanningRequest;
  currentStep: number;
  completedSteps: number[];
  isSubmitted: boolean;
  submissionResult: {
    id: string;
    message: string;
  } | null;
}

const initialState: TripPlanningState = {
  draft: {
    destinationId: null,
    startDate: null,
    endDate: null,
    flexibleDates: false,
    travelers: {
      adults: 2,
      children: 0,
    },
    budget: {
      amount: null,
      currency: 'INR',
      type: 'total',
    },
    travelStyles: [],
  },
  currentStep: 1, // 1-indexed for UI logic (1-6)
  completedSteps: [],
  isSubmitted: false,
  submissionResult: null,
};

export const tripPlanningSlice = createSlice({
  name: 'tripPlanning',
  initialState,
  reducers: {
    updateDraft: (state, action: PayloadAction<Partial<ITripPlanningRequest>>) => {
      state.draft = { ...state.draft, ...action.payload };
    },
    updateTravelers: (state, action: PayloadAction<Partial<ITripPlanningRequest['travelers']>>) => {
      state.draft.travelers = { ...state.draft.travelers, ...action.payload };
    },
    updateBudget: (state, action: PayloadAction<Partial<ITripPlanningRequest['budget']>>) => {
      state.draft.budget = { ...state.draft.budget, ...action.payload };
    },
    nextStep: (state) => {
      if (!state.completedSteps.includes(state.currentStep)) {
        state.completedSteps.push(state.currentStep);
      }
      state.currentStep += 1;
    },
    prevStep: (state) => {
      if (state.currentStep > 1) {
        state.currentStep -= 1;
      }
    },
    goToStep: (state, action: PayloadAction<number>) => {
      state.currentStep = action.payload;
    },
    submitPlanning: (
      state,
      action: PayloadAction<{ id: string; message: string } | undefined>,
    ) => {
      state.isSubmitted = true;
      if (action.payload) {
        state.submissionResult = action.payload;
      }
    },
    resetPlanning: () => {
      return initialState;
    },
  },
});

export const {
  updateDraft,
  updateTravelers,
  updateBudget,
  nextStep,
  prevStep,
  goToStep,
  submitPlanning,
  resetPlanning,
} = tripPlanningSlice.actions;

export default tripPlanningSlice.reducer;
