import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { X, Trash2 } from 'lucide-react';
import { formatMoney, formatMonthLabel } from '../i18n';
import { LoadingSpinner } from './LoadingSpinner';
import { useApiAction } from '../hooks/useApiAction';
import { splitLegacyField } from '../utils/localizedFields';
import {
  responsibilityFields
} from '../utils/workCategories';
import {
  formatPackageOverflowMessage,
  getAssignedPackageUnits,
  PACKAGE_FIELD_BY_CATEGORY
} from '../utils/packageAllocation';

const CLIENT_PLAN_CATEGORIES = Object.keys(PACKAGE_FIELD_BY_CATEGORY);

function ActionError({ message }) {
  return message ? <p className="text-xs text-[#EF0606]">{message}</p> : null;
}

function ModalFrame({ title, onClose, closeLabel = 'Close', children }) {
  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-md"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="bento-card relative max-h-[85vh] w-full max-w-xl overflow-y-auto p-6 shadow-2xl">
        <div className="mb-5 flex items-center justify-between border-b border-[#D3CCC7]/15 pb-3">
          <h3 className="text-lg font-extrabold">{title}</h3>
          <button
            type="button"
            onClick={onClose}
            aria-label={closeLabel}
            className="rounded-full border border-[#D3CCC7]/20 p-1.5 hover:bg-[#EF0606] hover:text-white cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        {children}
      </div>
    </div>,
    document.body
  );
}

function PackageOverflowModal({
  t,
  message,
  onClose,
  onConfirm,
  pending = false
}) {
  return (
    <ModalFrame
      title={t.packageOverflowTitle}
      onClose={onClose}
      closeLabel={t.close}
    >
      <p className="text-sm leading-relaxed">{message}</p>
      <div className="mt-5 flex justify-end gap-2">
        <button
          type="button"
          onClick={onClose}
          className="rounded-xl border border-[#D3CCC7]/25 px-4 py-2 text-xs font-bold"
        >
          {t.cancel}
        </button>
        <button
          type="button"
          onClick={onConfirm}
          disabled={pending}
          className="rounded-xl bg-[#EF0606] px-4 py-2 text-xs font-extrabold text-white disabled:opacity-60"
        >
          {t.addAsExtra}
        </button>
      </div>
    </ModalFrame>
  );
}

export function RedRecMonthlyTaskModal({
  initial,
  month,
  t,
  lang,
  readOnly = false,
  onClose,
  onSave
}) {
  const { pendingKey, error, run } = useApiAction();
  const [form, setForm] = useState({
    id: initial?.id || null,
    title: initial?.title || '',
    category: initial?.category || 'videos',
    month: initial?.month || month,
    progress_mode: initial?.progress_mode || 'count',
    target_count: initial?.target_count || 1,
    description: initial?.description || ''
  });
  const targetUsesClientPlan = CLIENT_PLAN_CATEGORIES.includes(form.category);

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (readOnly) return;
    if (!form.title.trim()) return;
    await run('submit', () =>
      onSave({
        ...form,
        title: form.title.trim(),
        target_count: form.progress_mode === 'percentage' ? 100 : Number(form.target_count),
        description: form.description.trim()
      })
    );
  };

  return (
    <ModalFrame
      title={
        readOnly
          ? t.taskDetails
          : form.id
            ? t.editRedRecMonthlyTask
            : t.addRedRecMonthlyTask
      }
      onClose={onClose}
      closeLabel={t.close}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className={labelCls}>{t.taskTitle}</label>
          <input
            required
            readOnly={readOnly}
            maxLength={160}
            value={form.title}
            onChange={(event) => setForm({ ...form, title: event.target.value })}
            className={inputCls}
          />
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className={labelCls}>{t.category}</label>
            <select
              disabled={readOnly}
              value={form.category}
              onChange={(event) => {
                const category = event.target.value;
                setForm({
                  ...form,
                  category,
                  progress_mode:
                    category === 'website' ? 'percentage' : form.progress_mode,
                  target_count: category === 'website' ? 100 : form.target_count
                });
              }}
              className={inputCls}
            >
              {['shooting', 'videos', 'content', 'designs', 'stories', 'posts', 'website', 'other'].map((category) => (
                <option key={category} value={category} className="bg-black text-white">
                  {t[category]}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className={labelCls}>{t.monthLabel}</label>
            <input
              readOnly
              value={formatMonthLabel(form.month, lang)}
              className={`${inputCls} opacity-70`}
            />
          </div>
          <div>
            <label className={labelCls}>{t.progressMode}</label>
            <select
              disabled={readOnly}
              value={form.progress_mode}
              onChange={(event) => {
                const progress_mode = event.target.value;
                setForm({
                  ...form,
                  progress_mode,
                  target_count: progress_mode === 'percentage' ? 100 : 1
                });
              }}
              className={inputCls}
            >
              <option value="count" className="bg-black text-white">{t.countProgress}</option>
              <option value="percentage" className="bg-black text-white">{t.percentageProgress}</option>
            </select>
          </div>
          {targetUsesClientPlan ? (
            <p className="self-end rounded-xl bg-black/[0.03] p-3 text-xs leading-relaxed opacity-70 dark:bg-white/[0.03]">
              {t.goalTargetCalculated}
            </p>
          ) : form.progress_mode === 'count' && (
            <div>
              <label className={labelCls}>{t.goalTarget}</label>
              <input
                required
                readOnly={readOnly}
                type="number"
                min="1"
                step="1"
                value={form.target_count}
                onChange={(event) => setForm({ ...form, target_count: event.target.value })}
                className={inputCls}
              />
              </div>
          )}
        </div>

        <div>
          <label className={labelCls}>{t.goalDescription}</label>
          <textarea
            rows={3}
            readOnly={readOnly}
            maxLength={2000}
            value={form.description}
            onChange={(event) => setForm({ ...form, description: event.target.value })}
            className={inputCls}
          />
        </div>

        <ActionError message={error} />
        <div className="flex justify-end gap-2 pt-2">
          <button type="button" onClick={onClose} className="rounded-xl border border-[#D3CCC7]/25 px-4 py-2 text-xs font-bold cursor-pointer">
            {readOnly ? t.close : t.cancel}
          </button>
          {!readOnly && (
            <button type="submit" disabled={pendingKey === 'submit'} className="inline-flex items-center gap-2 rounded-xl bg-[#EF0606] px-5 py-2 text-xs font-extrabold text-white disabled:opacity-60 cursor-pointer">
              {pendingKey === 'submit' && <LoadingSpinner />}
              {t.save}
            </button>
          )}
        </div>
      </form>
    </ModalFrame>
  );
}

export function ConfirmDialog({
  title,
  message,
  t,
  lang,
  error,
  pending,
  onCancel,
  onConfirm
}) {
  return createPortal(
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
      onClick={(event) => {
        if (event.target === event.currentTarget && !pending) onCancel();
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="confirm-dialog-title"
        className="bento-card w-full max-w-md rounded-3xl border border-[#D3CCC7]/20 p-6 shadow-2xl"
        dir={lang === 'ar' ? 'rtl' : 'ltr'}
      >
        <div className="mb-4 flex items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#EF0606]/15 text-[#EF0606]">
              <Trash2 className="h-5 w-5" />
            </div>
            <h2 id="confirm-dialog-title" className="text-lg font-extrabold">
              {title || t.confirmDeleteTitle}
            </h2>
          </div>
          <button
            type="button"
            disabled={pending}
            onClick={onCancel}
            aria-label={t.close}
            className="shrink-0 rounded-full border border-[#D3CCC7]/20 p-1.5 hover:bg-[#EF0606] hover:text-white disabled:opacity-50"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <p className="text-sm leading-relaxed opacity-75">{message}</p>
        {error && <p role="alert" className="mt-3 text-xs text-[#EF0606]">{error}</p>}
        <div className="mt-6 flex justify-end gap-2">
          <button
            type="button"
            disabled={pending}
            onClick={onCancel}
            className="rounded-xl border border-[#D3CCC7]/25 px-4 py-2.5 text-sm font-bold hover:bg-black/5 disabled:opacity-50 dark:hover:bg-white/5"
          >
            {t.cancel}
          </button>
          <button
            type="button"
            disabled={pending}
            onClick={onConfirm}
            className="inline-flex min-w-24 items-center justify-center gap-2 rounded-xl bg-[#EF0606] px-4 py-2.5 text-sm font-bold text-white hover:opacity-90 disabled:opacity-60"
          >
            {pending && <LoadingSpinner />}
            {t.delete}
          </button>
        </div>
      </section>
    </div>,
    document.body
  );
}

const inputCls =
  'w-full rounded-xl border border-[#D3CCC7]/25 bg-black/5 px-3.5 py-2.5 text-sm outline-none focus:border-[#EF0606] dark:bg-white/5';
const labelCls = 'mb-1 block text-xs font-bold opacity-75';

export function ClientModal({
  initial,
  title,
  t,
  lang,
  onClose,
  onSave,
  onUploadPhoto,
  onDeletePendingPhoto
}) {
  const { pendingKey, error, run } = useApiAction();
  const [photoFile, setPhotoFile] = useState(null);
  const legacyCategory = splitLegacyField(initial?.category);
  const [form, setForm] = useState({
    id: initial?.id || null,
    name_ar: initial?.name_ar || '',
    name_en: initial?.name_en || '',
    category_ar: initial?.category_ar || legacyCategory.arabic,
    category_en: initial?.category_en || legacyCategory.english,
    phone: initial?.phone || '',
    monthly_fee: initial?.monthly_fee ?? 10000,
    pkg_videos: initial?.pkg_videos ?? 8,
    pkg_shooting: initial?.pkg_shooting ?? 2,
    pkg_content: initial?.pkg_content ?? 8,
    pkg_designs: initial?.pkg_designs ?? 12,
    pkg_stories: initial?.pkg_stories ?? 30,
    pkg_posts: initial?.pkg_posts ?? 0,
    status: initial?.status || 'active',
    notes: initial?.notes || ''
  });

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.name_ar.trim()) return;
    await run('submit', async () => {
      let uploadedUrl = null;
      try {
        const payload = {
          ...form,
          category: form.category_ar.trim() || form.category_en.trim()
        };
        if (!form.id && photoFile) {
          uploadedUrl = await onUploadPhoto(photoFile);
          if (!uploadedUrl) throw new Error('Photo upload did not return a URL');
          payload.logo_url = uploadedUrl;
        }
        await onSave(payload);
      } catch (saveError) {
        if (uploadedUrl) {
          try {
            await onDeletePendingPhoto(uploadedUrl);
          } catch (cleanupError) {
            throw new Error(
              `${saveError.message}; uploaded photo cleanup failed: ${cleanupError.message}`
            );
          }
        }
        throw saveError;
      }
    });
  };

  return (
    <ModalFrame
      title={title || (form.id
        ? `${t.edit}: ${lang === 'ar' ? form.name_ar : form.name_en || '—'}`
        : t.addClient)}
      onClose={onClose}
      closeLabel={t.close}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label className={labelCls}>{t.clientNameAr}</label>
            <input
              required
              value={form.name_ar}
              onChange={(e) => setForm({ ...form, name_ar: e.target.value })}
              className={inputCls}
            />
          </div>
          <div>
            <label className={labelCls}>{t.clientNameEn}</label>
            <input
              value={form.name_en}
              onChange={(e) => setForm({ ...form, name_en: e.target.value })}
              className={inputCls}
            />
          </div>
          <div>
            <label className={labelCls}>{t.clientCategory}</label>
            <input
              value={form.category_en}
              onChange={(e) => setForm({
                ...form,
                category_en: e.target.value,
                category_ar: ''
              })}
              className={inputCls}
              dir="ltr"
              lang="en"
            />
          </div>
          <div>
            <label className={labelCls}>{t.phone}</label>
            <input
              type="tel"
              maxLength={32}
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
              dir="ltr"
              lang="en"
              className={inputCls}
            />
          </div>
          <div>
            <label className={labelCls}>{t.monthlyFee} ({t.egp})</label>
            <input
              type="number"
              min="0"
              value={form.monthly_fee}
              onChange={(e) => setForm({ ...form, monthly_fee: Number(e.target.value) })}
              className={inputCls}
            />
          </div>
          <div>
            <label className={labelCls}>{t.status}</label>
            <select
              value={form.status}
              onChange={(e) => setForm({ ...form, status: e.target.value })}
              className={inputCls}
            >
              <option value="active" className="bg-black text-white">{t.active}</option>
              <option value="paused" className="bg-black text-white">{t.paused}</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {[
            ['pkg_videos', t.videos],
            ['pkg_shooting', t.shooting],
            ['pkg_content', t.content],
            ['pkg_designs', t.designs],
            ['pkg_stories', t.stories],
            ['pkg_posts', t.posts]
          ].map(([key, label]) => (
            <div key={key}>
              <label className={labelCls}>{label}</label>
              <input
                type="number"
                min="0"
                value={form[key]}
                onChange={(e) => setForm({ ...form, [key]: Number(e.target.value) })}
                className={inputCls}
              />
            </div>
          ))}
        </div>

        <div>
          <label className={labelCls}>{t.notes}</label>
          <textarea
            rows={2}
            value={form.notes}
            onChange={(e) => setForm({ ...form, notes: e.target.value })}
            className={inputCls}
          />
        </div>

        {!form.id && (
          <div>
            <label className={labelCls}>{t.uploadLogo}</label>
            <input
              type="file"
              accept="image/png,image/jpeg,image/webp,image/svg+xml"
              onChange={(e) => setPhotoFile(e.target.files?.[0] || null)}
              className={inputCls}
            />
            {photoFile && <p className="mt-1 text-xs opacity-65">{photoFile.name}</p>}
          </div>
        )}

        <ActionError message={error} />
        <div className="flex justify-end gap-2 pt-2">
          <button type="button" onClick={onClose} className="rounded-xl border border-[#D3CCC7]/25 px-4 py-2 text-xs font-bold cursor-pointer">
            {t.cancel}
          </button>
          <button type="submit" disabled={pendingKey === 'submit'} className="inline-flex items-center gap-2 rounded-xl bg-[#EF0606] px-5 py-2 text-xs font-extrabold text-white disabled:opacity-60 cursor-pointer">
            {pendingKey === 'submit' && <LoadingSpinner />}
            {t.save}
          </button>
        </div>
      </form>
    </ModalFrame>
  );
}

export function PaymentModal({ clients, initialClient, month, t, lang, onClose, onSave }) {
  const { pendingKey, error, run } = useApiAction();
  const defaultClient = initialClient || clients[0] || null;
  const [clientId, setClientId] = useState(defaultClient ? String(defaultClient.id) : '');
  const selected = clients.find((c) => String(c.id) === clientId);
  const [amount, setAmount] = useState(selected ? String(selected.remaining_amount || selected.effective_fee || 0) : '');
  const [paymentDate, setPaymentDate] = useState(new Date().toISOString().slice(0, 10));
  const [method, setMethod] = useState('InstaPay');
  const [notes, setNotes] = useState('');

  const handleClientChange = (newId) => {
    setClientId(newId);
    const c = clients.find((item) => String(item.id) === newId);
    if (c) setAmount(String(c.remaining_amount > 0 ? c.remaining_amount : c.effective_fee));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!clientId || Number(amount) <= 0) return;
    await run('submit', () => onSave({
      client_id: Number(clientId),
      month,
      amount: Number(amount),
      payment_date: paymentDate,
      method,
      notes
    }));
  };

  return (
    <ModalFrame title={t.recordPayment} onClose={onClose} closeLabel={t.close}>
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className={labelCls}>{t.client}</label>
          <select value={clientId} onChange={(e) => handleClientChange(e.target.value)} className={inputCls}>
            {clients.map((c) => (
              <option key={c.id} value={String(c.id)} className="bg-black text-white">
                {lang === 'ar' ? c.name_ar : c.name_en || '—'} ({t.remaining}: {formatMoney(c.remaining_amount)} {t.egp})
              </option>
            ))}
          </select>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label className={labelCls}>{t.amount}</label>
            <input
              type="number"
              min="1"
              required
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className={inputCls}
            />
          </div>
          <div>
            <label className={labelCls}>{t.paymentDate}</label>
            <input
              type="date"
              required
              value={paymentDate}
              onChange={(e) => setPaymentDate(e.target.value)}
              className={inputCls}
            />
          </div>
        </div>

        <div>
          <label className={labelCls}>{t.paymentMethod}</label>
          <select value={method} onChange={(e) => setMethod(e.target.value)} className={inputCls}>
            <option value="InstaPay" className="bg-black text-white">InstaPay</option>
            <option value="Vodafone Cash" className="bg-black text-white">Vodafone Cash</option>
            <option value="Cash" className="bg-black text-white">Cash / كاش</option>
            <option value="Bank Transfer" className="bg-black text-white">Bank Transfer / تحويل بنكي</option>
          </select>
        </div>

        <div>
          <label className={labelCls}>{t.notes}</label>
          <input value={notes} onChange={(e) => setNotes(e.target.value)} className={inputCls} />
        </div>

        <ActionError message={error} />
        <div className="flex justify-end gap-2 pt-2">
          <button type="button" onClick={onClose} className="rounded-xl border border-[#D3CCC7]/25 px-4 py-2 text-xs font-bold cursor-pointer">
            {t.cancel}
          </button>
          <button type="submit" disabled={pendingKey === 'submit'} className="inline-flex items-center gap-2 rounded-xl bg-[#EF0606] px-5 py-2 text-xs font-extrabold text-white disabled:opacity-60 cursor-pointer">
            {pendingKey === 'submit' && <LoadingSpinner />}
            {t.save}
          </button>
        </div>
      </form>
    </ModalFrame>
  );
}

export function PaymentHistoryModal({ client, t, lang, onClose, onDeletePayment }) {
  const { pendingKey, error, run } = useApiAction();
  const [paymentToDelete, setPaymentToDelete] = useState(null);
  const name = lang === 'ar' ? client.name_ar : client.name_en || '—';
  const confirmPaymentDelete = () => {
    if (!paymentToDelete) return;
    const payment = paymentToDelete;
    run(payment.id, async () => {
      await onDeletePayment(payment.id);
      setPaymentToDelete(null);
    });
  };
  return (
    <ModalFrame title={`${t.paymentHistory} — ${name}`} onClose={onClose} closeLabel={t.close}>
      <div className="space-y-3">
        <ActionError message={error} />
        {(client.payments || []).length === 0 ? (
          <p className="py-6 text-center text-sm opacity-65">{t.noPaymentsYet}</p>
        ) : (
          client.payments.map((p) => (
            <div
              key={p.id}
              className="flex items-center justify-between rounded-2xl border border-[#D3CCC7]/20 bg-black/[0.03] px-4 py-3 dark:bg-white/[0.03]"
            >
              <div>
                <div className="num-tabular text-sm font-extrabold text-emerald-500">
                  {formatMoney(p.amount)} {t.egp}
                </div>
                <div className="text-xs opacity-65">
                  {p.payment_date} • {p.method} {p.notes ? `• ${p.notes}` : ''}
                </div>
              </div>
              <button
                disabled={pendingKey !== null}
                onClick={() => setPaymentToDelete(p)}
                className="rounded-lg p-1.5 text-[#EF0606] hover:bg-[#EF0606]/10 disabled:opacity-50 cursor-pointer"
              >
                {pendingKey === p.id ? <LoadingSpinner /> : <Trash2 className="h-4 w-4" />}
              </button>
            </div>
          ))
        )}
        {paymentToDelete && (
          <ConfirmDialog
            title={t.confirmDeleteTitle}
            message={t.confirmDeletePayment}
            t={t}
            lang={lang}
            error={error}
            pending={pendingKey === paymentToDelete.id}
            onCancel={() => setPaymentToDelete(null)}
            onConfirm={confirmPaymentDelete}
          />
        )}
      </div>
    </ModalFrame>
  );
}

export function EmployeeModal({
  initial,
  t,
  lang,
  workCategories = [],
  onClose,
  onSave,
  onUploadPhoto,
  onDeletePendingPhoto
}) {
  const { pendingKey, error, run } = useApiAction();
  const [photoFile, setPhotoFile] = useState(null);
  const defaultCategory = workCategories.find(
    (category) => category.name === initial?.role
  );
  const legacyResponsibilities = splitLegacyField(
    initial?.responsibilities ||
    defaultCategory?.responsibilities ||
    workCategories[0]?.responsibilities
  );
  const [form, setForm] = useState({
    id: initial?.id || null,
    name_ar: initial?.name_ar || '',
    name_en: initial?.name_en || '',
    role: initial?.role || workCategories[0]?.name || '',
    monthly_salary: initial?.monthly_salary ?? 0,
    phone: initial?.phone || '',
    responsibilities_ar:
      initial?.responsibilities_ar || legacyResponsibilities.arabic,
    responsibilities_en:
      initial?.responsibilities_en || legacyResponsibilities.english,
    avatar_color: initial?.avatar_color || '#EF0606',
    status: initial?.status || 'active'
  });

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.name_ar.trim()) return;
    await run('submit', async () => {
      let uploadedUrl = null;
      try {
        const payload = {
          ...form,
          responsibilities:
            form.responsibilities_ar.trim() || form.responsibilities_en.trim()
        };
        if (!form.id && photoFile) {
          uploadedUrl = await onUploadPhoto(photoFile);
          if (!uploadedUrl) throw new Error('Photo upload did not return a URL');
          payload.photo_url = uploadedUrl;
        }
        await onSave(payload);
      } catch (saveError) {
        if (uploadedUrl) {
          try {
            await onDeletePendingPhoto(uploadedUrl);
          } catch (cleanupError) {
            throw new Error(
              `${saveError.message}; uploaded photo cleanup failed: ${cleanupError.message}`
            );
          }
        }
        throw saveError;
      }
    });
  };

  return (
    <ModalFrame
      title={form.id
        ? `${t.edit}: ${lang === 'ar' ? form.name_ar : form.name_en || '—'}`
        : t.addEmployee}
      onClose={onClose}
      closeLabel={t.close}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label className={labelCls}>{t.empNameAr}</label>
            <input required value={form.name_ar} onChange={(e) => setForm({ ...form, name_ar: e.target.value })} className={inputCls} />
          </div>
          <div>
            <label className={labelCls}>{t.empNameEn}</label>
            <input value={form.name_en} onChange={(e) => setForm({ ...form, name_en: e.target.value })} className={inputCls} />
          </div>
          <div>
            <label className={labelCls}>{t.empRole}</label>
            <select
              required
              value={form.role}
              onChange={(event) => {
                const category = workCategories.find(
                  (item) => item.name === event.target.value
                );
                setForm({
                  ...form,
                  role: event.target.value,
                  ...responsibilityFields(category?.responsibilities || '')
                });
              }}
              className={inputCls}
            >
              {form.role && !workCategories.some((category) => category.name === form.role) && (
                <option value={form.role}>{form.role}</option>
              )}
              {workCategories.map((category) => (
                <option key={category.name} value={category.name}>{category.name}</option>
              ))}
            </select>
          </div>
          <div>
            <label className={labelCls}>{t.baseSalary} ({t.egp})</label>
            <input
              type="number"
              min="0"
              value={form.monthly_salary}
              onChange={(e) => setForm({ ...form, monthly_salary: Number(e.target.value) })}
              className={inputCls}
            />
          </div>
          <div>
            <label className={labelCls}>{t.phone}</label>
            <input
              type="tel"
              maxLength={32}
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
              dir="ltr"
              lang="en"
              className={inputCls}
            />
          </div>
        </div>

        {!form.id && (
          <div>
            <label className={labelCls}>{t.uploadPhoto}</label>
            <input
              type="file"
              accept="image/png,image/jpeg,image/webp,image/svg+xml"
              onChange={(e) => setPhotoFile(e.target.files?.[0] || null)}
              className={inputCls}
            />
            {photoFile && <p className="mt-1 text-xs opacity-65">{photoFile.name}</p>}
          </div>
        )}

        <div>
          <label className={labelCls}>{t.responsibilities}</label>
          <textarea
            maxLength={2000}
            rows={3}
            value={lang === 'ar'
              ? form.responsibilities_ar || form.responsibilities_en
              : form.responsibilities_en || form.responsibilities_ar}
            onChange={(e) => setForm({
              ...form,
              ...responsibilityFields(e.target.value)
            })}
            className={inputCls}
            dir={/[\u0600-\u06FF]/.test(
              lang === 'ar'
                ? form.responsibilities_ar || form.responsibilities_en
                : form.responsibilities_en || form.responsibilities_ar
            ) ? 'rtl' : 'ltr'}
          />
        </div>

        <ActionError message={error} />
        <div className="flex justify-end gap-2 pt-2">
          <button type="button" onClick={onClose} className="rounded-xl border border-[#D3CCC7]/25 px-4 py-2 text-xs font-bold cursor-pointer">
            {t.cancel}
          </button>
          <button type="submit" disabled={pendingKey === 'submit'} className="inline-flex items-center gap-2 rounded-xl bg-[#EF0606] px-5 py-2 text-xs font-extrabold text-white disabled:opacity-60 cursor-pointer">
            {pendingKey === 'submit' && <LoadingSpinner />}
            {t.save}
          </button>
        </div>
      </form>
    </ModalFrame>
  );
}

export function SalaryModal({ employee, month, t, lang, onClose, onSave }) {
  const { pendingKey, error, run } = useApiAction();
  const [baseSalary, setBaseSalary] = useState(Number(employee.base_salary || 0));
  const [bonus, setBonus] = useState(Number(employee.bonus || 0));
  const [deduction, setDeduction] = useState(Number(employee.deduction || 0));
  const [payments, setPayments] = useState(() => {
    if (Array.isArray(employee.month_payments) && employee.month_payments.length) {
      return employee.month_payments.map((payment) => ({
        amount: Number(payment.amount || 0),
        date: payment.date || '',
        notes: payment.notes || ''
      }));
    }
    return Number(employee.paid_amount || 0) > 0
      ? [{
          amount: Number(employee.paid_amount),
          date: employee.month_paid_date || '',
          notes: ''
        }]
      : [];
  });
  const [installmentAmount, setInstallmentAmount] = useState('');
  const [installmentDate, setInstallmentDate] = useState(new Date().toISOString().slice(0, 10));
  const [installmentNotes, setInstallmentNotes] = useState('');
  const [notes, setNotes] = useState(employee.month_notes || '');
  const [syncBase, setSyncBase] = useState(true);

  const net = Math.max(0, Number(baseSalary) + Number(bonus) - Number(deduction));
  const paidAmount = payments.reduce((total, payment) => total + Number(payment.amount || 0), 0);

  const addInstallment = () => {
    const amount = Number(installmentAmount);
    if (!Number.isFinite(amount) || amount <= 0 || !installmentDate) return;
    setPayments((current) => [
      ...current,
      { amount, date: installmentDate, notes: installmentNotes.trim() }
    ]);
    setInstallmentAmount('');
    setInstallmentNotes('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    await run('submit', () => onSave({
      employee_id: employee.id,
      month,
      base_salary: Number(baseSalary),
      bonus: Number(bonus),
      deduction: Number(deduction),
      paid_amount: paidAmount,
      paid_date: payments.map((payment) => payment.date).filter(Boolean).sort().pop() || '',
      payments,
      notes,
      sync_base: syncBase
    }));
  };

  const name = lang === 'ar' ? employee.name_ar : employee.name_en || '—';

  return (
    <ModalFrame title={`${t.editSalary} — ${name}`} onClose={onClose} closeLabel={t.close}>
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div>
            <label className={labelCls}>{t.baseSalary}</label>
            <input type="number" min="0" value={baseSalary} onChange={(e) => setBaseSalary(e.target.value)} className={inputCls} />
          </div>
          <div>
            <label className={labelCls}>{t.bonus}</label>
            <input type="number" min="0" value={bonus} onChange={(e) => setBonus(e.target.value)} className={inputCls} />
          </div>
          <div>
            <label className={labelCls}>{t.deduction}</label>
            <input type="number" min="0" value={deduction} onChange={(e) => setDeduction(e.target.value)} className={inputCls} />
          </div>
        </div>

        <div className="flex items-center justify-between rounded-2xl bg-black/10 px-4 py-3 dark:bg-white/5">
          <span className="text-xs font-bold">{t.netSalary}</span>
          <span className="num-tabular text-lg font-black text-[#EF0606]">
            {formatMoney(net)} {t.egp}
          </span>
        </div>

        <section className="space-y-3 rounded-2xl border border-[#D3CCC7]/20 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h4 className="text-sm font-extrabold">{t.salaryInstallments}</h4>
            <p className="text-xs font-bold">
              {t.paidSalary}: <span className="num-tabular">{formatMoney(paidAmount)} {t.egp}</span>
            </p>
          </div>
          <div className="grid gap-2 sm:grid-cols-[1fr_1fr_auto]">
            <input
              type="number"
              min="0.01"
              step="0.01"
              value={installmentAmount}
              onChange={(event) => setInstallmentAmount(event.target.value)}
              placeholder={t.installmentAmount}
              aria-label={t.installmentAmount}
              className={inputCls}
            />
            <input
              type="date"
              value={installmentDate}
              onChange={(event) => setInstallmentDate(event.target.value)}
              aria-label={t.paymentDate}
              className={inputCls}
            />
            <button
              type="button"
              disabled={!installmentAmount || Number(installmentAmount) <= 0 || !installmentDate}
              onClick={addInstallment}
              className="rounded-xl bg-[#EF0606] px-4 py-2 text-xs font-bold text-white disabled:opacity-50"
            >
              {t.addInstallment}
            </button>
          </div>
          <input
            value={installmentNotes}
            onChange={(event) => setInstallmentNotes(event.target.value)}
            placeholder={t.notes}
            aria-label={t.notes}
            className={inputCls}
          />
          {payments.length ? (
            <ul className="max-h-40 space-y-2 overflow-y-auto">
              {payments.map((payment, index) => (
                <li
                  key={`${payment.date}-${index}`}
                  className="flex items-center justify-between gap-3 rounded-xl bg-black/[0.03] px-3 py-2 text-xs dark:bg-white/[0.03]"
                >
                  <span className="min-w-0">
                    <span dir="ltr" className="font-semibold">{payment.date || '—'}</span>
                    {payment.notes && <span className="ms-2 opacity-70">{payment.notes}</span>}
                  </span>
                  <span className="flex shrink-0 items-center gap-2">
                    <strong className="num-tabular">{formatMoney(payment.amount)} {t.egp}</strong>
                    <button
                      type="button"
                      onClick={() => setPayments((current) => current.filter((_, itemIndex) => itemIndex !== index))}
                      aria-label={t.removeInstallment}
                      title={t.removeInstallment}
                      className="rounded-lg p-1 text-[#EF0606] hover:bg-[#EF0606]/10"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-xs opacity-60">{t.noSalaryInstallments}</p>
          )}
        </section>

        <label className="flex items-center gap-2 text-xs opacity-80 cursor-pointer">
          <input type="checkbox" checked={syncBase} onChange={(e) => setSyncBase(e.target.checked)} />
          <span>{lang === 'ar' ? 'تحديث الراتب الأساسي الافتراضي للموظف للشهر القادم أيضاً' : 'Also update default monthly salary for future months'}</span>
        </label>

        <div>
          <label className={labelCls}>{t.notes}</label>
          <input value={notes} onChange={(e) => setNotes(e.target.value)} className={inputCls} />
        </div>

        <ActionError message={error} />
        <div className="flex justify-end gap-2 pt-2">
          <button type="button" onClick={onClose} className="rounded-xl border border-[#D3CCC7]/25 px-4 py-2 text-xs font-bold cursor-pointer">
            {t.cancel}
          </button>
          <button type="submit" disabled={pendingKey === 'submit'} className="inline-flex items-center gap-2 rounded-xl bg-[#EF0606] px-5 py-2 text-xs font-extrabold text-white disabled:opacity-60 cursor-pointer">
            {pendingKey === 'submit' && <LoadingSpinner />}
            {t.save}
          </button>
        </div>
      </form>
    </ModalFrame>
  );
}

export function TaskModal({
  initial,
  clients,
  employees,
  tasks = [],
  longTasks = [],
  month,
  t,
  lang,
  readOnly = false,
  onClose,
  onSave
}) {
  const { pendingKey, error, run } = useApiAction();
  const [packageOverflow, setPackageOverflow] = useState(null);
  const [form, setForm] = useState({
    id: initial?.id || null,
    title: initial?.title || '',
    client_id: initial?.client_id ? String(initial.client_id) : (clients[0] ? String(clients[0].id) : ''),
    employee_id: initial?.employee_id ? String(initial.employee_id) : (employees[0] ? String(employees[0].id) : ''),
    category: initial?.category || 'shooting',
    status: initial?.status || 'todo',
    priority: initial?.priority || 'medium',
    due_date: initial?.due_date || '',
    start_date: initial?.start_date || '',
    end_date: initial?.end_date || '',
    notes: initial?.notes || '',
    month: initial?.month || month,
    task_type:
      initial?.task_type ||
      (initial?.is_additional
        ? 'extra'
        : initial?.is_single
          ? 'single'
          : 'weekly'),
    is_additional:
      Boolean(Number(initial?.is_additional || 0)) ||
      initial?.task_type === 'extra'
  });
  const [taskYear, taskMonthNumber] = form.month.split('-').map(Number);
  const dueDateMax = `${form.month}-${String(
    new Date(taskYear, taskMonthNumber, 0).getDate()
  ).padStart(2, '0')}`;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (readOnly) return;
    if (!form.title.trim()) return;
    const payload = {
      ...form,
      is_additional: form.task_type === 'extra'
    };
    const packageField = PACKAGE_FIELD_BY_CATEGORY[form.category];
    const selectedClient = clients.find(
      (client) => String(client.id) === String(form.client_id)
    );
    if (
      form.task_type !== 'extra' &&
      packageField &&
      selectedClient
    ) {
      const packageCount = Number(selectedClient[packageField] || 0);
      const assignedUnits = getAssignedPackageUnits({
        clientId: selectedClient.id,
        category: form.category,
        tasks,
        longTasks,
        excludeTaskId: form.id
      });
      const extraCount = assignedUnits >= packageCount ? 1 : 0;
      if (extraCount > 0) {
        setPackageOverflow({
          extraCount,
          totalCount: 1,
          packageCount,
          category: form.category
        });
        return;
      }
    }
    await run('submit', () => onSave(payload));
  };

  const confirmPackageOverflow = async () => {
    setPackageOverflow(null);
    await run('submit', () =>
      onSave({
        ...form,
        task_type: 'extra',
        due_date: form.task_type === 'weekly' ? form.end_date : form.due_date,
        start_date: '',
        end_date: '',
        is_additional: true,
        notes: form.notes.trim()
      })
    );
  };

  return (
    <>
    <ModalFrame
      title={
        readOnly
          ? t.taskDetails
          : form.task_type === 'single'
            ? form.id
              ? t.editSingleTask
              : t.addSingleTask
            : form.task_type === 'extra'
            ? form.id
              ? t.editExtraTask
              : t.addExtraTask
            : form.id
              ? t.edit
              : t.addWeeklyTask
      }
      onClose={onClose}
      closeLabel={t.close}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {form.task_type === 'extra' && (
          <p className="rounded-xl border border-amber-500/25 bg-amber-500/10 p-3 text-xs font-semibold text-amber-600">
            {t.extraTaskDescription}
          </p>
        )}
        <div>
          <label className={labelCls}>{t.taskTitle}</label>
          <input
            required
            readOnly={readOnly}
            placeholder={lang === 'ar' ? 'مثال: تصوير ريلز المناهري أو مونتاج فيديو #2' : 'e.g. Shoot Al-Manahry Reels'}
            value={form.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
            className={inputCls}
          />
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label className={labelCls}>{t.client}</label>
            <select
              required={!readOnly && form.task_type !== 'weekly'}
              disabled={readOnly || (form.is_additional && Boolean(form.id))}
              value={form.client_id}
              onChange={(e) => setForm({ ...form, client_id: e.target.value })}
              className={inputCls}
            >
              <option value="" className="bg-black text-white">—</option>
              {clients.map((c) => (
                <option key={c.id} value={String(c.id)} className="bg-black text-white">
                  {lang === 'ar' ? c.name_ar : c.name_en || '—'}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className={labelCls}>{t.employee}</label>
            <select required disabled={readOnly} value={form.employee_id} onChange={(e) => setForm({ ...form, employee_id: e.target.value })} className={inputCls}>
              <option value="" className="bg-black text-white">—</option>
              {employees.map((emp) => (
                <option key={emp.id} value={String(emp.id)} className="bg-black text-white">
                  {lang === 'ar' ? emp.name_ar : emp.name_en || '—'} ({emp.role})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className={labelCls}>{t.category}</label>
            <select
              disabled={readOnly || (form.task_type === 'extra' && Boolean(form.id))}
              value={form.category}
              onChange={(e) => setForm({ ...form, category: e.target.value })}
              className={inputCls}
            >
              {['shooting', 'videos', 'content', 'designs', 'stories', 'posts', 'website', 'other'].map((cat) => (
                <option key={cat} value={cat} className="bg-black text-white">{t[cat]}</option>
              ))}
            </select>
          </div>

          <div>
            <label className={labelCls}>{t.status}</label>
            <select disabled={readOnly} value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })} className={inputCls}>
              {['todo', 'in_progress', 'review', 'delivered'].map((st) => (
                <option key={st} value={st} className="bg-black text-white">{t[st]}</option>
              ))}
            </select>
          </div>

          <div>
            <label className={labelCls}>{t.priority}</label>
            <select disabled={readOnly} value={form.priority} onChange={(e) => setForm({ ...form, priority: e.target.value })} className={inputCls}>
              {['low', 'medium', 'high'].map((pr) => (
                <option key={pr} value={pr} className="bg-black text-white">{t[pr]}</option>
              ))}
            </select>
          </div>

          {form.task_type === 'weekly' ? (
            <>
              <div>
                <label className={labelCls}>{t.startDate}</label>
                <input
                  required
                  disabled={readOnly}
                  type="date"
                  min={`${form.month}-01`}
                  max={form.end_date || dueDateMax}
                  value={form.start_date}
                  onChange={(event) =>
                    setForm({ ...form, start_date: event.target.value })
                  }
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls}>{t.endDate}</label>
                <input
                  required
                  disabled={readOnly}
                  type="date"
                  min={form.start_date || `${form.month}-01`}
                  max={dueDateMax}
                  value={form.end_date}
                  onChange={(event) =>
                    setForm({ ...form, end_date: event.target.value })
                  }
                  className={inputCls}
                />
              </div>
            </>
          ) : (
            <div>
              <label className={labelCls}>{t.dueDate}</label>
              <input
                required
                disabled={readOnly}
                type="date"
                min={`${form.month}-01`}
                max={dueDateMax}
                value={form.due_date}
                onChange={(event) =>
                  setForm({ ...form, due_date: event.target.value })
                }
                className={inputCls}
              />
            </div>
          )}
          <div>
            <label className={labelCls}>{t.monthLabel}</label>
            <input readOnly value={formatMonthLabel(form.month, lang)} className={`${inputCls} opacity-70`} />
          </div>
        </div>

        <div>
          <label className={labelCls}>{t.notes}</label>
          <textarea readOnly={readOnly} rows={2} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} className={inputCls} />
        </div>

        <ActionError message={error} />
        <div className="flex justify-end gap-2 pt-2">
          <button type="button" onClick={onClose} className="rounded-xl border border-[#D3CCC7]/25 px-4 py-2 text-xs font-bold cursor-pointer">
            {readOnly ? t.close : t.cancel}
          </button>
          {!readOnly && (
            <button type="submit" disabled={pendingKey === 'submit'} className="inline-flex items-center gap-2 rounded-xl bg-[#EF0606] px-5 py-2 text-xs font-extrabold text-white disabled:opacity-60 cursor-pointer">
              {pendingKey === 'submit' && <LoadingSpinner />}
              {t.save}
            </button>
          )}
        </div>
      </form>
    </ModalFrame>
    {packageOverflow && (
      <PackageOverflowModal
        t={t}
        message={formatPackageOverflowMessage(t.packageOverflowWarning, {
          ...packageOverflow,
          categoryLabel: t[packageOverflow.category] || packageOverflow.category
        })}
        onClose={() => setPackageOverflow(null)}
        onConfirm={confirmPackageOverflow}
        pending={pendingKey === 'submit'}
      />
    )}
    </>
  );
}

export function LongTaskModal({
  initial,
  clients,
  employees,
  tasks = [],
  longTasks = [],
  month,
  t,
  lang,
  readOnly = false,
  onClose,
  onSave
}) {
  const { pendingKey, error, run } = useApiAction();
  const [packageOverflow, setPackageOverflow] = useState(null);
  const [form, setForm] = useState({
    id: initial?.id || null,
    title: initial?.title || '',
    client_id: initial?.client_id ? String(initial.client_id) : (clients[0] ? String(clients[0].id) : ''),
    employee_id: initial?.employee_id ? String(initial.employee_id) : (employees[0] ? String(employees[0].id) : ''),
    category: initial?.category || 'videos',
    month: initial?.month || month,
    target_count: initial?.target_count ?? 1,
    extra_count: initial?.extra_count ?? 0,
    completed_count: initial?.completed_count ?? 0,
    notes: initial?.notes || ''
  });

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (readOnly) return;
    if (!form.title.trim() || !form.client_id || !form.employee_id) return;
    const targetCount = form.category === 'website'
      ? 100
      : Number(form.target_count);
    const payload = {
      ...form,
      title: form.title.trim(),
      client_id: Number(form.client_id),
      employee_id: Number(form.employee_id),
      target_count: targetCount,
      extra_count: 0,
      completed_count: Number(form.completed_count),
      notes: form.notes.trim()
    };
    const packageField = PACKAGE_FIELD_BY_CATEGORY[form.category];
    const selectedClient = clients.find(
      (client) => String(client.id) === String(form.client_id)
    );
    if (packageField && selectedClient) {
      const packageCount = Number(selectedClient[packageField] || 0);
      const assignedUnits = getAssignedPackageUnits({
        clientId: selectedClient.id,
        category: form.category,
        tasks,
        longTasks,
        excludeLongTaskId: form.id
      });
      const extraCount = Math.min(
        targetCount,
        Math.max(0, assignedUnits + targetCount - packageCount)
      );
      if (extraCount > 0) {
        setPackageOverflow({
          extraCount,
          totalCount: targetCount,
          packageCount,
          category: form.category,
          payload
        });
        return;
      }
    }
    await run('submit', () =>
      onSave(payload)
    );
  };

  const confirmPackageOverflow = async () => {
    setPackageOverflow(null);
    await run('submit', () =>
      onSave({
        ...packageOverflow.payload,
        extra_count: packageOverflow.extraCount
      })
    );
  };

  return (
    <>
    <ModalFrame
      title={readOnly ? t.taskDetails : form.id ? t.editLongTask : t.addLongTask}
      onClose={onClose}
      closeLabel={t.close}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className={labelCls}>{t.taskTitle}</label>
          <input
            required
            readOnly={readOnly}
            maxLength={160}
            value={form.title}
            onChange={(event) => setForm({ ...form, title: event.target.value })}
            className={inputCls}
          />
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label className={labelCls}>{t.client}</label>
            <select
              required
              disabled={readOnly}
              value={form.client_id}
              onChange={(event) => setForm({ ...form, client_id: event.target.value })}
              className={inputCls}
            >
              <option value="" className="bg-black text-white">—</option>
              {clients.map((client) => (
                <option key={client.id} value={String(client.id)} className="bg-black text-white">
                  {lang === 'ar' ? client.name_ar : client.name_en || '—'}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className={labelCls}>{t.employee}</label>
            <select
              required
              disabled={readOnly}
              value={form.employee_id}
              onChange={(event) => setForm({ ...form, employee_id: event.target.value })}
              className={inputCls}
            >
              <option value="" className="bg-black text-white">—</option>
              {employees.map((employee) => (
                <option key={employee.id} value={String(employee.id)} className="bg-black text-white">
                  {lang === 'ar' ? employee.name_ar : employee.name_en || '—'}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className={labelCls}>{t.category}</label>
            <select
              disabled={readOnly}
              value={form.category}
              onChange={(event) => {
                const category = event.target.value;
                const enteringWebsite =
                  category === 'website' && form.category !== 'website';
                const completed_count = enteringWebsite
                  ? Math.round(
                      (Number(form.completed_count) /
                        Math.max(1, Number(form.target_count))) *
                        100
                    )
                  : form.completed_count;
                setForm({
                  ...form,
                  category,
                  target_count: category === 'website' ? 100 : form.target_count,
                  completed_count
                });
              }}
              className={inputCls}
            >
              {['shooting', 'videos', 'content', 'designs', 'stories', 'posts', 'website', 'other'].map((category) => (
                <option key={category} value={category} className="bg-black text-white">{t[category]}</option>
              ))}
            </select>
          </div>
          <div>
            <label className={labelCls}>{t.monthLabel}</label>
            <input readOnly value={formatMonthLabel(form.month, lang)} className={`${inputCls} opacity-70`} />
          </div>
          {form.category !== 'website' && (
          <div>
            <label className={labelCls}>{t.goalTarget}</label>
            <input
              required
              readOnly={readOnly}
              type="number"
              min="1"
              step="1"
              value={form.target_count}
              onChange={(event) => setForm({ ...form, target_count: event.target.value })}
              className={inputCls}
            />
          </div>
          )}
          <div>
            <label className={labelCls}>
              {form.category === 'website' ? t.websiteProgressPercent : t.goalCompleted}
            </label>
            <input
              required
              readOnly={readOnly}
              type="number"
              min="0"
              max={form.category === 'website' ? 100 : form.target_count}
              step="1"
              value={form.completed_count}
              onChange={(event) => setForm({ ...form, completed_count: event.target.value })}
              className={inputCls}
            />
          </div>
        </div>

        {Number(form.extra_count || 0) > 0 && (
          <p className="rounded-xl bg-amber-500/10 p-3 text-xs font-semibold text-amber-600">
            {t.packageExtraUnits}: {form.extra_count}
          </p>
        )}

        <div>
          <label className={labelCls}>{t.notes}</label>
          <textarea
            rows={2}
            readOnly={readOnly}
            maxLength={2000}
            value={form.notes}
            onChange={(event) => setForm({ ...form, notes: event.target.value })}
            className={inputCls}
          />
        </div>

        <ActionError message={error} />
        <div className="flex justify-end gap-2 pt-2">
          <button type="button" onClick={onClose} className="rounded-xl border border-[#D3CCC7]/25 px-4 py-2 text-xs font-bold cursor-pointer">
            {readOnly ? t.close : t.cancel}
          </button>
          {!readOnly && (
            <button type="submit" disabled={pendingKey === 'submit'} className="inline-flex items-center gap-2 rounded-xl bg-[#EF0606] px-5 py-2 text-xs font-extrabold text-white disabled:opacity-60 cursor-pointer">
              {pendingKey === 'submit' && <LoadingSpinner />}
              {t.save}
            </button>
          )}
        </div>
      </form>
    </ModalFrame>
    {packageOverflow && (
      <PackageOverflowModal
        t={t}
        message={formatPackageOverflowMessage(t.packageOverflowWarning, {
          ...packageOverflow,
          categoryLabel: t[packageOverflow.category] || packageOverflow.category
        })}
        onClose={() => setPackageOverflow(null)}
        onConfirm={confirmPackageOverflow}
        pending={pendingKey === 'submit'}
      />
    )}
    </>
  );
}
