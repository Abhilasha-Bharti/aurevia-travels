// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { configureStore } from '@reduxjs/toolkit';
import { Provider } from 'react-redux';
import {
  RolePermissions,
  UserRole,
  UserStatus,
  type AuthUser,
} from '@aurevia/shared-types';
import authReducer from '@/features/auth/store/authSlice';
import hotelReducer from '@/features/hotels/store/hotelSlice';
import { ConfirmDialog } from '../ConfirmDialog';
import { EntityDetailModal } from '../EntityDetailModal';
import { RoomFormModal } from '@/features/hotels/components/RoomFormModal';

const superAdminUser: AuthUser = {
  id: 'admin-1',
  email: 'admin@aurevia.com',
  firstName: 'Aarav',
  lastName: 'Mehta',
  role: UserRole.SUPER_ADMIN,
  status: UserStatus.ACTIVE,
  permissions: RolePermissions[UserRole.SUPER_ADMIN],
};

function createRoomModalStore() {
  return configureStore({
    reducer: {
      auth: authReducer,
      hotels: hotelReducer,
    },
    preloadedState: {
      auth: {
        user: superAdminUser,
        isAuthenticated: true,
        isInitialized: true,
        isLoading: false,
        error: null,
      },
    },
  });
}

describe('Modal accessibility containment and focus restoration (MED-02)', () => {
  afterEach(() => {
    cleanup();
    document.body.innerHTML = '';
  });

  it('ConfirmDialog isolates background, wraps Tab/Shift+Tab, blocks Escape while loading, preserves focus on re-render, and restores trigger focus', () => {
    const onConfirm = vi.fn();

    function ConfirmHarness() {
      const [isOpen, setIsOpen] = useState(false);
      const [isLoading, setIsLoading] = useState(false);
      const [renderTick, setRenderTick] = useState(0);

      return (
        <div>
          <main data-testid="background-main">
            <button type="button" onClick={() => setIsOpen(true)}>
              Open Confirm Trigger
            </button>
            <button type="button">Background Action</button>
          </main>

          <ConfirmDialog
            isOpen={isOpen}
            isLoading={isLoading}
            title="Archive Destination?"
            description={`Render tick ${renderTick}: confirm archiving this item.`}
            confirmLabel="Archive"
            cancelLabel="Keep"
            confirmButtonId="confirm-test-btn"
            cancelButtonId="cancel-test-btn"
            onConfirm={() => {
              onConfirm();
              setIsLoading(true);
            }}
            onCancel={() => {
              setIsLoading(false);
              setIsOpen(false);
            }}
          />

          <button
            id="rerender-harness-btn"
            type="button"
            onClick={() => setRenderTick((n) => n + 1)}
          >
            Force Parent Re-render
          </button>
        </div>
      );
    }

    const { container } = render(<ConfirmHarness />);
    const trigger = screen.getByRole('button', { name: 'Open Confirm Trigger' });
    trigger.focus();
    expect(document.activeElement).toBe(trigger);

    fireEvent.click(trigger);

    const dialog = screen.getByRole('dialog', { name: 'Archive Destination?' });
    expect(dialog).toBeInTheDocument();

    const cancelBtn = document.getElementById('cancel-test-btn') as HTMLButtonElement;
    const confirmBtn = document.getElementById('confirm-test-btn') as HTMLButtonElement;
    const closeIconBtn = screen.getByRole('button', { name: 'Close confirmation dialog' });

    // Initial focus lands safely on cancel action
    expect(document.activeElement).toBe(cancelBtn);

    // Background body sibling container is isolated with inert + aria-hidden while portal dialog is open
    expect((container as HTMLElement & { inert?: boolean }).inert).toBe(true);
    expect(container).toHaveAttribute('aria-hidden', 'true');

    // Tab forward from last button wraps cleanly to first button
    confirmBtn.focus();
    fireEvent.keyDown(document, { key: 'Tab' });
    expect(document.activeElement).toBe(closeIconBtn);

    // Shift+Tab from first button wraps cleanly to last button
    fireEvent.keyDown(document, { key: 'Tab', shiftKey: true });
    expect(document.activeElement).toBe(confirmBtn);

    // Re-rendering with a fresh inline callback must not reset/steal focus back to cancelBtn
    fireEvent.click(document.getElementById('rerender-harness-btn') as HTMLElement);
    expect(document.activeElement).toBe(confirmBtn);

    // Escape closes when idle, restores inert/aria-hidden, and returns focus to the trigger
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect((container as HTMLElement & { inert?: boolean }).inert).toBe(false);
    expect(container).not.toHaveAttribute('aria-hidden');
    expect(document.activeElement).toBe(trigger);

    // Re-open, enter loading state, and confirm Escape does NOT dismiss while submitting
    fireEvent.click(trigger);
    fireEvent.click(document.getElementById('confirm-test-btn') as HTMLButtonElement);
    expect(onConfirm).toHaveBeenCalledTimes(1);
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.getByRole('dialog', { name: 'Archive Destination?' })).toBeInTheDocument();
  });

  it('EntityDetailModal isolates background, traps focus inside dialog, and restores trigger focus on Escape', () => {
    function DetailHarness() {
      const [isOpen, setIsOpen] = useState(false);

      return (
        <div>
          <button type="button" onClick={() => setIsOpen(true)}>
            Inspect Entity
          </button>
          <EntityDetailModal
            isOpen={isOpen}
            title="Oberoi Udaivilas"
            subtitle="/hotels/oberoi-udaivilas"
            onClose={() => setIsOpen(false)}
          >
            <p>Luxury lakeside heritage resort.</p>
          </EntityDetailModal>
        </div>
      );
    }

    render(<DetailHarness />);
    const trigger = screen.getByRole('button', { name: 'Inspect Entity' });
    trigger.focus();
    fireEvent.click(trigger);

    const dialog = screen.getByRole('dialog', { name: 'Oberoi Udaivilas' });
    expect(dialog).toBeInTheDocument();

    const closeHeaderBtn = screen.getByRole('button', { name: 'Close details dialog' });
    const closeFooterBtn = screen.getByRole('button', { name: 'Close' });
    expect(document.activeElement).toBe(closeHeaderBtn);

    fireEvent.keyDown(document, { key: 'Tab', shiftKey: true });
    expect(document.activeElement).toBe(closeFooterBtn);

    fireEvent.keyDown(document, { key: 'Tab' });
    expect(document.activeElement).toBe(closeHeaderBtn);

    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(document.activeElement).toBe(trigger);
  });

  it('RoomFormModal isolates background, wraps Tab/Shift+Tab, and restores focus to trigger on Escape', () => {
    const store = createRoomModalStore();

    function RoomHarness() {
      const [isOpen, setIsOpen] = useState(false);

      return (
        <Provider store={store}>
          <div>
            <button type="button" onClick={() => setIsOpen(true)}>
              Open Room Modal
            </button>
            {isOpen && (
              <RoomFormModal
                hotelId="hotel-1"
                hotelName="Grand Palace"
                existingRoom={null}
                lockHotelSelection
                onClose={() => setIsOpen(false)}
              />
            )}
          </div>
        </Provider>
      );
    }

    render(<RoomHarness />);
    const trigger = screen.getByRole('button', { name: 'Open Room Modal' });
    trigger.focus();
    fireEvent.click(trigger);

    const dialog = screen.getByRole('dialog', { name: 'Add Room Type' });
    expect(dialog).toBeInTheDocument();

    const closeIcon = screen.getByRole('button', { name: 'Close room dialog' });
    const submitBtn = screen.getByRole('button', { name: 'Save Room' });
    expect(document.activeElement).toBe(closeIcon);

    // Shift+Tab from first control wraps directly to last focusable control ("Save Room")
    fireEvent.keyDown(document, { key: 'Tab', shiftKey: true });
    expect(document.activeElement).toBe(submitBtn);

    // Tab forward from last control wraps directly to first focusable control (closeIcon)
    fireEvent.keyDown(document, { key: 'Tab' });
    expect(document.activeElement).toBe(closeIcon);

    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(document.activeElement).toBe(trigger);
  });
});
