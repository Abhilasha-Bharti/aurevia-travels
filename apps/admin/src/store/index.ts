import { configureStore } from '@reduxjs/toolkit';
import destinationReducer from '@/features/destinations/store/destinationSlice';
import authReducer from '@/features/auth/store/authSlice';
import placeReducer from '@/features/places/store/placeSlice';
import hotelReducer from '@/features/hotels/store/hotelSlice';
import employeeReducer from '@/features/employees/store/employeeSlice';
import inquiryReducer from '@/features/inquiries/store/inquirySlice';

export const store = configureStore({
  reducer: {
    auth: authReducer,
    destinations: destinationReducer,
    places: placeReducer,
    hotels: hotelReducer,
    employees: employeeReducer,
    inquiries: inquiryReducer,
  },
  devTools: import.meta.env.DEV,
});

export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;
