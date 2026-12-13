import React, { useCallback, useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import { useTargetClientsQuery } from '../../hooks/useAppQueries';
import { ChevronDown, Facebook, Instagram, UserPlus } from 'lucide-react';
import { ClientModal } from '../../components/Modals';
import { LoadingSpinner } from '../../components/LoadingSpinner';
import { getLocalizedField, splitLegacyField } from '../../utils/localizedFields';
import { isInvalidEgyptianPhoneError } from '../../utils/phoneErrors';

const EMPTY_FORM = {
  name_ar: '',
  name_en: '',
  category_ar: '',
  category_en: '',
  phone: '',
  notes: '',
  instagram_url: '',
  facebook_url: ''
};

const inputClass =
  'w-full rounded-xl border border-[#D3CCC7]/25 bg-black/5 px-3.5 py-2.5 text-sm outline-none focus:border-[#EF0606] dark:bg-white/5';

function statusLabel(status, t) {
  if (status === 'approved') return t.targetStatusApproved;
  if (status === 'declined') return t.targetStatusDeclined;
  return t.targetStatusPending;
}

function statusClass(status) {
  if (status === 'approved') return 'bg-emerald-500/10 text-emerald-500';
  if (status === 'declined') return 'status-declined';
  return 'bg-amber-500/10 text-amber-500';
}

function formatDate(value, lang) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleDateString(lang === 'ar' ? 'ar-EG' : 'en-US');
}

export default function TargetsPage() {
  const { targets: pageProps } = useOutletContext();
  const {
    user,
    t,
    lang,
    month,
    employees = [],
    onNotify = () => {},
    onClientsChanged
  } = pageProps;
  const targetsQuery = useTargetClientsQuery();
  const targets = targetsQuery.data || [];
  const loading = targetsQuery.isLoading;
  const [submitting, setSubmitting] = useState(false);
  const [actingId, setActingId] = useState(null);
  const [targetsListOpen, setTargetsListOpen] = useState(true);
  const [approvalTarget, setApprovalTarget] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const pageError = error || (targetsQuery.isError ? t.targetLoadFailed : '');
  const isAdmin = user.role === 'admin' || user.role === 'owner';
  const canSubmit = Boolean(user.employee);

  const loadTargets = useCallback(async () => {
    setError('');
    try {
      await targetsQuery.refetch({ throwOnError: true });
    } catch {
      setError(t.targetLoadFailed);
    }
  }, [t.targetLoadFailed, targetsQuery.refetch]);

  const submitTarget = async (event) => {
    event.preventDefault();
    setSubmitting(true);
    setError('');
    setMessage('');
    try {
      await window.redrecAPI.createTargetClient({
        name_ar: form.name_ar.trim(),
        name_en: form.name_en.trim(),
        category: form.category_en.trim() || form.category_ar.trim(),
        category_ar: form.category_ar.trim(),
        category_en: form.category_en.trim(),
        phone: form.phone.trim(),
        notes: form.notes.trim(),
        instagram_url: form.instagram_url.trim() || undefined,
        facebook_url: form.facebook_url.trim() || undefined
      });
      setForm(EMPTY_FORM);
      setMessage(t.targetSubmitted);
      await loadTargets();
    } catch (submitError) {
      if (isInvalidEgyptianPhoneError(submitError) && form.phone.trim()) {
        onNotify(t.invalidEgyptianPhone);
        return;
      }
      setError(t.targetSubmitFailed);
    } finally {
      setSubmitting(false);
    }
  };

  const declineTarget = async (target) => {
    if (!window.confirm(t.confirmDeclineTarget)) return;
    setActingId(target.id);
    setError('');
    setMessage('');
    try {
      await window.redrecAPI.declineTargetClient(target.id);
      setMessage(t.targetDeclined);
      await loadTargets();
    } catch {
      setError(t.targetReviewFailed);
    } finally {
      setActingId(null);
    }
  };

  const approvalInitial = approvalTarget
    ? {
        name_ar: approvalTarget.name_ar,
        name_en: approvalTarget.name_en,
        category: approvalTarget.category,
        category_ar:
          approvalTarget.category_ar || splitLegacyField(approvalTarget.category).arabic,
        category_en:
          approvalTarget.category_en || splitLegacyField(approvalTarget.category).english,
        phone: approvalTarget.phone || '',
        monthly_fee: 0,
        pkg_videos: 0,
        pkg_shooting: 0,
        pkg_content: 0,
        pkg_designs: 0,
        pkg_stories: 0,
        pkg_posts: 0,
        status: 'active',
        notes: approvalTarget.notes
      }
    : null;

  return (
    <div className="mx-auto max-w-7xl space-y-5 pb-28">
      <header className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#EF0606]/15 text-[#EF0606]">
            <UserPlus className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-xl font-black">{t.targetClients}</h1>
            <p className="mt-1 text-xs opacity-60">{t.targetClientsSubtitle}</p>
          </div>
      </header>

      <div dir="ltr" className="grid items-start gap-5 lg:grid-cols-2">
        <section dir={lang === 'ar' ? 'rtl' : 'ltr'} className="bento-card p-5 sm:p-7">
        {canSubmit ? (
          <form onSubmit={submitTarget} className="grid gap-3 sm:grid-cols-2">
            <label className="space-y-1.5 text-xs font-bold">
              <span>{t.targetNameArabic}</span>
              <input
                required
                maxLength={80}
                value={form.name_ar}
                onChange={(event) => setForm({ ...form, name_ar: event.target.value })}
                className={inputClass}
              />
            </label>
            <label className="space-y-1.5 text-xs font-bold">
              <span>{t.targetNameEnglish} <span className="opacity-50">({t.optional})</span></span>
              <input
                maxLength={80}
                value={form.name_en}
                onChange={(event) => setForm({ ...form, name_en: event.target.value })}
                className={inputClass}
                dir="ltr"
              />
            </label>
            <label className="space-y-1.5 text-xs font-bold">
              <span>{t.targetCategory} <span className="opacity-50">({t.optional})</span></span>
              <input
                maxLength={80}
                value={form.category_en}
                onChange={(event) => setForm({
                  ...form,
                  category_en: event.target.value,
                  category_ar: ''
                })}
                className={inputClass}
                dir="ltr"
                lang="en"
              />
            </label>
            <label className="space-y-1.5 text-xs font-bold">
              <span>{t.targetPhone} <span className="opacity-50">({t.optional})</span></span>
              <input
                type="tel"
                maxLength={32}
                value={form.phone}
                onChange={(event) => setForm({ ...form, phone: event.target.value })}
                className={inputClass}
                dir="ltr"
                lang="en"
              />
            </label>
            <label className="space-y-1.5 text-xs font-bold">
              <span>{t.instagramLink} <span className="opacity-50">({t.optional})</span></span>
              <input
                type="url"
                maxLength={500}
                pattern="https://.*"
                placeholder="https://"
                value={form.instagram_url}
                onChange={(event) => setForm({ ...form, instagram_url: event.target.value })}
                className={inputClass}
                dir="ltr"
              />
            </label>
            <label className="space-y-1.5 text-xs font-bold">
              <span>{t.facebookLink} <span className="opacity-50">({t.optional})</span></span>
              <input
                type="url"
                maxLength={500}
                pattern="https://.*"
                placeholder="https://"
                value={form.facebook_url}
                onChange={(event) => setForm({ ...form, facebook_url: event.target.value })}
                className={inputClass}
                dir="ltr"
              />
            </label>
            <label className="space-y-1.5 text-xs font-bold sm:col-span-2">
              <span>{t.targetNotes} <span className="opacity-50">({t.optional})</span></span>
              <textarea
                rows={3}
                maxLength={2000}
                value={form.notes}
                onChange={(event) => setForm({ ...form, notes: event.target.value })}
                className={inputClass}
              />
            </label>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#EF0606] px-4 py-3 text-sm font-extrabold text-white disabled:opacity-60 sm:col-span-2"
            >
              {submitting && <LoadingSpinner />}
              {t.submitTargetClient}
            </button>
          </form>
        ) : (
          <p role="alert" className="text-sm font-semibold text-amber-500">{t.memberNotLinked}</p>
        )}
        </section>

        <section dir={lang === 'ar' ? 'rtl' : 'ltr'} className="bento-card p-5 sm:p-7">
          <div className="mb-4 flex items-center justify-between gap-3">
            <h2 className="text-lg font-black">{t.targetClients}</h2>
            <button
              type="button"
              aria-expanded={targetsListOpen}
              onClick={() => setTargetsListOpen((open) => !open)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#D3CCC7]/20 px-3 py-1.5 text-xs font-bold hover:bg-black/5 dark:hover:bg-white/5"
            >
              {targetsListOpen ? t.hideList : t.showList}
              <ChevronDown className={`h-3.5 w-3.5 transition-transform ${targetsListOpen ? 'rotate-180' : ''}`} />
            </button>
          </div>
          {targetsListOpen && (
            <div className="h-[32rem] max-h-[65vh] overflow-y-auto overscroll-contain pe-1">
        {loading ? (
          <div className="flex justify-center py-8"><LoadingSpinner className="text-[#EF0606]" /></div>
        ) : targets.length === 0 ? (
          <p className="py-6 text-center text-sm opacity-60">{t.noTargetClients}</p>
        ) : (
          <ul className="space-y-3">
            {targets.map((target) => {
              const name = lang === 'ar'
                ? target.name_ar
                : target.name_en || '—';
              const submitter = employees.find(
                (employee) => employee.id === target.submitted_by_employee_id
              );
              const submittedBy = lang === 'ar'
                ? submitter?.name_ar || target.submitted_by_employee_name
                : target.submitted_by_employee_name_en || submitter?.name_en || '—';
              const category = getLocalizedField({
                arabic: target.category_ar,
                english: target.category_en,
                legacy: target.category
              }, lang);
              return (
                <li key={target.id} className="rounded-2xl border border-[#D3CCC7]/15 p-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h3 className="truncate text-sm font-black">{name}</h3>
                      {category && <p className="mt-1 text-xs opacity-60">{category}</p>}
                      {target.phone && <p className="mt-1 text-xs opacity-60" dir="ltr" lang="en">{target.phone}</p>}
                    </div>
                    <span className={`rounded-full px-3 py-1 text-xs font-bold ${statusClass(target.status)}`}>
                      {statusLabel(target.status, t)}
                    </span>
                  </div>

                  {target.notes && <p className="mt-3 whitespace-pre-wrap text-sm opacity-80">{target.notes}</p>}

                  {(target.instagram_url || target.facebook_url) && (
                    <div className="mt-3 flex flex-wrap gap-3 text-xs font-semibold">
                      {target.instagram_url && (
                        <a href={target.instagram_url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 text-[#EF0606]">
                          <Instagram className="h-3.5 w-3.5" /> Instagram
                        </a>
                      )}
                      {target.facebook_url && (
                        <a href={target.facebook_url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 text-[#EF0606]">
                          <Facebook className="h-3.5 w-3.5" /> Facebook
                        </a>
                      )}
                    </div>
                  )}

                  <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs opacity-60">
                    <span>{t.submittedBy}: {submittedBy}</span>
                    <span>{t.submittedAt}: {formatDate(target.created_at, lang)}</span>
                  </div>

                  {isAdmin && target.status === 'pending' && (
                    <div className="mt-4 flex flex-wrap gap-2">
                      <button
                        type="button"
                        disabled={actingId !== null}
                        onClick={() => setApprovalTarget(target)}
                        className="rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white disabled:opacity-60"
                      >
                        {t.approveTarget}
                      </button>
                      <button
                        type="button"
                        disabled={actingId !== null}
                        onClick={() => declineTarget(target)}
                        className="rounded-xl border border-[#EF0606]/40 px-4 py-2 text-xs font-bold text-[#EF0606] disabled:opacity-60"
                      >
                        {actingId === target.id ? <LoadingSpinner /> : t.declineTarget}
                      </button>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
            </div>
          )}
        {pageError && <p role="alert" className="mt-4 text-sm font-semibold text-[#EF0606]">{pageError}</p>}
        {message && <p role="status" className="mt-4 text-sm font-semibold text-emerald-500">{message}</p>}
        </section>
      </div>

      {approvalTarget && (
        <ClientModal
          key={approvalTarget.id}
          initial={approvalInitial}
          title={t.completeTargetClient}
          t={t}
          onClose={() => setApprovalTarget(null)}
          onUploadPhoto={(file) => window.redrecAPI.uploadPendingPhoto('clients', file)}
          onDeletePendingPhoto={(url) => window.redrecAPI.deletePendingPhoto('clients', url)}
          onSave={async (payload) => {
            try {
              await window.redrecAPI.approveTargetClient(
                approvalTarget.id,
                payload,
                month,
              );
            } catch (reviewError) {
              if (isInvalidEgyptianPhoneError(reviewError) && payload.phone?.trim()) {
                onNotify(t.invalidEgyptianPhone);
                return;
              }
              if (reviewError?.status === 409 && reviewError.message?.toLowerCase().includes('phone')) {
                throw new Error(t.targetDuplicatePhone);
              }
              throw new Error(t.targetReviewFailed);
            }
            setApprovalTarget(null);
            setMessage(t.targetApproved);
            await loadTargets();
            await onClientsChanged();
          }}
        />
      )}
    </div>
  );
}
