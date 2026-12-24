// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  Alert,
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
  Checkbox,
  Input,
  Label,
  Select,
  Skeleton,
  SkeletonCard,
  SkeletonText,
  Textarea,
} from '../index';

afterEach(() => {
  cleanup();
});

describe('Admin Design System — Button', () => {
  it('defaults to type="button" to prevent accidental form submission', () => {
    render(<Button>Save Draft</Button>);
    const btn = screen.getByRole('button', { name: 'Save Draft' });
    expect(btn).toHaveAttribute('type', 'button');
    expect(btn).not.toBeDisabled();
  });

  it('supports explicit type="submit" and all visual hierarchy variants', () => {
    const variants = ['primary', 'secondary', 'outline', 'ghost', 'destructive', 'gold'] as const;
    variants.forEach((variant) => {
      const { unmount } = render(
        <Button type="submit" variant={variant}>
          {variant} action
        </Button>,
      );
      const btn = screen.getByRole('button', { name: `${variant} action` });
      expect(btn).toHaveAttribute('type', 'submit');
      unmount();
    });
  });

  it('disables interactions and exposes aria-busy during loading state', () => {
    const onClick = vi.fn();
    render(
      <Button isLoading loadingText="Submitting..." onClick={onClick}>
        Submit
      </Button>,
    );
    const btn = screen.getByRole('button', { name: /Submitting/ });
    expect(btn).toBeDisabled();
    expect(btn).toHaveAttribute('aria-busy', 'true');
    fireEvent.click(btn);
    expect(onClick).not.toHaveBeenCalled();
  });

  it('respects explicit disabled prop', () => {
    const onClick = vi.fn();
    render(
      <Button disabled onClick={onClick}>
        Disabled
      </Button>,
    );
    const btn = screen.getByRole('button', { name: 'Disabled' });
    expect(btn).toBeDisabled();
    fireEvent.click(btn);
    expect(onClick).not.toHaveBeenCalled();
  });
});

describe('Admin Design System — Form Controls & Labels', () => {
  it('associates Label and Input automatically via generated id, helperText, and required cue', () => {
    render(
      <Input
        label="Destination Name"
        required
        helperText="Displayed in public catalog cards."
        placeholder="e.g. Udaipur"
      />,
    );

    const input = screen.getByLabelText(/Destination Name/);
    expect(input).toBeRequired();
    expect(input).toHaveAttribute('aria-describedby', `${input.id}-helper`);
    expect(screen.getByText('Displayed in public catalog cards.')).toBeInTheDocument();
  });

  it('switches aria-describedby to error alert and sets aria-invalid when error is present', () => {
    render(
      <Input
        id="slug-input"
        label="URL Slug"
        helperText="Lowercase only."
        error="Slug is already in use"
      />,
    );

    const input = screen.getByLabelText('URL Slug');
    expect(input).toHaveAttribute('aria-invalid', 'true');
    expect(input).toHaveAttribute('aria-describedby', 'slug-input-error');
    const alert = screen.getByRole('alert');
    expect(alert).toHaveTextContent('Slug is already in use');
    expect(screen.queryByText('Lowercase only.')).not.toBeInTheDocument();
  });

  it('supports Textarea labels, disabled state, and error feedback', () => {
    render(
      <Textarea
        label="Editorial Notes"
        disabled
        error="Minimum 20 characters required"
      />,
    );

    const area = screen.getByLabelText('Editorial Notes');
    expect(area).toBeDisabled();
    expect(area).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByRole('alert')).toHaveTextContent('Minimum 20 characters required');
  });

  it('renders Select with options, placeholder, and accessible error linkage', () => {
    render(
      <Select
        label="Publication Status"
        placeholder="Choose status..."
        required
        error="Status is required"
        options={[
          { value: 'draft', label: 'Draft' },
          { value: 'published', label: 'Published' },
        ]}
      />,
    );

    const select = screen.getByLabelText(/Publication Status/);
    expect(select).toBeRequired();
    expect(select).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByRole('option', { name: 'Choose status...' })).toBeInTheDocument();
    expect(screen.getByRole('option', { name: 'Published' })).toBeInTheDocument();
  });

  it('renders Checkbox with associated label and toggles state', () => {
    const onChange = vi.fn();
    render(
      <Checkbox
        label="Remember this device"
        description="Keeps session active for 7 days."
        onChange={onChange}
      />,
    );

    const checkbox = screen.getByLabelText('Remember this device');
    expect(checkbox).toHaveAttribute('type', 'checkbox');
    fireEvent.click(checkbox);
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(screen.getByText('Keeps session active for 7 days.')).toBeInTheDocument();
  });

  it('renders standalone Label with accessible required text', () => {
    render(<Label htmlFor="custom-field" required>Email</Label>);
    const label = screen.getByText('Email').closest('label');
    expect(label).toHaveAttribute('for', 'custom-field');
    expect(screen.getByText('(required)')).toBeInTheDocument();
  });
});

describe('Admin Design System — Badge Backward Compatibility & Semantic Variants', () => {
  it('preserves all legacy catalog Badge variants without breaking existing usage', () => {
    const legacy = ['draft', 'published', 'archived', 'featured', 'default'] as const;
    legacy.forEach((variant) => {
      const { container, unmount } = render(
        <Badge variant={variant} className="custom-test">
          {variant}
        </Badge>,
      );
      expect(container.firstElementChild).toHaveClass('custom-test');
      unmount();
    });
  });

  it('renders non-color indicator dot for semantic Badge variants', () => {
    const { container } = render(<Badge variant="success">Verified</Badge>);
    expect(screen.getByText('Verified')).toBeInTheDocument();
    const dot = container.querySelector('span[aria-hidden="true"]');
    expect(dot).toBeInTheDocument();
  });
});

describe('Admin Design System — Card, Skeleton, and Alert', () => {
  it('renders Card composable subcomponents cleanly', () => {
    render(
      <Card elevation="md">
        <CardHeader>
          <CardTitle>Catalog Summary</CardTitle>
          <CardDescription>Live inventory overview</CardDescription>
        </CardHeader>
        <CardContent>12 Active Destinations</CardContent>
        <CardFooter>Updated today</CardFooter>
      </Card>,
    );

    expect(screen.getByRole('heading', { name: 'Catalog Summary' })).toBeInTheDocument();
    expect(screen.getByText('Live inventory overview')).toBeInTheDocument();
    expect(screen.getByText('12 Active Destinations')).toBeInTheDocument();
    expect(screen.getByText('Updated today')).toBeInTheDocument();
  });

  it('marks Skeleton placeholders aria-hidden="true"', () => {
    const { container } = render(
      <>
        <Skeleton className="h-4 w-24" />
        <SkeletonText lines={2} />
        <SkeletonCard />
      </>,
    );
    const hiddenNodes = container.querySelectorAll('[aria-hidden="true"]');
    expect(hiddenNodes.length).toBeGreaterThanOrEqual(3);
  });

  it('uses role="alert" for error/warning Alert and supports dismissal', () => {
    const onDismiss = vi.fn();
    render(
      <Alert variant="error" title="Save Failed" onDismiss={onDismiss}>
        Validation rejected slug.
      </Alert>,
    );

    const alert = screen.getByRole('alert');
    expect(alert).toHaveTextContent('Save Failed');
    expect(alert).toHaveTextContent('Validation rejected slug.');

    const dismissBtn = screen.getByRole('button', { name: 'Dismiss notification' });
    fireEvent.click(dismissBtn);
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });

  it('uses role="status" for info/success Alert', () => {
    render(<Alert variant="success">Destination saved.</Alert>);
    expect(screen.getByRole('status')).toHaveTextContent('Destination saved.');
  });
});
