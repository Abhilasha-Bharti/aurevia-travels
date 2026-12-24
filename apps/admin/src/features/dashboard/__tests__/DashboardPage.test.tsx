// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import { MemoryRouter } from 'react-router-dom';
import {
  RolePermissions,
  UserRole,
  UserStatus,
  type AuthUser,
} from '@aurevia/shared-types';
import authReducer from '@/features/auth/store/authSlice';
import { dashboardApi } from '../api/dashboard.api';
import { inquiryApi } from '@/features/inquiries/api/inquiry.api';
import { listPlacesAdmin } from '@/features/places/api/place.api';
import { listHotelsAdmin } from '@/features/hotels/api/hotel.api';
import { employeeApi } from '@/features/employees/api/employee.api';
import { DashboardPage } from '../pages/DashboardPage';

vi.mock('../api/dashboard.api', () => ({
  dashboardApi: { getOverview: vi.fn() },
}));

vi.mock('@/features/inquiries/api/inquiry.api', () => ({
  inquiryApi: { getInquiries: vi.fn() },
}));

vi.mock('@/features/places/api/place.api', () => ({
  listPlacesAdmin: vi.fn(),
}));

vi.mock('@/features/hotels/api/hotel.api', () => ({
  listHotelsAdmin: vi.fn(),
}));

vi.mock('@/features/employees/api/employee.api', () => ({
  employeeApi: { getEmployees: vi.fn() },
}));

function buildUser(role: AuthUser['role']): AuthUser {
  return {
    id: `${role}-1`,
    email: `${role}@aurevia.com`,
    firstName: 'Neha',
    lastName: 'Kapoor',
    role,
    status: UserStatus.ACTIVE,
    permissions: RolePermissions[role],
  };
}

function renderDashboard(user: AuthUser) {
  const store = configureStore({
    reducer: { auth: authReducer },
    preloadedState: {
      auth: {
        user,
        isAuthenticated: true,
        isInitialized: true,
        isLoading: false,
        error: null,
      },
    },
  });

  return render(
    <Provider store={store}>
      <MemoryRouter>
        <DashboardPage />
      </MemoryRouter>
    </Provider>,
  );
}

beforeEach(() => {
  vi.clearAllMocks();
});

afterEach(() => {
  cleanup();
});

describe('DashboardPage — Role-Aware Real Metrics & States', () => {
  it('renders loading skeletons then displays full metrics for Admin', async () => {
    vi.mocked(dashboardApi.getOverview).mockResolvedValueOnce({
      destinations: { total: 4, published: 2, draft: 1, archived: 1 },
      recentActivity: {
        destinations: [
          {
            id: 'dest-1',
            name: 'Udaipur',
            slug: 'udaipur',
            status: 'published',
            createdAt: '2026-12-01T10:00:00.000Z',
            updatedAt: '2026-12-10T10:00:00.000Z',
          },
        ],
      },
    });
    vi.mocked(inquiryApi.getInquiries).mockResolvedValueOnce({
      success: true,
      data: [
        {
          id: 'inq-1',
          name: 'Rohan Sharma',
          email: 'rohan@example.com',
          destinationName: 'Udaipur',
          travelersCount: 2,
          status: 'new',
          createdAt: '2026-12-11T10:00:00.000Z',
          updatedAt: '2026-12-11T10:00:00.000Z',
        },
      ],
      pagination: { page: 1, limit: 5, total: 7, totalPages: 2, hasNext: true, hasPrev: false },
      meta: { timestamp: '2026-12-20T00:00:00.000Z' },
    });
    vi.mocked(listPlacesAdmin).mockResolvedValueOnce({
      success: true,
      data: [],
      pagination: { page: 1, limit: 1, total: 12, totalPages: 12, hasNext: true, hasPrev: false },
    });
    vi.mocked(listHotelsAdmin).mockResolvedValueOnce({
      success: true,
      data: [],
      pagination: { page: 1, limit: 1, total: 5, totalPages: 5, hasNext: true, hasPrev: false },
    });
    vi.mocked(employeeApi.getEmployees).mockResolvedValueOnce({
      success: true,
      data: [],
      pagination: { page: 1, limit: 1, total: 9, totalPages: 9, hasNext: true, hasPrev: false },
      meta: { timestamp: '2026-12-20T00:00:00.000Z' },
    });

    renderDashboard(buildUser(UserRole.ADMIN));
    expect(screen.getByRole('status', { name: 'Loading dashboard' })).toBeInTheDocument();

    await waitFor(() => {
      expect(screen.getByText('Welcome back, Neha')).toBeInTheDocument();
    });

    // Quick actions must render semantic navigation links with zero nested interactive <button> elements
    const addDestLink = screen.getByRole('link', { name: 'Add Destination' });
    expect(addDestLink).toHaveAttribute('href', '/destinations/new');
    expect(addDestLink.querySelector('button')).toBeNull();
    expect(screen.getByRole('link', { name: 'Add Place' })).toHaveAttribute('href', '/places/new');
    expect(screen.getByRole('link', { name: 'Add Hotel' })).toHaveAttribute('href', '/hotels/new');

    expect(screen.getByText('Udaipur')).toBeInTheDocument();
    expect(screen.getByText('Rohan Sharma')).toBeInTheDocument();
    expect(screen.getByText('12')).toBeInTheDocument();
    expect(screen.getByText('Internal Staff')).toBeInTheDocument();
  });

  it('scopes API calls and quick actions to Sales Executive permissions', async () => {
    vi.mocked(dashboardApi.getOverview).mockResolvedValueOnce({
      destinations: { total: 0, published: 0, draft: 0, archived: 0 },
      recentActivity: { destinations: [] },
    });
    vi.mocked(inquiryApi.getInquiries).mockResolvedValueOnce({
      success: true,
      data: [],
      pagination: { page: 1, limit: 5, total: 0, totalPages: 0, hasNext: false, hasPrev: false },
      meta: { timestamp: '2026-12-20T00:00:00.000Z' },
    });
    vi.mocked(listPlacesAdmin).mockResolvedValueOnce({
      success: true,
      data: [],
      pagination: { page: 1, limit: 1, total: 0, totalPages: 0, hasNext: false, hasPrev: false },
    });
    vi.mocked(listHotelsAdmin).mockResolvedValueOnce({
      success: true,
      data: [],
      pagination: { page: 1, limit: 1, total: 0, totalPages: 0, hasNext: false, hasPrev: false },
    });

    renderDashboard(buildUser(UserRole.SALES_EXECUTIVE));

    await waitFor(() => {
      expect(screen.getByText('No trip inquiries submitted yet')).toBeInTheDocument();
    });

    // Sales Executive lacks USERS_READ and DESTINATIONS_CREATE
    expect(employeeApi.getEmployees).not.toHaveBeenCalled();
    expect(screen.queryByText('Internal Staff')).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Add Destination' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Add Destination' })).not.toBeInTheDocument();
  });

  it('displays honest error recovery when permitted endpoints fail and retries cleanly', async () => {
    vi.mocked(dashboardApi.getOverview).mockRejectedValueOnce(new Error('Network error'));

    renderDashboard(buildUser(UserRole.FINANCE_MANAGER));

    await waitFor(() => {
      expect(screen.getByText('Unable to load dashboard data')).toBeInTheDocument();
    });

    vi.mocked(dashboardApi.getOverview).mockResolvedValueOnce({
      destinations: { total: 0, published: 0, draft: 0, archived: 0 },
      recentActivity: { destinations: [] },
    });

    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));

    await waitFor(() => {
      expect(screen.getByText('Role-Scoped Operations Workspace')).toBeInTheDocument();
    });
  });

  it('shows honest metric unavailable fallback when a secondary feed fails', async () => {
    vi.mocked(dashboardApi.getOverview).mockResolvedValueOnce({
      destinations: { total: 3, published: 3, draft: 0, archived: 0 },
      recentActivity: { destinations: [] },
    });
    vi.mocked(inquiryApi.getInquiries).mockRejectedValueOnce(new Error('Timeout'));
    vi.mocked(listPlacesAdmin).mockResolvedValueOnce({
      success: true,
      data: [],
      pagination: { page: 1, limit: 1, total: 4, totalPages: 4, hasNext: true, hasPrev: false },
    });
    vi.mocked(listHotelsAdmin).mockResolvedValueOnce({
      success: true,
      data: [],
      pagination: { page: 1, limit: 1, total: 2, totalPages: 2, hasNext: true, hasPrev: false },
    });
    vi.mocked(employeeApi.getEmployees).mockResolvedValueOnce({
      success: true,
      data: [],
      pagination: { page: 1, limit: 1, total: 1, totalPages: 1, hasNext: false, hasPrev: false },
      meta: { timestamp: '2026-12-20T00:00:00.000Z' },
    });

    renderDashboard(buildUser(UserRole.SUPER_ADMIN));

    await waitFor(() => {
      expect(screen.getByText('Partial dashboard metrics')).toBeInTheDocument();
    });
    expect(screen.getByText('Metric unavailable')).toBeInTheDocument();
    expect(screen.getByText('Inquiry feed could not be loaded right now.')).toBeInTheDocument();
  });
});
