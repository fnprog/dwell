import { useState, type FormEvent } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Field } from '../components/ui';
import { signIn } from '../sync';
import { Logo, LogoWatermark } from '../components/Icon';

export function Login() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await signIn(email, password);
    } catch (caught) {
      const message = (caught as Error).message;
      setError(message === 'offline' ? 'You are offline. Connect to sign in the first time.' : message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="grid min-h-dvh grid-cols-2 bg-bg font-sans text-tx max-[640px]:grid-cols-1">
      <div className="mx-auto flex min-h-dvh w-full max-w-[620px] flex-col gap-[26px] px-[clamp(28px,7vw,104px)] py-14 max-[640px]:justify-center max-[640px]:px-5 max-[640px]:py-8">
        <a href="/" className="flex min-h-11 items-center gap-3">
          <Logo width={34} height={38} />
          <span className="font-display text-[30px] font-extrabold tracking-[-0.04em] text-tx">Dwell</span>
        </a>

        <div className="mt-auto flex flex-col gap-2.5">
          <span className="text-xs font-semibold tracking-[0.01em] text-gold">Subrent Manager · Ghana</span>
          <h1 className="font-display text-[clamp(40px,4vw,58px)] leading-none font-extrabold tracking-[-0.04em]">
            Welcome
            <br />
            back.
          </h1>
          <p className="text-mu">Your rooms, your money, and every date that matters — one quiet place.</p>
        </div>

        <form className="flex max-w-[430px] flex-col gap-4" onSubmit={submit}>
          <Field label="Email">
            <Input
              type="email"
              autoComplete="username"
              required
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="you@example.com"
            />
          </Field>
          <Field label="Password">
            <Input
              type="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              placeholder="Your password"
            />
          </Field>
          {error && (
            <p className="text-sm text-coral" role="alert">
              {error}
            </p>
          )}
          <Button type="submit" variant="gold" size="lg" className="w-full" disabled={busy}>
            {busy ? 'Signing in…' : 'Sign in'}
          </Button>
          <div className="flex flex-col gap-2.5 text-[13px]">
            <span className="text-mu">New to Dwell? Ask your partner to create your account.</span>
            <a href="mailto:hello@dwell.gh" className="font-semibold text-gold">
              Need a hand? hello@dwell.gh
            </a>
          </div>
        </form>

        <div className="mt-auto flex flex-wrap items-center gap-3.5 text-xs text-mu">
          <span>Works offline</span>
          <span>·</span>
          <span>GHS</span>
          <span>·</span>
          <span>Made for Ghana</span>
        </div>
      </div>

      <div className="relative flex min-h-dvh flex-col justify-end overflow-hidden bg-gold p-12 text-ink max-[640px]:hidden">
        <LogoWatermark className="absolute -top-[70px] -right-[60px] h-[440px] w-[440px] opacity-[0.58]" />
        <div className="relative mb-[22px] -rotate-[3.5deg] self-start rounded-[18px] bg-bone px-5 py-4 text-bink shadow-[0_14px_30px_rgba(0,0,0,0.18)]">
          <span className="font-display text-2xl leading-[1.05] font-extrabold">
            Rent covered.
            <br />
            Rent due.
            <br />
            Nothing lost.
          </span>
          <span className="mt-2 block text-[13px] font-semibold">Every cedi, one calm view.</span>
        </div>
        <p className="relative max-w-[640px] font-display text-[clamp(34px,3.2vw,48px)] leading-[1.08] font-extrabold tracking-[-0.035em]">
          A quieter way to run the rooms you rent.
        </p>
      </div>
    </div>
  );
}
