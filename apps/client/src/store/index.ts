import { configureStore } from '@reduxjs/toolkit';
import authReducer from '@/features/auth/store/authSlice';
import destinationReducer from '@/features/destinations/store/destinationSlice';
import placeReducer from '@/features/places/store/placeSlice';
import hotelReducer from '@/features/hotels/store/hotelSlice';
import tripPlanningReducer from '../features/trip-planning/store/tripPlanningSlice';

export const store = configureStore({
  reducer: {
    auth: authReducer,
    clientDestinations: destinationReducer,
    clientPlaces: placeReducer,
    clientHotels: hotelReducer,
    tripPlanning: tripPlanningReducer,
  },
  devTools: import.meta.env.DEV,
});

export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;
