import { Check, Circle } from 'lucide-react';
import { cn } from '@/lib/utils';

interface PasswordRequirementsProps {
  password: string;
  id?: string;
}

const PASSWORD_RULES = [
  {
    id: 'length',
    label: '8 to 128 characters',
    test: (value: string) => value.length >= 8 && value.length <= 128,
  },
  {
    id: 'uppercase',
    label: 'At least one uppercase letter (A-Z)',
    test: (value: string) => /[A-Z]/.test(value),
  },
  {
    id: 'lowercase',
    label: 'At least one lowercase letter (a-z)',
    test: (value: string) => /[a-z]/.test(value),
  },
  {
    id: 'number',
    label: 'At least one number (0-9)',
    test: (value: string) => /\d/.test(value),
  },
] as const;

export function PasswordRequirements({ password, id }: PasswordRequirementsProps) {
  return (
    <div
      id={id}
      className="rounded-lg border border-surface-border bg-surface-dark/70 px-3.5 py-3 text-xs text-muted-foreground"
    >
      <p className="mb-2 font-medium text-ivory/85">Password requirements</p>
      <ul className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
        {PASSWORD_RULES.map((rule) => {
          const met = password.length > 0 && rule.test(password);
          return (
            <li
              key={rule.id}
              className={cn(
                'flex items-center gap-2 transition-colors',
                met ? 'font-medium text-emerald-300' : 'text-muted-foreground',
              )}
            >
              {met ? (
                <Check className="h-3.5 w-3.5 shrink-0 text-emerald-300" aria-hidden="true" />
              ) : (
                <Circle className="h-3 w-3 shrink-0 text-muted-foreground/60" aria-hidden="true" />
              )}
              <span>{rule.label}</span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
