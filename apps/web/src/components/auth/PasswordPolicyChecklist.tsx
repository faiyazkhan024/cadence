import { checkPasswordPolicy } from '@cadence/shared-types';
import { CheckCircle2, Circle } from 'lucide-react';

export interface PasswordPolicyChecklistProps {
  password: string;
}

export function PasswordPolicyChecklist({ password }: PasswordPolicyChecklistProps) {
  const policy = checkPasswordPolicy(password);

  const rules = [
    { label: 'At least 8 characters', met: policy.hasMinLength },
    { label: 'One uppercase letter', met: policy.hasUppercase },
    { label: 'One lowercase letter', met: policy.hasLowercase },
    { label: 'One number', met: policy.hasDigit },
  ];

  return (
    <ul aria-label="Password requirements" className="mt-2.5 space-y-1.5 text-xs">
      {rules.map((rule) => (
        <li
          key={rule.label}
          className={`flex items-center gap-2 transition-colors ${
            rule.met
              ? 'text-emerald-600 dark:text-emerald-400'
              : 'text-slate-500 dark:text-slate-400'
          }`}
        >
          {rule.met ? (
            <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          ) : (
            <Circle
              className="h-3.5 w-3.5 shrink-0 text-slate-400 dark:text-slate-500"
              aria-hidden="true"
            />
          )}
          <span>{rule.label}</span>
        </li>
      ))}
    </ul>
  );
}
