import { useId, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useDispatch, useSelector } from 'react-redux';
import { X } from 'lucide-react';
import { createRoomSchema } from '@aurevia/validation';
import type { DestinationStatusValue, IHotel, IRoom } from '@aurevia/shared-types';
import type { AppDispatch, RootState } from '@/store';
import { useModalAccessibility } from '@/components/shared';
import { Alert, Button, Input, Select, Textarea } from '@/components/ui';
import { clearRoomsError, createRoom, updateRoom } from '../store/hotelSlice';

interface RoomFormModalProps {
  hotelId: string;
  hotelName?: string;
  hotels?: IHotel[];
  lockHotelSelection?: boolean;
  existingRoom: IRoom | null;
  onClose: () => void;
  onSaved?: (savedHotelId: string) => void;
}

/**
 * Wrapper modal mounting a cleanly keyed inner form so React resets form state
 * automatically when switching between rooms without useEffect setState cascades.
 */
export function RoomFormModal(props: RoomFormModalProps) {
  return <RoomFormModalInner key={props.existingRoom?.id ?? 'new-room'} {...props} />;
}

function RoomFormModalInner({
  hotelId,
  hotelName,
  hotels = [],
  lockHotelSelection = false,
  existingRoom,
  onClose,
  onSaved,
}: RoomFormModalProps) {
  const dispatch = useDispatch<AppDispatch>();
  const { isRoomSubmitting, roomsError } = useSelector((state: RootState) => state.hotels);

  const titleId = useId();
  const dialogRef = useRef<HTMLDivElement>(null);
  const closeBtnRef = useRef<HTMLButtonElement>(null);
  const submitLockRef = useRef(false);

  const [selectedHotelId, setSelectedHotelId] = useState(existingRoom?.hotelId || hotelId);
  const [name, setName] = useState(existingRoom?.name || '');
  const [description, setDescription] = useState(existingRoom?.description || '');
  const [bedType, setBedType] = useState(existingRoom?.bedType || '');
  const [adults, setAdults] = useState(String(existingRoom?.occupancy?.adults ?? 2));
  const [children, setChildren] = useState(String(existingRoom?.occupancy?.children ?? 0));
  const [amenities, setAmenities] = useState((existingRoom?.amenities ?? []).join(', '));
  const [status, setStatus] = useState<DestinationStatusValue>(existingRoom?.status ?? 'draft');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [localAlert, setLocalAlert] = useState<string | null>(null);

  useModalAccessibility({
    isOpen: true,
    dialogRef,
    initialFocusRef: closeBtnRef,
    canDismiss: !isRoomSubmitting,
    onClose,
  });

  const formAlert = localAlert ?? roomsError;

  const hotelOptions = useMemo(() => {
    const list = hotels.map((h) => ({ value: h.id, label: h.name }));
    const activeId = selectedHotelId || hotelId;
    if (activeId && !list.some((item) => item.value === activeId)) {
      list.unshift({ value: activeId, label: hotelName || `Hotel (${activeId})` });
    }
    return list;
  }, [hotels, selectedHotelId, hotelId, hotelName]);

  function clearFieldError(field: string) {
    if (fieldErrors[field]) {
      setFieldErrors((prev) => {
        const next = { ...prev };
        delete next[field];
        return next;
      });
    }
  }

  function validateForm() {
    const errors: Record<string, string> = {};
    const parsedAdults = Number(adults);
    const parsedChildren = Number(children);

    if (!Number.isInteger(parsedAdults) || parsedAdults < 1 || parsedAdults > 20) {
      errors.adults = 'Max adults must be a whole number between 1 and 20.';
    }
    if (!Number.isInteger(parsedChildren) || parsedChildren < 0 || parsedChildren > 20) {
      errors.children = 'Max children must be a whole number between 0 and 20.';
    }

    const candidate = {
      hotelId: selectedHotelId,
      name: name.trim(),
      description: description.trim() || undefined,
      bedType: bedType.trim() || undefined,
      occupancy: {
        adults: Number.isInteger(parsedAdults) ? parsedAdults : 2,
        children: Number.isInteger(parsedChildren) ? parsedChildren : 0,
      },
      amenities: amenities
        ? amenities
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean)
        : [],
      status,
    };

    const parsed = createRoomSchema.safeParse(candidate);
    if (!parsed.success) {
      for (const issue of parsed.error.issues) {
        const path0 = issue.path[0] ? String(issue.path[0]) : 'form';
        const path1 = issue.path[1] ? String(issue.path[1]) : '';
        const key = path0 === 'occupancy' && path1 ? path1 : path0;
        if (!errors[key]) {
          errors[key] = issue.message;
        }
      }
    }

    setFieldErrors(errors);
    return {
      isValid: Object.keys(errors).length === 0 && parsed.success,
      data: parsed.success ? parsed.data : undefined,
    };
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (isRoomSubmitting || submitLockRef.current) return;

    setLocalAlert(null);
    dispatch(clearRoomsError());

    const validation = validateForm();
    if (!validation.isValid || !validation.data) {
      setLocalAlert('Please resolve the validation errors highlighted below.');
      return;
    }

    submitLockRef.current = true;
    try {
      const action = existingRoom
        ? await dispatch(updateRoom({ id: existingRoom.id, data: validation.data }))
        : await dispatch(
            createRoom({ hotelId: validation.data.hotelId, data: validation.data }),
          );

      if (createRoom.fulfilled.match(action) || updateRoom.fulfilled.match(action)) {
        onSaved?.(validation.data.hotelId);
        onClose();
      } else if (action.payload) {
        setLocalAlert(String(action.payload));
      }
    } finally {
      submitLockRef.current = false;
    }
  }

  const modalContent = (
    <div
      className="fixed inset-0 z-modal flex items-center justify-center bg-primary-900/60 p-4 backdrop-blur-xs"
      onClick={(e) => {
        if (e.target === e.currentTarget && !isRoomSubmitting) {
          onClose();
        }
      }}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-xl border border-ivory-border bg-white shadow-lg outline-none"
      >
        <div className="flex items-center justify-between border-b border-ivory-border bg-ivory/60 px-5 py-4 sm:px-6">
          <div>
            <h2 id={titleId} className="font-display text-lg font-semibold text-slate-900">
              {existingRoom ? 'Edit Room Type' : 'Add Room Type'}
            </h2>
            <p className="mt-0.5 text-xs text-slate-600">
              Configure room category, occupancy capacity, amenities, and publication status.
            </p>
          </div>
          <button
            ref={closeBtnRef}
            type="button"
            onClick={onClose}
            disabled={isRoomSubmitting}
            aria-label="Close room dialog"
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-slate-200/70 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:opacity-50"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} noValidate className="flex flex-1 flex-col overflow-hidden">
          <div className="flex-1 space-y-4 overflow-y-auto px-5 py-5 sm:px-6">
            {formAlert && (
              <Alert
                variant="error"
                title="Unable to save room"
                onDismiss={() => {
                  setLocalAlert(null);
                  dispatch(clearRoomsError());
                }}
              >
                {formAlert}
              </Alert>
            )}

            <Select
              id="room-hotel-id"
              label="Associated Hotel"
              required
              value={selectedHotelId}
              disabled={lockHotelSelection || isRoomSubmitting}
              onChange={(e) => {
                setSelectedHotelId(e.target.value);
                clearFieldError('hotelId');
              }}
              error={fieldErrors.hotelId}
              helperText={
                lockHotelSelection
                  ? 'Scoped to the hotel currently open in the editor.'
                  : 'Select the parent hotel for this room category.'
              }
              options={[{ value: '', label: 'Select a hotel…' }, ...hotelOptions]}
            />

            <Input
              id="room-name"
              label="Room Name / Type"
              required
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                clearFieldError('name');
              }}
              placeholder="e.g. Maharaja Lakeview Suite"
              error={fieldErrors.name}
            />

            <Textarea
              id="room-description"
              label="Description"
              rows={3}
              maxLength={5000}
              value={description}
              onChange={(e) => {
                setDescription(e.target.value);
                clearFieldError('description');
              }}
              placeholder="Room layout, views, architectural accents, and included hospitality features…"
              error={fieldErrors.description}
            />

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Input
                id="room-bed-type"
                label="Bed Type"
                value={bedType}
                maxLength={100}
                onChange={(e) => {
                  setBedType(e.target.value);
                  clearFieldError('bedType');
                }}
                placeholder="e.g. King, Queen, Twin"
                error={fieldErrors.bedType}
              />

              <Select
                id="room-status"
                label="Publication Status"
                value={status}
                onChange={(e) => setStatus(e.target.value as DestinationStatusValue)}
                options={[
                  { value: 'draft', label: 'Draft (internal only)' },
                  { value: 'published', label: 'Published (visible)' },
                  { value: 'archived', label: 'Archived' },
                ]}
              />
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Input
                id="room-adults"
                label="Max Adults"
                type="number"
                required
                min={1}
                max={20}
                step={1}
                value={adults}
                onChange={(e) => {
                  setAdults(e.target.value);
                  clearFieldError('adults');
                }}
                error={fieldErrors.adults}
                helperText="Whole number from 1 to 20."
              />

              <Input
                id="room-children"
                label="Max Children"
                type="number"
                required
                min={0}
                max={20}
                step={1}
                value={children}
                onChange={(e) => {
                  setChildren(e.target.value);
                  clearFieldError('children');
                }}
                error={fieldErrors.children}
                helperText="Whole number from 0 to 20."
              />
            </div>

            <Input
              id="room-amenities"
              label="Amenities (comma-separated)"
              value={amenities}
              onChange={(e) => {
                setAmenities(e.target.value);
                clearFieldError('amenities');
              }}
              placeholder="e.g. Private Balcony, Butler Service, Rain Shower"
              error={fieldErrors.amenities}
              helperText="Up to 50 amenities separated by commas."
            />
          </div>

          <div className="flex flex-col-reverse gap-2.5 border-t border-ivory-border bg-ivory/60 px-5 py-3.5 sm:flex-row sm:justify-end sm:px-6">
            <Button
              variant="outline"
              size="md"
              onClick={onClose}
              disabled={isRoomSubmitting}
            >
              Cancel
            </Button>
            <Button
              id="room-form-submit"
              type="submit"
              variant="primary"
              size="md"
              isLoading={isRoomSubmitting}
              loadingText="Saving Room…"
            >
              {existingRoom ? 'Save Changes' : 'Save Room'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );

  return typeof document !== 'undefined'
    ? createPortal(modalContent, document.body)
    : modalContent;
}
