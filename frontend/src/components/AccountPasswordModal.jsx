import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { KeyRound, LoaderCircle, X } from 'lucide-react';

const fieldClass =
  'w-full rounded-xl border border-[#D3CCC7]/25 bg-black/5 px-3 py-2 text-sm outline-none transition focus:border-[#EF0606] dark:bg-white/5';

export function AccountPasswordModal({ account, t, onClose, onSaved }) {
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const submit = async (event) => {
    event.preventDefault();
    setError('');
    if (password !== confirmation) {
      setError(t.passwordMismatch);
      return;
    }

    setSaving(true);
    try {
      await window.redrecAPI.setUserPassword(account.id, password);
      onSaved();
    } catch (saveError) {
      setError(
        saveError instanceof Error ? saveError.message : t.accountActionFailed
      );
    } finally {
      setSaving(false);
    }
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[110] flex items-center justify-center bg-black/75 p-4 backdrop-blur-md"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="account-password-title"
        className="bento-card w-full max-w-sm rounded-2xl border border-[#D3CCC7]/20 p-5 shadow-2xl"
      >
        <header className="mb-4 flex items-center justify-between gap-3">
          <h2
            id="account-password-title"
            className="flex items-center gap-2 text-base font-extrabold"
          >
            <KeyRound className="h-4 w-4 text-[#EF0606]" />
            {t.setPassword}
          </h2>
          <button
            type="button"
            disabled={saving}
            onClick={onClose}
            aria-label={t.close}
            className="rounded-full border border-[#D3CCC7]/20 p-1.5 hover:bg-[#EF0606] hover:text-white disabled:opacity-50"
          >
            <X className="h-4 w-4" />
          </button>
        </header>

        <p className="mb-3 truncate text-xs opacity-60" dir="ltr">
          {account.username}
        </p>
        <form onSubmit={submit} className="space-y-3">
          <label className="block space-y-1.5 text-xs font-bold">
            <span>{t.newPassword}</span>
            <input
              type="password"
              autoComplete="new-password"
              minLength={10}
              maxLength={128}
              required
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              className={fieldClass}
              dir="ltr"
            />
          </label>
          <label className="block space-y-1.5 text-xs font-bold">
            <span>{t.confirmPassword}</span>
            <input
              type="password"
              autoComplete="new-password"
              minLength={10}
              maxLength={128}
              required
              value={confirmation}
              onChange={(event) => setConfirmation(event.target.value)}
              className={fieldClass}
              dir="ltr"
            />
          </label>
          {error && (
            <p role="alert" className="text-xs font-semibold text-[#EF0606]">
              {error}
            </p>
          )}
          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              disabled={saving}
              onClick={onClose}
              className="rounded-xl border border-[#D3CCC7]/25 px-3 py-2 text-xs font-bold disabled:opacity-50"
            >
              {t.cancel}
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 rounded-xl bg-[#EF0606] px-3 py-2 text-xs font-extrabold text-white disabled:opacity-60"
            >
              {saving && <LoaderCircle className="h-3.5 w-3.5 animate-spin" />}
              {t.setPassword}
            </button>
          </div>
        </form>
      </section>
    </div>,
    document.body
  );
}
