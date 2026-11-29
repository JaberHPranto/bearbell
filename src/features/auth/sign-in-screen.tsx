import { type FormEvent, useId, useState } from 'react';
import { z } from 'zod';
import { sendSignInCode, verifySignInCode } from '@/data/auth';
import { Button } from '@/ui/button';
import { Kuma } from '@/ui/kuma';
import { Wordmark } from '@/ui/wordmark';

const emailSchema = z.email('Enter a valid email.');
const codeSchema = z.string().regex(/^\d{6}$/, 'The code has 6 digits.');

type Step = { name: 'email' } | { name: 'code'; email: string };

export function SignInScreen() {
  const [step, setStep] = useState<Step>({ name: 'email' });
  const [value, setValue] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const inputId = useId();
  const errorId = useId();

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    const schema = step.name === 'email' ? emailSchema : codeSchema;
    const parsed = schema.safeParse(value.trim());
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Check this field.');
      return;
    }
    setBusy(true);
    try {
      if (step.name === 'email') {
        await sendSignInCode(parsed.data);
        setStep({ name: 'code', email: parsed.data });
        setValue('');
      } else {
        // On success the auth listener updates the router and leaves this screen.
        await verifySignInCode(step.email, parsed.data);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong. Try again.');
    } finally {
      setBusy(false);
    }
  }

  const isCode = step.name === 'code';

  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-6 px-6 py-10">
      <div className="flex flex-col items-center gap-2 text-center">
        <Kuma pose={isCode ? 'listening' : 'waving'} size={200} priority />
        <Wordmark className="text-4xl" />
        <p className="text-muted font-bold">
          {isCode ? `We sent a 6-digit code to ${step.email}.` : 'Sign in to start lifting.'}
        </p>
      </div>

      <form onSubmit={submit} noValidate className="flex flex-col gap-3">
        <label htmlFor={inputId} className="text-sm font-extrabold tracking-wide text-muted">
          {isCode ? 'CODE' : 'EMAIL'}
        </label>
        <input
          id={inputId}
          key={step.name}
          value={value}
          onChange={(e) => setValue(e.target.value)}
          type={isCode ? 'text' : 'email'}
          inputMode={isCode ? 'numeric' : 'email'}
          autoComplete={isCode ? 'one-time-code' : 'email'}
          maxLength={isCode ? 6 : 254}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? errorId : undefined}
          className="h-14 rounded-tile border border-line bg-surface px-4 text-lg font-bold text-ink outline-none focus:border-ember"
          placeholder={isCode ? '••••••' : 'you@example.com'}
        />
        {error && (
          <p id={errorId} role="alert" className="text-sm font-bold text-danger">
            {error}
          </p>
        )}
        <Button type="submit" disabled={busy} className="mt-2 h-14">
          {busy ? 'Please wait…' : isCode ? 'Sign in' : 'Send code'}
        </Button>
        {isCode && (
          <Button
            variant="ghost"
            onClick={() => {
              setStep({ name: 'email' });
              setValue(step.email);
              setError(null);
            }}
          >
            Use a different email
          </Button>
        )}
      </form>
    </main>
  );
}
