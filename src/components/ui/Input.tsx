import {
  forwardRef,
  useId,
  type InputHTMLAttributes,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
} from 'react';

interface FieldWrapperProps {
  label?: string;
  hint?: string;
  error?: string;
  id: string;
}

const baseInputClasses =
  'w-full rounded-lg border border-input-border bg-input-bg px-3 py-2 text-sm text-fg placeholder:text-muted-fg transition-colors duration-150 focus:border-primary focus:outline-none focus:ring-2 focus:ring-ring/25 disabled:opacity-60 disabled:cursor-not-allowed';

export interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  hint?: string;
  error?: string;
}

export const Input = forwardRef<HTMLInputElement, InputProps>(function Input(
  { label, hint, error, id, className = '', ...props },
  ref,
) {
  const autoId = useId();
  const fieldId = id ?? autoId;
  const descId = error ? `${fieldId}-error` : hint ? `${fieldId}-hint` : undefined;

  return (
    <div className="space-y-1.5">
      {label && (
        <label htmlFor={fieldId} className="block text-sm font-medium text-fg">
          {label}
        </label>
      )}
      <input
        ref={ref}
        id={fieldId}
        aria-invalid={error ? true : undefined}
        aria-describedby={descId}
        className={`${baseInputClasses} ${error ? 'border-destructive focus:border-destructive focus:ring-destructive/25' : ''} ${className}`}
        {...props}
      />
      <FieldFeedback id={fieldId} hint={hint} error={error} />
    </div>
  );
});

export interface TextareaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: string;
  hint?: string;
  error?: string;
}

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaProps>(function Textarea(
  { label, hint, error, id, className = '', ...props },
  ref,
) {
  const autoId = useId();
  const fieldId = id ?? autoId;
  const descId = error ? `${fieldId}-error` : hint ? `${fieldId}-hint` : undefined;

  return (
    <div className="space-y-1.5">
      {label && (
        <label htmlFor={fieldId} className="block text-sm font-medium text-fg">
          {label}
        </label>
      )}
      <textarea
        ref={ref}
        id={fieldId}
        aria-invalid={error ? true : undefined}
        aria-describedby={descId}
        className={`${baseInputClasses} ${error ? 'border-destructive focus:border-destructive focus:ring-destructive/25' : ''} ${className}`}
        {...props}
      />
      <FieldFeedback id={fieldId} hint={hint} error={error} />
    </div>
  );
});

export interface SelectProps extends SelectHTMLAttributes<HTMLSelectElement> {
  label?: string;
  hint?: string;
  error?: string;
}

export const Select = forwardRef<HTMLSelectElement, SelectProps>(function Select(
  { label, hint, error, id, className = '', children, ...props },
  ref,
) {
  const autoId = useId();
  const fieldId = id ?? autoId;
  const descId = error ? `${fieldId}-error` : hint ? `${fieldId}-hint` : undefined;

  return (
    <div className="space-y-1.5">
      {label && (
        <label htmlFor={fieldId} className="block text-sm font-medium text-fg">
          {label}
        </label>
      )}
      <select
        ref={ref}
        id={fieldId}
        aria-invalid={error ? true : undefined}
        aria-describedby={descId}
        className={`${baseInputClasses} ${error ? 'border-destructive' : ''} ${className}`}
        {...props}
      >
        {children}
      </select>
      <FieldFeedback id={fieldId} hint={hint} error={error} />
    </div>
  );
});

function FieldFeedback({ id, hint, error }: FieldWrapperProps) {
  if (error) {
    return (
      <p id={`${id}-error`} role="alert" className="text-xs font-medium text-destructive">
        {error}
      </p>
    );
  }
  if (hint) {
    return (
      <p id={`${id}-hint`} className="text-xs text-muted-fg">
        {hint}
      </p>
    );
  }
  return null;
}
