import { Check, Circle } from 'lucide-react';

interface PasswordRequirementsProps {
  password: string;
  id?: string;
}

const PASSWORD_RULES = [
  {
    id: 'length',
    label: 'Between 8 and 128 characters',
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
    <div id={id} className="rounded-lg border border-ivory-border bg-ivory/70 p-3 text-xs text-slate-600">
      <p className="mb-1.5 font-medium text-slate-700">Password requirements</p>
      <ul className="space-y-1">
        {PASSWORD_RULES.map((rule) => {
          const met = password.length > 0 && rule.test(password);
          return (
            <li
              key={rule.id}
              className={`flex items-center gap-2 ${met ? 'text-emerald-700 font-medium' : 'text-slate-600'}`}
            >
              {met ? (
                <Check className="h-3.5 w-3.5 shrink-0 text-emerald-600" aria-hidden="true" />
              ) : (
                <Circle className="h-3 w-3 shrink-0 text-slate-400" aria-hidden="true" />
              )}
              <span>{rule.label}</span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
