import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { Globe, RotateCcw, Sparkles } from 'lucide-react';
import type { DestinationStatusValue, ICountry, IDestination, IRegion } from '@aurevia/shared-types';
import { createDestinationSchema } from '@aurevia/validation';
import type { AppDispatch, RootState } from '@/store';
import {
  clearError,
  clearSelected,
  createDestination,
  fetchCountries,
  fetchDestinationById,
  updateDestination,
} from '@/features/destinations/store/destinationSlice';
import * as destinationApi from '@/features/destinations/api/destination.api';
import {
  Alert,
  Badge,
  Button,
  Checkbox,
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
  FeaturedBadge,
  FormSection,
  ModulePageHeader,
  StatusBadge,
} from '@/components/shared';
import { describeLookupError } from '@/components/shared/lookup-error';
import { MediaManager } from '../components/MediaManager';
import { useDestinationMediaQueue } from '../hooks/useDestinationMediaQueue';

interface FormValues {
  name: string;
  slug: string;
  countryId: string;
  regionId: string;
  description: string;
  shortDescription: string;
  status: DestinationStatusValue;
  isFeatured: boolean;
  sortOrder: number;
  altitude: string;
  seoTitle: string;
  seoDescription: string;
  tags: string;
  bestTimeToVisit: string;
}

const DEFAULT_VALUES: FormValues = {
  name: '',
  slug: '',
  countryId: '',
  regionId: '',
  description: '',
  shortDescription: '',
  status: 'draft',
  isFeatured: false,
  sortOrder: 0,
  altitude: '',
  seoTitle: '',
  seoDescription: '',
  tags: '',
  bestTimeToVisit: '',
};

const REGION_TYPE_LABELS: Record<string, string> = {
  STATE: 'State',
  UNION_TERRITORY: 'Union Territory',
  PROVINCE: 'Province',
  TERRITORY: 'Territory',
  REGION: 'Region',
  OTHER: 'Division',
};

function formatRegionOptionLabel(region: IRegion): string {
  const typeLabel = region.type ? REGION_TYPE_LABELS[region.type] : undefined;
  return typeLabel ? `${region.name} (${typeLabel})` : region.name;
}

function generateSlugString(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^\w\s-]/g, '')
    .replace(/[\s_]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
}

function parseCommaList(raw: string, lowercase = false): string[] {
  return raw
    .split(',')
    .map((item) => (lowercase ? item.trim().toLowerCase() : item.trim()))
    .filter(Boolean);
}

function resolveEntityId(raw: unknown): string {
  if (typeof raw === 'string') return raw;
  if (raw && typeof raw === 'object') {
    const obj = raw as { id?: string; _id?: string };
    return obj.id || obj._id || '';
  }
  return '';
}

function buildInitialValues(
  destination: IDestination | null,
  regions: IRegion[],
): FormValues {
  if (!destination) return DEFAULT_VALUES;

  const regionId = resolveEntityId(destination.region);
  const directCountryId = resolveEntityId(destination.country);
  const matchedRegion = regions.find((r) => r.id === regionId);

  return {
    name: destination.name ?? '',
    slug: destination.slug ?? '',
    countryId: directCountryId || matchedRegion?.country || '',
    regionId,
    description: destination.description ?? '',
    shortDescription: destination.shortDescription ?? '',
    status: destination.status ?? 'draft',
    isFeatured: Boolean(destination.isFeatured),
    sortOrder: destination.sortOrder ?? 0,
    altitude:
      destination.altitude !== undefined && destination.altitude !== null
        ? String(destination.altitude)
        : '',
    seoTitle: destination.seoTitle ?? '',
    seoDescription: destination.seoDescription ?? '',
    tags: (destination.tags ?? []).join(', '),
    bestTimeToVisit: (destination.bestTimeToVisit ?? []).join(', '),
  };
}

/**
 * Admin Destination Form Page (Create & Edit)
 *
 * - Supports global Country -> Region cascading via API with race-safe cancellation
 * - Clears stale Region selection when switching Countries
 * - Supports Countries with subdivisions (India States/UTs, international Provinces/etc.)
 *   and Countries without subdivisions cleanly without forcing fake Region rows
 * - Preserves manual slugs, clears optional Edit text safely, and guards invalid lookups
 */
export function DestinationFormPage() {
  const { id } = useParams<{ id: string }>();
  const isEditing = Boolean(id);
  const dispatch = useDispatch<AppDispatch>();

  const {
    selectedDestination,
    countries,
    regions,
    isDetailLoading,
    detailError,
    detailErrorStatus,
    isSubmitting,
    error,
  } = useSelector((state: RootState) => state.destinations);

  const [hierarchyLoading, setHierarchyLoading] = useState(true);
  const [hierarchyError, setHierarchyError] = useState<string | null>(null);

  const loadHierarchy = useCallback(() => {
    setHierarchyError(null);
    return dispatch(fetchCountries())
      .unwrap()
      .catch(() => {
        setHierarchyError('Could not load countries catalog.');
      })
      .finally(() => {
        setHierarchyLoading(false);
      });
  }, [dispatch]);

  useEffect(() => {
    let active = true;
    dispatch(fetchCountries())
      .unwrap()
      .catch(() => {
        if (active) {
          setHierarchyError('Could not load countries catalog.');
        }
      })
      .finally(() => {
        if (active) setHierarchyLoading(false);
      });

    if (isEditing && id) {
      dispatch(fetchDestinationById(id));
    }

    return () => {
      active = false;
      dispatch(clearSelected());
      dispatch(clearError());
    };
  }, [dispatch, id, isEditing]);

  const formBreadcrumbs = useMemo(
    () => [
      { label: 'Overview', to: '/dashboard' },
      { label: 'Destinations', to: '/destinations' },
      { label: isEditing ? 'Edit Destination' : 'Create Destination' },
    ],
    [isEditing],
  );

  if (isEditing && id) {
    if (detailError && !isDetailLoading) {
      const classified = describeLookupError('destination', detailErrorStatus, detailError);
      return (
        <div className="min-h-full pb-16">
          <ModulePageHeader
            eyebrow="Travel Inventory"
            title="Edit Destination"
            description="Destination details could not be loaded for editing."
            breadcrumbs={formBreadcrumbs}
            backLink={{ to: '/destinations', label: 'Back to Destinations' }}
          />
          <div className="mx-auto max-w-3xl space-y-4 px-4 pt-8 sm:px-6 lg:px-8">
            <ErrorState
              title={classified.title}
              message={classified.message}
              onRetry={classified.canRetry ? () => dispatch(fetchDestinationById(id)) : undefined}
            />
            <div>
              <Link
                to="/destinations"
                className={buttonVariants({ variant: 'outline', size: 'md' })}
              >
                Return to Destinations
              </Link>
            </div>
          </div>
        </div>
      );
    }

    if (!selectedDestination || selectedDestination.id !== id) {
      return (
        <div className="min-h-full pb-16">
          <ModulePageHeader
            eyebrow="Travel Inventory"
            title="Edit Destination"
            description="Loading destination details and regional taxonomy…"
            breadcrumbs={formBreadcrumbs}
            backLink={{ to: '/destinations', label: 'Back to Destinations' }}
          />
          <div
            className="mx-auto max-w-5xl space-y-6 px-4 py-8 sm:px-6 lg:px-8"
            role="status"
            aria-label="Loading destination details"
          >
            <SkeletonCard />
            <SkeletonText lines={5} />
          </div>
        </div>
      );
    }
  }

  const formKey = isEditing ? (selectedDestination?.id ?? 'edit-destination') : 'new-destination';

  return (
    <DestinationFormInner
      key={formKey}
      id={id}
      isEditing={isEditing}
      selectedDestination={isEditing ? selectedDestination : null}
      countries={countries}
      regions={regions}
      hierarchyLoading={hierarchyLoading}
      hierarchyError={hierarchyError}
      onRetryHierarchy={loadHierarchy}
      isSubmitting={isSubmitting}
      serverError={error}
      breadcrumbs={formBreadcrumbs}
    />
  );
}

interface DestinationFormInnerProps {
  id?: string;
  isEditing: boolean;
  selectedDestination: IDestination | null;
  countries: ICountry[];
  regions: IRegion[];
  hierarchyLoading: boolean;
  hierarchyError: string | null;
  onRetryHierarchy: () => void;
  isSubmitting: boolean;
  serverError: string | null;
  breadcrumbs: readonly { label: string; to?: string }[];
}

function DestinationFormInner({
  id,
  isEditing,
  selectedDestination,
  countries,
  regions,
  hierarchyLoading,
  hierarchyError,
  onRetryHierarchy,
  isSubmitting,
  serverError,
  breadcrumbs,
}: DestinationFormInnerProps) {
  const navigate = useNavigate();
  const dispatch = useDispatch<AppDispatch>();

  const initialValues = useMemo(
    () => buildInitialValues(selectedDestination, regions),
    // Initialize form state from loaded entity; live region inference below handles async regions
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [selectedDestination],
  );

  const [values, setValues] = useState<FormValues>(initialValues);
  const [savedSnapshot, setSavedSnapshot] = useState<string>(() => JSON.stringify(initialValues));
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [slugAutoGenerated, setSlugAutoGenerated] = useState(!isEditing);
  const [countryTouched, setCountryTouched] = useState(false);
  const countryTouchedRef = useRef(false);

  // Per-country API-fetched region state prevents stale options across country switches
  const [scopedCountryId, setScopedCountryId] = useState<string | null>(() =>
    isEditing && initialValues.countryId ? initialValues.countryId : null,
  );
  const [scopedRegions, setScopedRegions] = useState<IRegion[] | null>(null);
  const [regionsLoading, setRegionsLoading] = useState(() =>
    Boolean(isEditing && (initialValues.countryId || initialValues.regionId)),
  );
  const [regionsError, setRegionsError] = useState<string | null>(null);
  const regionRequestSeq = useRef(0);

  const [success, setSuccess] = useState(false);
  const [localAlert, setLocalAlert] = useState<string | null>(null);
  const [partialMediaAlert, setPartialMediaAlert] = useState<string | null>(null);
  const [showUnsavedDialog, setShowUnsavedDialog] = useState(false);

  const createdDestinationRef = useRef<IDestination | null>(null);
  const [createdDestination, setCreatedDestination] = useState<IDestination | null>(null);

  const createMediaQueue = useDestinationMediaQueue({
    canUpload: !isEditing,
    hasSavedPrimaryMedia: false,
  });

  const submitLockRef = useRef(false);
  const redirectTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const alertRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    return () => {
      if (redirectTimeoutRef.current) clearTimeout(redirectTimeoutRef.current);
    };
  }, []);

  const selectedRegionCountry = useMemo(() => {
    if (countryTouched) return values.countryId;
    if (values.countryId) return values.countryId;
    if (!values.regionId) return '';
    return regions.find((r) => r.id === values.regionId)?.country ?? '';
  }, [countryTouched, values.countryId, values.regionId, regions]);

  const formAlert = localAlert ?? serverError;
  const slugError =
    fieldErrors.slug ??
    (serverError && serverError.toLowerCase().includes('slug') ? serverError : undefined);

  const hasUnsavedFormEdits =
    !success && !createdDestination && JSON.stringify(values) !== savedSnapshot;
  const hasActiveOrPendingMedia =
    !isEditing &&
    (createMediaQueue.isUploading || createMediaQueue.stats.activeCount > 0);
  const isDirty = hasUnsavedFormEdits || hasActiveOrPendingMedia;

  useEffect(() => {
    if (!isDirty) return;
    const handleBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = '';
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [isDirty]);

  const activeCountries = useMemo(
    () => countries.filter((c) => c.isActive !== false),
    [countries],
  );

  const fetchRegionsForSelectedCountry = useCallback(async (countryId: string) => {
    const seq = ++regionRequestSeq.current;
    if (!countryId) {
      setScopedCountryId(null);
      setScopedRegions(null);
      setRegionsError(null);
      setRegionsLoading(false);
      return;
    }

    setScopedCountryId(countryId);
    setScopedRegions([]);
    setRegionsError(null);
    setRegionsLoading(true);

    try {
      const fetched = await destinationApi.listRegions(countryId);
      if (seq !== regionRequestSeq.current) return;
      setScopedRegions(fetched.filter((r) => r.isActive !== false));
      setRegionsError(null);
    } catch {
      if (seq !== regionRequestSeq.current) return;
      setScopedRegions([]);
      setRegionsError('Could not load regions for the selected country.');
    } finally {
      if (seq === regionRequestSeq.current) {
        setRegionsLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    if (!isEditing) return;
    if (initialValues.countryId) {
      const seq = ++regionRequestSeq.current;
      destinationApi
        .listRegions(initialValues.countryId)
        .then((fetched) => {
          if (seq !== regionRequestSeq.current || countryTouchedRef.current) return;
          setScopedCountryId(initialValues.countryId);
          setScopedRegions(fetched.filter((r) => r.isActive !== false));
          setRegionsError(null);
        })
        .catch(() => {
          if (seq !== regionRequestSeq.current || countryTouchedRef.current) return;
          setScopedCountryId(initialValues.countryId);
          setScopedRegions([]);
          setRegionsError('Could not load regions for the selected country.');
        })
        .finally(() => {
          if (seq === regionRequestSeq.current) {
            setRegionsLoading(false);
          }
        });
      return;
    }
    if (!initialValues.regionId) return;

    // Legacy Edit fallback: older destination records may store region without direct country
    const seq = ++regionRequestSeq.current;
    void destinationApi
      .listRegions(undefined)
      .then((fetched) => {
        if (seq !== regionRequestSeq.current || countryTouchedRef.current) return;
        const matched = fetched.find((r) => r.id === initialValues.regionId);
        if (!matched?.country) {
          setScopedCountryId(null);
          setScopedRegions([]);
          setRegionsError('Could not resolve country for the saved region.');
          return;
        }
        const resolvedCountryId = matched.country;
        setValues((prev) => {
          const updated = { ...prev, countryId: resolvedCountryId };
          setSavedSnapshot(JSON.stringify(updated));
          return updated;
        });
        setScopedCountryId(resolvedCountryId);
        setScopedRegions(
          fetched.filter((r) => r.isActive !== false && r.country === resolvedCountryId),
        );
        setRegionsError(null);
      })
      .catch(() => {
        if (seq !== regionRequestSeq.current) return;
        setScopedCountryId(null);
        setScopedRegions([]);
        setRegionsError('Could not load regions for this destination.');
      })
      .finally(() => {
        if (seq === regionRequestSeq.current) {
          setRegionsLoading(false);
        }
      });
  }, [initialValues.countryId, initialValues.regionId, isEditing]);

  const availableRegions = useMemo(() => {
    if (!selectedRegionCountry) return [];
    if (scopedCountryId !== selectedRegionCountry || scopedRegions === null) {
      return [];
    }
    return scopedRegions.filter(
      (r) => r.isActive !== false && r.country === selectedRegionCountry,
    );
  }, [scopedCountryId, scopedRegions, selectedRegionCountry]);

  const isCountrySelectedAndReady =
    Boolean(selectedRegionCountry) &&
    !hierarchyLoading &&
    !regionsLoading &&
    !hierarchyError &&
    !regionsError &&
    scopedCountryId === selectedRegionCountry &&
    scopedRegions !== null;

  const isSubdivisionFreeCountry =
    isCountrySelectedAndReady && availableRegions.length === 0;

  const regionMismatchError = useMemo(() => {
    if (
      !selectedRegionCountry ||
      regionsLoading ||
      regionsError ||
      scopedCountryId !== selectedRegionCountry ||
      scopedRegions === null ||
      !values.regionId
    ) {
      return undefined;
    }
    return availableRegions.some((r) => r.id === values.regionId)
      ? undefined
      : 'Selected region does not belong to the chosen country.';
  }, [
    availableRegions,
    regionsError,
    regionsLoading,
    scopedCountryId,
    scopedRegions,
    selectedRegionCountry,
    values.regionId,
  ]);

  const countryOptions = useMemo(
    () => [
      {
        value: '',
        label: hierarchyLoading && activeCountries.length === 0 ? 'Loading countries…' : 'Select a country…',
      },
      ...activeCountries.map((c) => ({ value: c.id, label: `${c.name} (${c.code})` })),
    ],
    [activeCountries, hierarchyLoading],
  );

  const regionOptions = useMemo(() => {
    if (!selectedRegionCountry) {
      return [{ value: '', label: 'Select a country first' }];
    }
    if (regionsError) {
      return [{ value: '', label: 'Unable to load regions — please retry' }];
    }
    if (regionsLoading || scopedCountryId !== selectedRegionCountry || scopedRegions === null) {
      const opts = [{ value: '', label: 'Loading regions…' }];
      if (values.regionId) {
        opts.push({ value: values.regionId, label: 'Loading saved region…' });
      }
      return opts;
    }
    if (isSubdivisionFreeCountry) {
      return [{ value: '', label: 'No regional subdivisions required for this country' }];
    }

    const opts = [
      {
        value: '',
        label: availableRegions.length === 0 ? 'No regions available' : 'Select a region…',
      },
      ...availableRegions.map((r) => ({ value: r.id, label: formatRegionOptionLabel(r) })),
    ];

    if (values.regionId && !opts.some((opt) => opt.value === values.regionId)) {
      opts.push({
        value: values.regionId,
        label: `Invalid / unmatched region (${values.regionId})`,
      });
    }
    return opts;
  }, [
    availableRegions,
    isSubdivisionFreeCountry,
    regionsError,
    regionsLoading,
    scopedCountryId,
    scopedRegions,
    selectedRegionCountry,
    values.regionId,
  ]);

  const parsedTags = useMemo(() => parseCommaList(values.tags, true), [values.tags]);
  const parsedSeasons = useMemo(
    () => parseCommaList(values.bestTimeToVisit, false),
    [values.bestTimeToVisit],
  );

  function handleNameChange(e: React.ChangeEvent<HTMLInputElement>) {
    const name = e.target.value;
    const nextValues: FormValues = { ...values, name };
    if (slugAutoGenerated) {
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
    if (slugAutoGenerated && fieldErrors.slug) {
      setFieldErrors((prev) => {
        const next = { ...prev };
        delete next.slug;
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

  function handleCountryChange(e: React.ChangeEvent<HTMLSelectElement>) {
    const newCountryId = e.target.value;
    countryTouchedRef.current = true;
    setCountryTouched(true);
    setValues((prev) => ({ ...prev, countryId: newCountryId, regionId: '' }));
    if (fieldErrors.regionId || fieldErrors.countryId) {
      setFieldErrors((prev) => {
        const next = { ...prev };
        delete next.regionId;
        delete next.countryId;
        return next;
      });
    }
    void fetchRegionsForSelectedCountry(newCountryId);
  }

  function handleChange(
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>,
  ) {
    const target = e.target as HTMLInputElement;
    const fieldName = target.name;
    const value =
      target.type === 'checkbox'
        ? target.checked
        : fieldName === 'sortOrder'
          ? target.value === ''
            ? 0
            : Number(target.value)
          : target.value;

    setValues((prev) => ({ ...prev, [fieldName]: value }));

    if (fieldErrors[fieldName]) {
      setFieldErrors((prev) => {
        const next = { ...prev };
        delete next[fieldName];
        return next;
      });
    }
  }

  function buildPayload() {
    const trimmedSlug = values.slug.trim();
    const computedSlug = isEditing
      ? trimmedSlug
      : trimmedSlug || (slugAutoGenerated ? generateSlugString(values.name) : '');
    const parsedAltitude = values.altitude.trim() === '' ? undefined : Number(values.altitude);

    const emptyTextValue = isEditing ? '' : undefined;

    return {
      name: values.name.trim(),
      slug: isEditing ? computedSlug : computedSlug || undefined,
      regionId: values.regionId || undefined,
      countryId: selectedRegionCountry || undefined,
      description: values.description.trim() || emptyTextValue,
      shortDescription: values.shortDescription.trim() || emptyTextValue,
      status: values.status,
      isFeatured: values.isFeatured,
      sortOrder: Number.isFinite(Number(values.sortOrder)) ? Number(values.sortOrder) : 0,
      altitude: parsedAltitude,
      seoTitle: values.seoTitle.trim() || emptyTextValue,
      seoDescription: values.seoDescription.trim() || emptyTextValue,
      tags: parseCommaList(values.tags, true),
      bestTimeToVisit: parseCommaList(values.bestTimeToVisit, false),
    };
  }

  function validateForm() {
    const errors: Record<string, string> = {};
    const payload = buildPayload();

    if (!selectedRegionCountry) {
      errors.countryId = 'Country is required';
    } else if (regionsError) {
      errors.regionId = 'Please retry loading regions before saving.';
    } else if (
      regionsLoading ||
      scopedCountryId !== selectedRegionCountry ||
      scopedRegions === null
    ) {
      errors.regionId = 'Please wait for regions to finish loading.';
    } else if (values.regionId) {
      const regionValid = availableRegions.some((r) => r.id === values.regionId);
      if (!regionValid) {
        errors.regionId = 'Selected region does not belong to the chosen country.';
      }
    } else if (!isSubdivisionFreeCountry) {
      errors.regionId = 'Region is required';
    }

    if (values.altitude.trim() !== '') {
      const altNum = Number(values.altitude);
      if (!Number.isFinite(altNum) || altNum < 0 || altNum > 9000) {
        errors.altitude = 'Altitude must be between 0 and 9000 meters';
      }
    }

    const sortNum = Number(values.sortOrder);
    if (!Number.isInteger(sortNum) || sortNum < 0) {
      errors.sortOrder = 'Sort order must be a whole number (0 or greater)';
    }

    const schemaResult = createDestinationSchema.safeParse(payload);
    if (!schemaResult.success) {
      for (const issue of schemaResult.error.issues) {
        const fieldKey = issue.path[0] ? String(issue.path[0]) : 'form';
        if (!errors[fieldKey]) {
          errors[fieldKey] = issue.message;
        }
      }
    }

    setFieldErrors(errors);
    return {
      isValid: Object.keys(errors).length === 0 && schemaResult.success,
      data: schemaResult.success ? schemaResult.data : undefined,
    };
  }

  async function handleRetryPendingMediaOnCreate(dest: IDestination) {
    if (createMediaQueue.isUploading || submitLockRef.current) return;
    submitLockRef.current = true;
    setLocalAlert(null);
    setPartialMediaAlert(null);
    try {
      const summary = await createMediaQueue.retryFailed(dest.id);
      if (summary.remainingActiveCount === 0) {
        setSuccess(true);
        redirectTimeoutRef.current = setTimeout(() => {
          navigate(`/destinations/${dest.id}/edit`);
        }, 900);
      } else {
        setPartialMediaAlert(
          `Destination "${dest.name}" is saved, and ${summary.remainingActiveCount} media file(s) still require retry.`,
        );
        alertRef.current?.scrollIntoView?.({ behavior: 'smooth', block: 'center' });
      }
    } finally {
      submitLockRef.current = false;
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (isSubmitting || createMediaQueue.isUploading || submitLockRef.current || success) return;

    setLocalAlert(null);
    setPartialMediaAlert(null);
    dispatch(clearError());

    if (!isEditing && createdDestinationRef.current) {
      await handleRetryPendingMediaOnCreate(createdDestinationRef.current);
      return;
    }

    const validation = validateForm();
    if (!validation.isValid || !validation.data) {
      setLocalAlert('Please resolve the validation errors highlighted below before saving.');
      alertRef.current?.scrollIntoView?.({ behavior: 'smooth', block: 'center' });
      return;
    }

    submitLockRef.current = true;
    try {
      if (isEditing && id) {
        const result = await dispatch(updateDestination({ id, data: validation.data }));
        if (updateDestination.fulfilled.match(result)) {
          setSuccess(true);
          setSavedSnapshot(JSON.stringify(values));
          redirectTimeoutRef.current = setTimeout(() => navigate('/destinations'), 1000);
        } else if (updateDestination.rejected.match(result)) {
          setLocalAlert((result.payload as string) || 'Failed to update destination.');
          alertRef.current?.scrollIntoView?.({ behavior: 'smooth', block: 'center' });
        }
      } else {
        const result = await dispatch(createDestination(validation.data));
        if (createDestination.fulfilled.match(result)) {
          const created = result.payload;
          createdDestinationRef.current = created;
          setCreatedDestination(created);
          setSavedSnapshot(JSON.stringify(values));

          const newId = created?.id;
          if (!newId || createMediaQueue.queue.length === 0) {
            setSuccess(true);
            redirectTimeoutRef.current = setTimeout(() => {
              navigate(newId ? `/destinations/${newId}/edit` : '/destinations');
            }, 900);
          } else {
            const summary = await createMediaQueue.uploadPendingItems(newId);
            if (summary.remainingActiveCount === 0) {
              setSuccess(true);
              redirectTimeoutRef.current = setTimeout(() => {
                navigate(`/destinations/${newId}/edit`);
              }, 900);
            } else {
              setPartialMediaAlert(
                `Destination "${created.name}" was created and saved, but ${summary.remainingActiveCount} media file(s) failed or were cancelled. Retry only the incomplete files below without duplicating the destination, or continue to Edit.`,
              );
              alertRef.current?.scrollIntoView?.({ behavior: 'smooth', block: 'center' });
            }
          }
        } else if (createDestination.rejected.match(result)) {
          setLocalAlert((result.payload as string) || 'Failed to create destination.');
          alertRef.current?.scrollIntoView?.({ behavior: 'smooth', block: 'center' });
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
    navigate('/destinations');
  }

  const displaySlug = values.slug.trim() || generateSlugString(values.name) || 'destination-slug';

  return (
    <div className="min-h-full pb-16">
      <ModulePageHeader
        eyebrow="Travel Inventory"
        title={isEditing ? 'Edit Destination' : 'Create Destination'}
        description={
          isEditing
            ? 'Refine destination details, regional classification, media gallery, and SEO metadata.'
            : 'Add a new location to the Aurevia curated collection. New destinations default to Draft.'
        }
        breadcrumbs={breadcrumbs}
        backLink={{
          to: '/destinations',
          label: 'Back to Destinations',
          onClick: (e) => {
            if (isDirty) {
              e.preventDefault();
              setShowUnsavedDialog(true);
            }
          },
        }}
        actions={
          isEditing ? (
            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge status={values.status} />
              {values.isFeatured && <FeaturedBadge />}
            </div>
          ) : (
            <Badge variant="neutral">New Draft Workflow</Badge>
          )
        }
      />

      <div className="mx-auto max-w-5xl space-y-6 px-4 pt-6 sm:px-6 lg:px-8">
        <div ref={alertRef}>
          {formAlert && (
            <Alert
              variant="error"
              title="Unable to save destination"
              onDismiss={() => {
                setLocalAlert(null);
                dispatch(clearError());
              }}
            >
              {formAlert}
            </Alert>
          )}

          {partialMediaAlert && createdDestination && (
            <Alert
              variant="warning"
              title="Destination saved — media upload recovery needed"
            >
              <div className="space-y-3">
                <p>{partialMediaAlert}</p>
                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    id="retry-partial-media-btn"
                    variant="primary"
                    size="sm"
                    disabled={createMediaQueue.isUploading}
                    isLoading={createMediaQueue.isUploading}
                    loadingText="Retrying Media…"
                    onClick={() => handleRetryPendingMediaOnCreate(createdDestination)}
                  >
                    Retry Failed Uploads
                  </Button>
                  <Button
                    id="recovery-continue-edit-btn"
                    variant="outline"
                    size="sm"
                    disabled={createMediaQueue.isUploading}
                    onClick={() => navigate(`/destinations/${createdDestination.id}/edit`)}
                  >
                    Continue to Edit
                  </Button>
                </div>
              </div>
            </Alert>
          )}

          {success && (
            <Alert variant="success" title="Destination saved">
              Destination {isEditing ? 'updated' : 'created'} successfully. Redirecting…
            </Alert>
          )}
        </div>

        <form onSubmit={handleSubmit} noValidate className="space-y-6">
          {/* SECTION 1 — BASIC INFORMATION */}
          <FormSection
            title="1. Basic Information"
            description="Core identity, international Country → Region taxonomy, and publication lifecycle."
          >
            {(hierarchyError || regionsError) && (
              <Alert
                variant="error"
                title="Geography lookup failed"
                className="mb-5"
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <span>{regionsError || hierarchyError}</span>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    leftIcon={<RotateCcw className="h-3.5 w-3.5" />}
                    onClick={() => {
                      if (regionsError && selectedRegionCountry) {
                        void fetchRegionsForSelectedCountry(selectedRegionCountry);
                      } else {
                        void onRetryHierarchy();
                      }
                    }}
                  >
                    Retry Lookup
                  </Button>
                </div>
              </Alert>
            )}

            <div className="grid gap-5 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <Input
                  id="dest-name"
                  name="name"
                  label="Destination Name"
                  required
                  value={values.name}
                  onChange={handleNameChange}
                  placeholder="e.g. Udaipur"
                  error={fieldErrors.name}
                  helperText="Displayed across traveler discovery cards, itineraries, and admin tables."
                />
              </div>

              <div className="sm:col-span-2">
                <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-medium text-slate-600">URL Slug</span>
                    <Badge variant={slugAutoGenerated ? 'info' : 'neutral'}>
                      {slugAutoGenerated ? 'Auto-synced' : 'Manual'}
                    </Badge>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      if (isEditing) {
                        setSlugAutoGenerated(true);
                        setValues((curr) => ({
                          ...curr,
                          slug: generateSlugString(curr.name),
                        }));
                      } else {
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
                      }
                    }}
                    className="text-xs font-semibold text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                  >
                    {isEditing
                      ? 'Sync slug from name'
                      : slugAutoGenerated
                        ? 'Edit manually'
                        : 'Auto-sync with name'}
                  </button>
                </div>
                <Input
                  id="dest-slug"
                  name="slug"
                  label="Slug"
                  required={isEditing}
                  value={values.slug}
                  onChange={handleSlugChange}
                  placeholder="e.g. udaipur"
                  className="font-mono"
                  error={slugError}
                  helperText={
                    slugError
                      ? undefined
                      : `Public URL: /destinations/${displaySlug}. Lowercase letters, numbers, and hyphens only.`
                  }
                />
              </div>

              <Select
                id="dest-country"
                name="countryId"
                label="Country"
                required
                value={selectedRegionCountry}
                onChange={handleCountryChange}
                disabled={hierarchyLoading && activeCountries.length === 0}
                error={fieldErrors.countryId}
                helperText={
                  fieldErrors.countryId
                    ? undefined
                    : 'Required. Select a country to load its active regions, states, or provinces.'
                }
                options={countryOptions}
              />

              <Select
                id="dest-region"
                name="regionId"
                label="Region / State / Territory"
                required={Boolean(selectedRegionCountry) && !isSubdivisionFreeCountry}
                value={values.regionId}
                onChange={handleChange}
                disabled={
                  !selectedRegionCountry ||
                  regionsLoading ||
                  Boolean(regionsError) ||
                  scopedCountryId !== selectedRegionCountry ||
                  scopedRegions === null ||
                  isSubdivisionFreeCountry
                }
                error={fieldErrors.regionId ?? regionMismatchError}
                helperText={
                  fieldErrors.regionId ?? regionMismatchError
                    ? undefined
                    : !selectedRegionCountry
                      ? 'Select a country first to choose a region, state, or province.'
                      : regionsLoading
                        ? 'Loading regions for selected country…'
                        : isSubdivisionFreeCountry
                          ? 'No regional subdivisions exist for this country; destination links directly to Country.'
                          : 'Required when the selected country uses regional subdivisions.'
                }
                options={regionOptions}
              />

              <Select
                id="dest-status"
                name="status"
                label="Publication Status"
                required
                value={values.status}
                onChange={handleChange}
                helperText={
                  values.status === 'published'
                    ? 'Visible to travelers on the public discovery portal.'
                    : values.status === 'archived'
                      ? 'Archived: hidden from public search while preserving references.'
                      : 'Draft mode: visible only inside the operations portal.'
                }
                options={[
                  { value: 'draft', label: 'Draft (internal only)' },
                  { value: 'published', label: 'Published (live on website)' },
                  { value: 'archived', label: 'Archived (soft-deleted)' },
                ]}
              />

              <Input
                id="dest-sort-order"
                name="sortOrder"
                label="Sort Order"
                type="number"
                min={0}
                step={1}
                value={values.sortOrder}
                onChange={handleChange}
                error={fieldErrors.sortOrder}
                helperText="Whole number (0+). Lower numbers appear first in curated lists."
              />

              <div className="sm:col-span-2 rounded-lg border border-ivory-border bg-ivory/60 p-3.5">
                <Checkbox
                  id="dest-featured"
                  name="isFeatured"
                  label="Featured Destination"
                  description="Highlight this destination on curated homepage showcases and editorial spotlights."
                  checked={values.isFeatured}
                  onChange={handleChange}
                />
              </div>
            </div>
          </FormSection>

          {/* SECTION 2 — DESTINATION CONTENT */}
          <FormSection
            title="2. Destination Content"
            description="Editorial copy, altitude, seasonal windows, and discovery tags."
          >
            <div className="space-y-5">
              <div>
                <div className="mb-1 flex justify-end">
                  <span
                    className={`text-xs ${values.shortDescription.length > 300
                      ? 'font-semibold text-rose-700'
                      : 'text-slate-500'
                      }`}
                  >
                    {values.shortDescription.length}/300
                  </span>
                </div>
                <Textarea
                  id="dest-short-desc"
                  name="shortDescription"
                  label="Short Description"
                  rows={2}
                  maxLength={300}
                  value={values.shortDescription}
                  onChange={handleChange}
                  placeholder="Brief editorial synopsis for listing cards and search previews…"
                  error={fieldErrors.shortDescription}
                  helperText="Optional concise hook up to 300 characters."
                />
              </div>

              <div>
                <div className="mb-1 flex justify-end">
                  <span
                    className={`text-xs ${values.description.length > 5000
                      ? 'font-semibold text-rose-700'
                      : 'text-slate-500'
                      }`}
                  >
                    {values.description.length}/5000
                  </span>
                </div>
                <Textarea
                  id="dest-description"
                  name="description"
                  label="Full Editorial Description"
                  rows={6}
                  maxLength={5000}
                  value={values.description}
                  onChange={handleChange}
                  placeholder="Comprehensive travel story, heritage highlights, landscapes, and seasonal notes…"
                  error={fieldErrors.description}
                  helperText="Optional long-form narrative up to 5000 characters."
                />
              </div>

              <div className="grid gap-5 sm:grid-cols-2">
                <Input
                  id="dest-altitude"
                  name="altitude"
                  label="Altitude (meters)"
                  type="number"
                  min={0}
                  max={9000}
                  value={values.altitude}
                  onChange={handleChange}
                  placeholder="e.g. 2800"
                  error={fieldErrors.altitude}
                  helperText="Optional elevation above sea level in meters (0–9000)."
                />

                <div>
                  <Input
                    id="dest-best-time"
                    name="bestTimeToVisit"
                    label="Best Time to Visit"
                    value={values.bestTimeToVisit}
                    onChange={handleChange}
                    placeholder="e.g. October, November, December"
                    error={fieldErrors.bestTimeToVisit}
                    helperText="Comma-separated months or travel seasons (up to 12)."
                  />
                  {parsedSeasons.length > 0 && (
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {parsedSeasons.slice(0, 12).map((season) => (
                        <Badge key={season} variant="neutral">
                          {season}
                        </Badge>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              <div>
                <Input
                  id="dest-tags"
                  name="tags"
                  label="Tags & Activities"
                  value={values.tags}
                  onChange={handleChange}
                  placeholder="e.g. heritage, lakes, palaces, luxury"
                  error={fieldErrors.tags}
                  helperText="Comma-separated lowercase keywords for search and theme matching (up to 20)."
                />
                {parsedTags.length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {parsedTags.slice(0, 20).map((tag) => (
                      <Badge key={tag} variant="brand">
                        #{tag}
                      </Badge>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </FormSection>

          {/* SECTION 3 — MEDIA & PHOTOGRAPHY */}
          <FormSection
            title="3. Media & Photography"
            description="Upload high-resolution photos and videos directly from your computer, assign alt text, and designate the primary cover image."
          >
            {isEditing && id ? (
              <MediaManager destinationId={id} mode="edit" />
            ) : (
              <div className="space-y-3">
                <MediaManager
                  destinationId={createdDestination?.id ?? null}
                  mode="create"
                  queueController={createMediaQueue}
                  onContinueToEdit={(destId) => navigate(`/destinations/${destId}/edit`)}
                />
                <p className="text-xs text-slate-500">
                  Queued local files are kept in browser memory until upload completes and cannot be restored after a full page refresh.
                </p>
              </div>
            )}
          </FormSection>

          {/* SECTION 4 — SEO & DISCOVERY */}
          <FormSection
            title="4. SEO & Discovery"
            description="Search engine metadata controlling how this destination appears in Google snippets and shared links."
          >
            <div className="space-y-5">
              <div>
                <div className="mb-1 flex justify-end">
                  <span
                    className={`text-xs ${values.seoTitle.length > 70 ? 'font-semibold text-rose-700' : 'text-slate-500'
                      }`}
                  >
                    {values.seoTitle.length}/70
                  </span>
                </div>
                <Input
                  id="dest-seo-title"
                  name="seoTitle"
                  label="SEO Meta Title"
                  maxLength={70}
                  value={values.seoTitle}
                  onChange={handleChange}
                  placeholder="e.g. Udaipur Luxury Palaces & Lakes | Aurevia Travels"
                  error={fieldErrors.seoTitle}
                  helperText="Recommended length: 50–60 characters (max 70)."
                />
              </div>

              <div>
                <div className="mb-1 flex justify-end">
                  <span
                    className={`text-xs ${values.seoDescription.length > 160
                      ? 'font-semibold text-rose-700'
                      : 'text-slate-500'
                      }`}
                  >
                    {values.seoDescription.length}/160
                  </span>
                </div>
                <Textarea
                  id="dest-seo-desc"
                  name="seoDescription"
                  label="SEO Meta Description"
                  rows={2}
                  maxLength={160}
                  value={values.seoDescription}
                  onChange={handleChange}
                  placeholder="Concise editorial search snippet summarizing the destination…"
                  error={fieldErrors.seoDescription}
                  helperText="Recommended length: 120–155 characters (max 160)."
                />
              </div>

              <div className="rounded-xl border border-ivory-border bg-ivory/60 p-4">
                <div className="mb-2 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  <Globe className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                  <span>Search Snippet Preview</span>
                </div>
                <p className="truncate font-medium text-primary">
                  {values.seoTitle.trim() ||
                    `${values.name.trim() || 'Destination Name'} | Aurevia Travels`}
                </p>
                <p className="truncate font-mono text-xs text-emerald-700">
                  aureviatravels.com/destinations/{displaySlug}
                </p>
                <p className="mt-1 line-clamp-2 text-xs text-slate-600">
                  {values.seoDescription.trim() ||
                    values.shortDescription.trim() ||
                    'Curated heritage stays, private local guides, and bespoke journeys crafted by Aurevia Travels.'}
                </p>
              </div>
            </div>
          </FormSection>

          {/* STICKY ACTION BAR */}
          <div className="sticky bottom-3 z-sticky flex flex-col gap-3 rounded-xl border border-ivory-border bg-white/95 p-4 shadow-md backdrop-blur-xs sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-2 text-xs text-slate-600">
              <Sparkles className="h-4 w-4 shrink-0 text-accent-text" aria-hidden="true" />
              <span>
                {success
                  ? 'Saved cleanly'
                  : createMediaQueue.isUploading
                    ? 'Uploading queued media files sequentially…'
                    : createdDestination && createMediaQueue.stats.activeCount > 0
                      ? 'Destination saved — retry incomplete media uploads'
                      : isDirty
                        ? 'You have unsaved changes'
                        : isEditing
                          ? 'No unsaved modifications'
                          : 'Complete required fields (*) to create'}
              </span>
            </div>

            <div className="flex flex-col-reverse items-stretch gap-3 sm:flex-row sm:items-center">
              <Button
                variant="outline"
                size="lg"
                onClick={handleNavigateAway}
                disabled={isSubmitting || success}
              >
                Cancel
              </Button>
              <Button
                id="destination-form-submit"
                type="submit"
                variant="primary"
                size="lg"
                disabled={isSubmitting || createMediaQueue.isUploading || success}
                isLoading={isSubmitting || createMediaQueue.isUploading}
                loadingText={
                  createMediaQueue.isUploading
                    ? 'Uploading Media…'
                    : isEditing
                      ? 'Saving Changes…'
                      : 'Creating Destination…'
                }
              >
                {isEditing
                  ? 'Save Changes'
                  : createdDestination
                    ? 'Retry Pending Media'
                    : 'Create Destination'}
              </Button>
            </div>
          </div>
        </form>
      </div>

      <ConfirmDialog
        isOpen={showUnsavedDialog}
        title={
          createMediaQueue.isUploading
            ? 'Cancel active media uploads?'
            : createdDestination && createMediaQueue.stats.activeCount > 0
              ? 'Leave with incomplete media uploads?'
              : 'Discard unsaved changes?'
        }
        description={
          createMediaQueue.isUploading
            ? 'Media uploads are still running in the background. Leaving now will cancel ongoing uploads.'
            : createdDestination && createMediaQueue.stats.activeCount > 0
              ? 'Your destination has already been saved, and any uploaded media are preserved, but pending or failed files have not finished uploading.'
              : 'You have modified destination fields that have not been saved yet.'
        }
        secondaryDescription={
          createMediaQueue.isUploading
            ? 'Already uploaded assets and the saved destination remain preserved.'
            : 'If you leave now, remaining local queued files will be lost.'
        }
        confirmLabel={
          createMediaQueue.isUploading
            ? 'Cancel uploads & leave'
            : createdDestination
              ? 'Leave anyway'
              : 'Discard changes'
        }
        cancelLabel="Keep editing"
        confirmVariant="destructive"
        onConfirm={() => {
          createMediaQueue.cancelUploads();
          setShowUnsavedDialog(false);
          navigate('/destinations');
        }}
        onCancel={() => setShowUnsavedDialog(false)}
      />
    </div>
  );
}
