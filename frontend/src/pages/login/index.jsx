import React, { useState } from 'react';
import { LoaderCircle } from 'lucide-react';

const fieldClass =
  'w-full rounded-xl border border-[#D3CCC7]/25 bg-black/5 px-4 py-3 text-sm outline-none transition focus:border-[#EF0606] dark:bg-white/5';

export function LoginPage({ t, authUnavailable, onLogin, onToggleLanguage }) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [pending, setPending] = useState(false);

  const submit = async (event) => {
    event.preventDefault();
    setPending(true);
    setError('');
    try {
      await onLogin({ username, password });
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : t.loginFailed);
    } finally {
      setPending(false);
    }
  };

  return (
    <main className="relative flex min-h-screen items-center justify-center overflow-hidden px-4 py-10">
      <div className="ambient-red-glow pointer-events-none fixed inset-x-0 top-0 h-96" />
      <button
        type="button"
        onClick={onToggleLanguage}
        className="absolute top-6 end-6 rounded-full border border-[#D3CCC7]/25 px-4 py-2 text-xs font-extrabold hover:border-[#EF0606]"
      >
        {t.langSwitch}
      </button>
      <section className="bento-card relative w-full max-w-md p-7 sm:p-9">
        <div className="mb-8 text-center">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-[#EF0606] p-1.5 shadow-lg shadow-red-900/30">
            <img src="/assets/brand/mark-white.png" alt="RedRec" className="h-full w-full object-contain" />
          </div>
          <h1 className="text-2xl font-black">{t.loginTitle}</h1>
          <p className="mt-2 text-sm opacity-60">{t.loginSubtitle}</p>
        </div>
        {authUnavailable && (
          <p role="alert" className="mb-4 text-sm font-semibold text-[#EF0606]">
            {t.authUnavailable}
          </p>
        )}
        <form onSubmit={submit} className="space-y-4">
          <label className="block space-y-2 text-sm font-bold">
            <span>{t.username}</span>
            <input
              autoComplete="username"
              autoFocus
              required
              maxLength={32}
              value={username}
              onChange={(event) => setUsername(event.target.value)}
              className={fieldClass}
              dir="ltr"
            />
          </label>
          <label className="block space-y-2 text-sm font-bold">
            <span>{t.password}</span>
            <input
              type="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              className={fieldClass}
              dir="ltr"
            />
          </label>
          {error && <p role="alert" className="text-sm font-semibold text-[#EF0606]">{error}</p>}
          <button
            type="submit"
            disabled={pending}
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#EF0606] px-4 py-3 text-sm font-extrabold text-white transition hover:bg-red-700 disabled:opacity-60"
          >
            {pending && <LoaderCircle className="h-4 w-4 animate-spin" />}
            {t.login}
          </button>
        </form>
      </section>
    </main>
  );
}
