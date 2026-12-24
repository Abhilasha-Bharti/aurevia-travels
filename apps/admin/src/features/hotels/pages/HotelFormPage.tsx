import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { BedDouble } from 'lucide-react';
import {
  Permission,
  type DestinationStatusValue,
  type IDestination,
  type IHotel,
  type IPlace,
} from '@aurevia/shared-types';
import { createHotelSchema } from '@aurevia/validation';
import type { AppDispatch, RootState } from '@/store';
import {
  clearError,
  clearSelected,
  createHotel,
  fetchHotelById,
  updateHotel,
} from '@/features/hotels/store/hotelSlice';
import { fetchDestinations } from '@/features/destinations/store/destinationSlice';
import { fetchPlaces } from '@/features/places/store/placeSlice';
import { hasPermission } from '@/lib/permissions';
import {
  Alert,
  Button,
  Input,
  Select,
  SkeletonCard,
  SkeletonText,
  Textarea,
} from '@/components/ui';
import { buttonVariants } from '@/components/ui/button-styles';
import {
  ConfirmDialog,
  ErrorState,
  FormSection,
  ModulePageHeader,
  StatusBadge,
} from '@/components/shared';
import { describeLookupError } from '@/components/shared/lookup-error';
import { MediaManager } from '../components/MediaManager';
import { RoomsManager } from '../components/RoomsManager';

interface FormValues {
  name: string;
  slug: string;
  destinationId: string;
  placeId: string;
  description: string;
  category: number;
  address: string;
  amenities: string;
  status: DestinationStatusValue;
  latitude: string;
  longitude: string;
}

const DEFAULT_VALUES: FormValues = {
  name: '',
  slug: '',
  destinationId: '',
  placeId: '',
  description: '',
  category: 3,
  address: '',
  amenities: '',
  status: 'draft',
  latitude: '',
  longitude: '',
};

function generateSlugString(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^\w\s-]/g, '')
    .replace(/[\s_]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
}

function buildInitialHotelValues(hotel: IHotel | null): FormValues {
  if (!hotel) return DEFAULT_VALUES;
  return {
    name: hotel.name,
    slug: hotel.slug,
    destinationId: hotel.destinationId,
    placeId: hotel.placeId ?? '',
    description: hotel.description ?? '',
    category: hotel.category ?? 3,
    address: hotel.address ?? '',
    amenities: (hotel.amenities ?? []).join(', '),
    status: hotel.status,
    latitude: hotel.location?.latitude?.toString() ?? '',
    longitude: hotel.location?.longitude?.toString() ?? '',
  };
}

/**
 * Admin Hotel Form Page
 *
 * Permission-gates supporting destination/place lookups (`LOW-01`),
 * enforces strict edit lookup error guards (`MED-04`), preserves entered edits while
 * room inventory loads (`MED-01`), and wraps MediaManager and RoomsManager.
 */
export function HotelFormPage() {
  const { id } = useParams<{ id: string }>();
  const isEditing = Boolean(id);
  const dispatch = useDispatch<AppDispatch>();

  const user = useSelector((state: RootState) => state.auth.user);
  const canReadRooms = hasPermission(user, Permission.ROOMS_READ);
  const canReadDestinations = hasPermission(user, Permission.DESTINATIONS_READ);
  const canReadPlaces = hasPermission(user, Permission.PLACES_READ);

  const {
    selectedHotel,
    isDetailLoading,
    detailError,
    detailErrorStatus,
    isSubmitting,
    error,
  } = useSelector((state: RootState) => state.hotels);
  const { destinations } = useSelector((state: RootState) => state.destinations);
  const { places } = useSelector((state: RootState) => state.places);

  useEffect(() => {
    if (canReadDestinations) {
      dispatch(fetchDestinations({ limit: 100 }));
    }
    if (canReadPlaces) {
      dispatch(fetchPlaces({ limit: 100 }));
    }
    if (isEditing && id) {
      dispatch(fetchHotelById(id));
    }
    return () => {
      dispatch(clearSelected());
      dispatch(clearError());
    };
  }, [dispatch, id, isEditing, canReadDestinations, canReadPlaces]);

  if (isEditing && id) {
    if (detailError && !isDetailLoading) {
      const classified = describeLookupError('hotel', detailErrorStatus, detailError);
      return (
        <div className="min-h-full pb-16">
          <ModulePageHeader
            eyebrow="Travel Inventory"
            title="Edit Hotel"
            description="Hotel details could not be loaded for editing."
            backLink={{ to: '/hotels', label: 'Back to Hotels' }}
          />
          <div className="mx-auto max-w-3xl space-y-4 px-4 pt-8 sm:px-6 lg:px-8">
            <ErrorState
              title={classified.title}
              message={classified.message}
              onRetry={classified.canRetry ? () => dispatch(fetchHotelById(id)) : undefined}
            />
            <div>
              <Link
                to="/hotels"
                className={buttonVariants({ variant: 'outline', size: 'md' })}
              >
                Return to Hotels
              </Link>
            </div>
          </div>
        </div>
      );
    }

    if (!selectedHotel || selectedHotel.id !== id) {
      return (
        <div
          className="mx-auto max-w-5xl space-y-6 px-4 py-8 sm:px-6 lg:px-8"
          role="status"
          aria-label="Loading hotel details"
        >
          <SkeletonCard />
          <SkeletonText lines={5} />
        </div>
      );
    }
  }

  const formKey = isEditing ? (selectedHotel?.id ?? 'edit-hotel') : 'new-hotel';

  return (
    <HotelFormInner
      key={formKey}
      id={id}
      isEditing={isEditing}
      selectedHotel={isEditing ? selectedHotel : null}
      destinations={destinations}
      places={places}
      canReadDestinations={canReadDestinations}
      canReadPlaces={canReadPlaces}
      canReadRooms={canReadRooms}
      isSubmitting={isSubmitting}
      serverError={error}
    />
  );
}

interface HotelFormInnerProps {
  id?: string;
  isEditing: boolean;
  selectedHotel: IHotel | null;
  destinations: IDestination[];
  places: IPlace[];
  canReadDestinations: boolean;
  canReadPlaces: boolean;
  canReadRooms: boolean;
  isSubmitting: boolean;
  serverError: string | null;
}

function HotelFormInner({
  id,
  isEditing,
  selectedHotel,
  destinations,
  places,
  canReadDestinations,
  canReadPlaces,
  canReadRooms,
  isSubmitting,
  serverError,
}: HotelFormInnerProps) {
  const navigate = useNavigate();
  const dispatch = useDispatch<AppDispatch>();

  const initialValues = useMemo(() => buildInitialHotelValues(selectedHotel), [selectedHotel]);

  const [values, setValues] = useState<FormValues>(initialValues);
  const [savedSnapshot, setSavedSnapshot] = useState<string>(() => JSON.stringify(initialValues));
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [slugAutoGenerated, setSlugAutoGenerated] = useState(!isEditing);
  const [success, setSuccess] = useState(false);
  const [localAlert, setLocalAlert] = useState<string | null>(null);
  const [showUnsavedDialog, setShowUnsavedDialog] = useState(false);

  const submitLockRef = useRef(false);
  const redirectTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (redirectTimeoutRef.current) clearTimeout(redirectTimeoutRef.current);
    };
  }, []);

  const formAlert = localAlert ?? serverError;
  const slugError =
    fieldErrors.slug ??
    (serverError && serverError.toLowerCase().includes('slug') ? serverError : undefined);

  const isDirty = useMemo(
    () => !success && JSON.stringify(values) !== savedSnapshot,
    [values, savedSnapshot, success],
  );

  useEffect(() => {
    if (!isDirty) return;
    const handleBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = '';
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [isDirty]);

  const destinationOptions = useMemo(() => {
    const opts = destinations.map((d) => ({ value: d.id, label: d.name }));
    if (values.destinationId && !opts.some((o) => o.value === values.destinationId)) {
      opts.unshift({
        value: values.destinationId,
        label: `Linked Destination (${values.destinationId})`,
      });
    }
    return opts;
  }, [destinations, values.destinationId]);

  const associatedPlaces = useMemo(
    () => places.filter((p) => p.destinationId === values.destinationId),
    [places, values.destinationId],
  );

  const placeOptions = useMemo(() => {
    const opts = associatedPlaces.map((p) => ({ value: p.id, label: p.name }));
    if (values.placeId && !opts.some((o) => o.value === values.placeId)) {
      opts.unshift({
        value: values.placeId,
        label: `Linked Place (${values.placeId})`,
      });
    }
    return opts;
  }, [associatedPlaces, values.placeId]);

  function handleNameChange(e: React.ChangeEvent<HTMLInputElement>) {
    const name = e.target.value;
    const nextValues: FormValues = { ...values, name };
    if (slugAutoGenerated && !isEditing) {
      nextValues.slug = generateSlugString(name);
    }
    setValues(nextValues);
    if (fieldErrors.name) {
      setFieldErrors((prev) => {
        const next = { ...prev };
        delete next.name;
        return next;
      });
    }
  }

  function handleSlugChange(e: React.ChangeEvent<HTMLInputElement>) {
    setSlugAutoGenerated(false);
    setValues((prev) => ({ ...prev, slug: e.target.value.toLowerCase().trim() }));
    if (fieldErrors.slug) {
      setFieldErrors((prev) => {
        const next = { ...prev };
        delete next.slug;
        return next;
      });
    }
  }

  function handleDestinationChange(e: React.ChangeEvent<HTMLSelectElement>) {
    const nextDestinationId = e.target.value;
    const currentPlace = places.find((p) => p.id === values.placeId);
    const nextPlaceId =
      currentPlace && currentPlace.destinationId === nextDestinationId ? values.placeId : '';

    setValues((prev) => ({
      ...prev,
      destinationId: nextDestinationId,
      placeId: nextPlaceId,
    }));
    if (fieldErrors.destinationId) {
      setFieldErrors((prev) => {
        const next = { ...prev };
        delete next.destinationId;
        return next;
      });
    }
  }

  function handleChange(
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>,
  ) {
    const target = e.target;
    const fieldName = target.name;
    const value = fieldName === 'category' ? Number(target.value) : target.value;

    setValues((prev) => ({ ...prev, [fieldName]: value }));
    if (fieldErrors[fieldName]) {
      setFieldErrors((prev) => {
        const next = { ...prev };
        delete next[fieldName];
        return next;
      });
    }
  }

  function validateForm() {
    const errors: Record<string, string> = {};
    const latTrim = values.latitude.trim();
    const lngTrim = values.longitude.trim();

    let location: { latitude: number; longitude: number } | undefined;
    if (latTrim || lngTrim) {
      if (!latTrim) {
        errors.latitude = 'Latitude is required when Longitude is specified.';
      }
      if (!lngTrim) {
        errors.longitude = 'Longitude is required when Latitude is specified.';
      }
      const latNum = Number(latTrim);
      const lngNum = Number(lngTrim);
      if (latTrim && (!Number.isFinite(latNum) || latNum < -90 || latNum > 90)) {
        errors.latitude = 'Latitude must be between -90 and 90.';
      }
      if (lngTrim && (!Number.isFinite(lngNum) || lngNum < -180 || lngNum > 180)) {
        errors.longitude = 'Longitude must be between -180 and 180.';
      }
      if (!errors.latitude && !errors.longitude) {
        location = { latitude: latNum, longitude: lngNum };
      }
    }

    const computedSlug = values.slug.trim() || generateSlugString(values.name);
    const candidatePayload = {
      name: values.name.trim(),
      slug: computedSlug || undefined,
      destinationId: values.destinationId,
      placeId: values.placeId || undefined,
      description: values.description.trim() || undefined,
      category: Number(values.category) || undefined,
      address: values.address.trim() || undefined,
      amenities: values.amenities
        ? values.amenities
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean)
        : [],
      status: values.status,
      location,
    };

    const parsed = createHotelSchema.safeParse(candidatePayload);
    if (!parsed.success) {
      for (const issue of parsed.error.issues) {
        const key = issue.path[0] ? String(issue.path[0]) : 'form';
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
    if (isSubmitting || submitLockRef.current) return;

    setLocalAlert(null);
    setSuccess(false);
    dispatch(clearError());

    const result = validateForm();
    if (!result.isValid || !result.data) {
      setLocalAlert('Please resolve the validation errors highlighted below before saving.');
      return;
    }

    submitLockRef.current = true;
    try {
      if (isEditing && id) {
        const res = await dispatch(updateHotel({ id, data: result.data }));
        if (updateHotel.fulfilled.match(res)) {
          setSuccess(true);
          setSavedSnapshot(JSON.stringify(values));
          redirectTimeoutRef.current = setTimeout(() => navigate('/hotels'), 1000);
        } else if (updateHotel.rejected.match(res)) {
          setLocalAlert((res.payload as string) || 'Failed to update hotel.');
        }
      } else {
        const res = await dispatch(createHotel(result.data));
        if (createHotel.fulfilled.match(res)) {
          setSuccess(true);
          setSavedSnapshot(JSON.stringify(values));
          const createdId = res.payload?.id;
          redirectTimeoutRef.current = setTimeout(() => {
            navigate(createdId ? `/hotels/${createdId}/edit` : '/hotels');
          }, 900);
        } else if (createHotel.rejected.match(res)) {
          setLocalAlert((res.payload as string) || 'Failed to create hotel.');
        }
      }
    } finally {
      submitLockRef.current = false;
    }
  }

  function handleNavigateAway() {
    if (isDirty) {
      setShowUnsavedDialog(true);
      return;
    }
    navigate('/hotels');
  }

  return (
    <div className="min-h-full pb-16">
      <ModulePageHeader
        eyebrow="Travel Inventory"
        title={isEditing ? 'Edit Hotel' : 'Create Hotel'}
        description={
          isEditing
            ? 'Update property profile, destination association, media gallery, and room configurations.'
            : 'Register a new partner accommodation linked to a destination. Newly created hotels default to Draft.'
        }
        backLink={{
          to: '/hotels',
          label: 'Back to Hotels',
          onClick: (e) => {
            if (isDirty) {
              e.preventDefault();
              setShowUnsavedDialog(true);
            }
          },
        }}
        actions={
          <div className="flex flex-wrap items-center gap-2.5">
            {isEditing && id && canReadRooms && (
              <Link
                to={`/hotels/${id}/rooms`}
                className={buttonVariants({ variant: 'outline', size: 'md' })}
              >
                <BedDouble className="h-4 w-4" aria-hidden="true" />
                <span>Dedicated Rooms View</span>
              </Link>
            )}
            <StatusBadge status={values.status} />
          </div>
        }
      />

      <div className="mx-auto max-w-5xl space-y-6 px-4 pt-6 sm:px-6 lg:px-8">
        {formAlert && (
          <Alert
            variant="error"
            title="Unable to save hotel"
            onDismiss={() => {
              setLocalAlert(null);
              dispatch(clearError());
            }}
          >
            {formAlert}
          </Alert>
        )}

        {success && (
          <Alert variant="success" title="Hotel saved">
            Hotel {isEditing ? 'updated' : 'created'} successfully. Redirecting…
          </Alert>
        )}

        <form onSubmit={handleSubmit} noValidate className="space-y-6">
          <FormSection
            title="Basic Information"
            description="Property name, destination hierarchy link, star rating, and lifecycle status."
          >
            <div className="grid gap-5 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <Input
                  id="hotel-name"
                  name="name"
                  label="Hotel Name"
                  required
                  value={values.name}
                  onChange={handleNameChange}
                  placeholder="e.g. Grand Aurevia Palace"
                  error={fieldErrors.name}
                />
              </div>

              <div className="sm:col-span-2">
                <div className="mb-1 flex items-center justify-between">
                  <span className="text-xs font-medium text-slate-600">URL Slug</span>
                  {!isEditing && (
                    <button
                      type="button"
                      onClick={() => {
                        setSlugAutoGenerated((prev) => {
                          const next = !prev;
                          if (next) {
                            setValues((curr) => ({
                              ...curr,
                              slug: generateSlugString(curr.name),
                            }));
                          }
                          return next;
                        });
                      }}
                      className="text-xs font-semibold text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                    >
                      {slugAutoGenerated ? 'Edit manually' : 'Auto-sync with name'}
                    </button>
                  )}
                </div>
                <Input
                  id="hotel-slug"
                  name="slug"
                  label="Slug"
                  value={values.slug}
                  onChange={handleSlugChange}
                  placeholder="grand-aurevia-palace"
                  className="font-mono"
                  error={slugError}
                  helperText={
                    slugError
                      ? undefined
                      : 'Auto-generated from name if left blank. Lowercase letters, numbers, and hyphens only.'
                  }
                />
              </div>

              <Select
                id="hotel-dest"
                name="destinationId"
                label="Destination"
                required
                value={values.destinationId}
                disabled={!canReadDestinations && destinationOptions.length === 0}
                onChange={handleDestinationChange}
                error={fieldErrors.destinationId}
                helperText={
                  !canReadDestinations
                    ? 'Destination catalog read permission is not assigned to your role.'
                    : undefined
                }
                options={[{ value: '', label: 'Select destination…' }, ...destinationOptions]}
              />

              <Select
                id="hotel-place"
                name="placeId"
                label="Associated Place (Optional)"
                value={values.placeId}
                onChange={handleChange}
                disabled={!values.destinationId || (!canReadPlaces && placeOptions.length === 0)}
                helperText={
                  !canReadPlaces
                    ? 'Places catalog read permission is not assigned to your role.'
                    : values.destinationId
                      ? `${associatedPlaces.length} place${associatedPlaces.length === 1 ? '' : 's'} available in selected destination.`
                      : 'Choose a destination first to filter places.'
                }
                options={[{ value: '', label: 'None' }, ...placeOptions]}
              />

              <Select
                id="hotel-category"
                name="category"
                label="Star Category"
                value={String(values.category)}
                onChange={handleChange}
                error={fieldErrors.category}
                options={[1, 2, 3, 4, 5].map((n) => ({
                  value: String(n),
                  label: `${n} Star`,
                }))}
              />

              <Select
                id="hotel-status"
                name="status"
                label="Publication Status"
                value={values.status}
                onChange={handleChange}
                error={fieldErrors.status}
                options={[
                  { value: 'draft', label: 'Draft (internal only)' },
                  { value: 'published', label: 'Published (visible on website)' },
                  { value: 'archived', label: 'Archived (soft-deleted)' },
                ]}
              />
            </div>
          </FormSection>

          <FormSection
            title="Details, Amenities &amp; Location"
            description="Property narrative, street address, geographic coordinates, and amenities."
          >
            <div className="space-y-5">
              <Textarea
                id="hotel-description"
                name="description"
                label="Description"
                rows={4}
                maxLength={5000}
                value={values.description}
                onChange={handleChange}
                placeholder="Describe architectural character, hospitality highlights, and surroundings…"
                error={fieldErrors.description}
              />

              <Textarea
                id="hotel-address"
                name="address"
                label="Street Address"
                rows={2}
                maxLength={500}
                value={values.address}
                onChange={handleChange}
                placeholder="Full street address or landmark directions…"
                error={fieldErrors.address}
              />

              <div className="grid gap-5 sm:grid-cols-2">
                <Input
                  id="hotel-latitude"
                  name="latitude"
                  label="Latitude"
                  type="number"
                  step="any"
                  value={values.latitude}
                  onChange={handleChange}
                  placeholder="e.g. 24.5854"
                  error={fieldErrors.latitude}
                  helperText="Optional coordinate between -90 and 90."
                />
                <Input
                  id="hotel-longitude"
                  name="longitude"
                  label="Longitude"
                  type="number"
                  step="any"
                  value={values.longitude}
                  onChange={handleChange}
                  placeholder="e.g. 73.7125"
                  error={fieldErrors.longitude}
                  helperText="Optional coordinate between -180 and 180."
                />
              </div>

              <Input
                id="hotel-amenities"
                name="amenities"
                label="Amenities (comma-separated)"
                value={values.amenities}
                onChange={handleChange}
                placeholder="e.g. Spa, Infinity Pool, Heritage Dining, Wi-Fi"
                error={fieldErrors.amenities}
                helperText="Up to 50 amenities separated by commas."
              />
            </div>
          </FormSection>

          <FormSection
            title="Hotel Media Gallery"
            description="Upload photographs, arrange display sequence, and set the primary property cover."
          >
            {isEditing && id ? (
              <MediaManager hotelId={id} />
            ) : (
              <Alert variant="info" title="Gallery unlocks after creation">
                Save this hotel first to upload photographs, edit alt text, and designate the cover image.
              </Alert>
            )}
          </FormSection>

          <FormSection
            title="Hotel Room Types"
            description="Manage suites and room categories associated with this property."
          >
            {!isEditing || !id ? (
              <Alert variant="info" title="Room catalog unlocks after creation">
                Save this hotel first, then add and configure room types associated with it.
              </Alert>
            ) : canReadRooms ? (
              <RoomsManager
                hotelId={id}
                hotelName={selectedHotel?.name ?? values.name}
                lockHotelSelection
                embedded
              />
            ) : (
              <Alert variant="warning" title="Rooms access restricted">
                Your role does not include room catalog permissions (<code>rooms:read</code>).
              </Alert>
            )}
          </FormSection>

          <div className="sticky bottom-3 z-sticky flex flex-col-reverse items-stretch justify-end gap-3 rounded-xl border border-ivory-border bg-white/95 p-4 shadow-md backdrop-blur-xs sm:flex-row sm:items-center">
            <Button
              variant="outline"
              size="lg"
              onClick={handleNavigateAway}
              disabled={isSubmitting}
            >
              Cancel
            </Button>
            <Button
              id="hotel-form-submit"
              type="submit"
              variant="primary"
              size="lg"
              isLoading={isSubmitting}
              loadingText={isEditing ? 'Updating Hotel…' : 'Creating Hotel…'}
            >
              {isEditing ? 'Update Hotel' : 'Create Hotel'}
            </Button>
          </div>
        </form>
      </div>

      <ConfirmDialog
        isOpen={showUnsavedDialog}
        title="Discard unsaved hotel changes?"
        description="You have modified hotel fields that have not been saved yet."
        secondaryDescription="If you leave now, your unsaved changes will be lost."
        confirmLabel="Discard changes"
        cancelLabel="Keep editing"
        confirmVariant="destructive"
        onConfirm={() => {
          setShowUnsavedDialog(false);
          navigate('/hotels');
        }}
        onCancel={() => setShowUnsavedDialog(false)}
      />
    </div>
  );
}
