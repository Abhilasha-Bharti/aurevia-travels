import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import { employeeApi } from '../api/employee.api';
import type { IEmployee, PaginationMeta } from '@aurevia/shared-types';
import type { EmployeeQueryInput, CreateEmployeeInput, UpdateEmployeeInput, UpdateEmployeeStatusInput } from '@aurevia/validation';

export interface EmployeeState {
  employees: IEmployee[];
  pagination: PaginationMeta | null;
  selectedEmployee: IEmployee | null;
  isLoading: boolean;
  error: string | null;
}

const initialState: EmployeeState = {
  employees: [],
  pagination: null,
  selectedEmployee: null,
  isLoading: false,
  error: null,
};

export const fetchEmployees = createAsyncThunk(
  'employees/fetchAll',
  async (params: EmployeeQueryInput, { rejectWithValue }) => {
    try {
      return await employeeApi.getEmployees(params);
    } catch (error: any) {
      return rejectWithValue(error.response?.data?.error?.message || 'Failed to fetch employees');
    }
  }
);

export const fetchEmployee = createAsyncThunk(
  'employees/fetchOne',
  async (id: string, { rejectWithValue }) => {
    try {
      return await employeeApi.getEmployee(id);
    } catch (error: any) {
      return rejectWithValue(error.response?.data?.error?.message || 'Failed to fetch employee');
    }
  }
);

export const createEmployee = createAsyncThunk(
  'employees/create',
  async (payload: CreateEmployeeInput, { rejectWithValue }) => {
    try {
      return await employeeApi.createEmployee(payload);
    } catch (error: any) {
      return rejectWithValue(error.response?.data?.error?.message || 'Failed to create employee');
    }
  }
);

export const updateEmployee = createAsyncThunk(
  'employees/update',
  async ({ id, payload }: { id: string; payload: UpdateEmployeeInput }, { rejectWithValue }) => {
    try {
      return await employeeApi.updateEmployee(id, payload);
    } catch (error: any) {
      return rejectWithValue(error.response?.data?.error?.message || 'Failed to update employee');
    }
  }
);

export const updateEmployeeStatus = createAsyncThunk(
  'employees/updateStatus',
  async ({ id, payload }: { id: string; payload: UpdateEmployeeStatusInput }, { rejectWithValue }) => {
    try {
      return await employeeApi.updateEmployeeStatus(id, payload);
    } catch (error: any) {
      return rejectWithValue(error.response?.data?.error?.message || 'Failed to update status');
    }
  }
);

const employeeSlice = createSlice({
  name: 'employees',
  initialState,
  reducers: {
    clearSelectedEmployee: (state) => {
      state.selectedEmployee = null;
    },
  },
  extraReducers: (builder) => {
    builder
      // Fetch Employees
      .addCase(fetchEmployees.pending, (state) => {
        state.isLoading = true;
        state.error = null;
      })
      .addCase(fetchEmployees.fulfilled, (state, action) => {
        state.isLoading = false;
        state.employees = action.payload.data;
        state.pagination = action.payload.pagination;
      })
      .addCase(fetchEmployees.rejected, (state, action) => {
        state.isLoading = false;
        state.error = action.payload as string;
      })
      // Fetch Employee
      .addCase(fetchEmployee.fulfilled, (state, action) => {
        state.selectedEmployee = action.payload;
      })
      // Create Employee
      .addCase(createEmployee.fulfilled, (state, action) => {
        state.employees.unshift(action.payload);
      })
      // Update Employee
      .addCase(updateEmployee.fulfilled, (state, action) => {
        const index = state.employees.findIndex(e => e.id === action.payload.id);
        if (index !== -1) {
          state.employees[index] = action.payload;
        }
        if (state.selectedEmployee?.id === action.payload.id) {
          state.selectedEmployee = action.payload;
        }
      })
      // Update Status
      .addCase(updateEmployeeStatus.fulfilled, (state, action) => {
        const index = state.employees.findIndex(e => e.id === action.payload.id);
        if (index !== -1) {
          state.employees[index] = action.payload;
        }
        if (state.selectedEmployee?.id === action.payload.id) {
          state.selectedEmployee = action.payload;
        }
      });
  },
});

export const { clearSelectedEmployee } = employeeSlice.actions;
export default employeeSlice.reducer;
