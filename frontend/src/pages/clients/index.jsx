import React, { useEffect, useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import {
  Plus,
  Minus,
  Upload,
  Trash2,
  Edit3,
  FileDown,
  CreditCard,
  History,
  Video,
  Camera,
  Lightbulb,
  Palette,
  Smartphone,
  FileText
} from 'lucide-react';
import { formatMoney } from '../../i18n';
import { ProgressRing } from '../../components/ProgressRing';
import { LoadingSpinner } from '../../components/LoadingSpinner';
import { ConfirmDialog } from '../../components/Modals';
import { useApiAction } from '../../hooks/useApiAction';
import { getLocalizedField } from '../../utils/localizedFields';

const DELIVERABLES = [
  { key: 'videos', pkg: 'pkg_videos', done: 'done_videos', icon: Video },
  { key: 'shooting', pkg: 'pkg_shooting', done: 'done_shooting', icon: Camera },
  { key: 'content', pkg: 'pkg_content', done: 'done_content', icon: Lightbulb },
  { key: 'designs', pkg: 'pkg_designs', done: 'done_designs', icon: Palette },
  { key: 'stories', pkg: 'pkg_stories', done: 'done_stories', icon: Smartphone },
  { key: 'posts', pkg: 'pkg_posts', done: 'done_posts', icon: FileText }
];

export default function ClientsPage() {
  const { clients: pageProps } = useOutletContext();
  const {
    snapshot,
    t,
    lang,
    searchQuery,
    onOpenClientModal,
    onOpenTaskModal,
    onDeleteClient,
    onUploadLogo,
    onRemoveLogo,
    onUpdateProgress,
    onProgressSaved,
    onOpenPaymentModal,
    onOpenHistoryModal,
    onExportClientPdf,
    pendingPdfAction,
    isAdmin
  } = pageProps;
  const [filter, setFilter] = useState('all');
  const [progressDrafts, setProgressDrafts] = useState({});
  const [savingClientId, setSavingClientId] = useState(null);
  const [progressSaveError, setProgressSaveError] = useState('');
  const [clientToDelete, setClientToDelete] = useState(null);
  const {
    pendingKey: pendingClientAction,
    error: clientActionError,
    run: runClientAction
  } = useApiAction();
  const { clients = [], tasks = [], longTasks = [], month } = snapshot;
  const confirmClientDelete = () => {
    if (!clientToDelete) return;
    const client = clientToDelete;
    runClientAction(`delete-client-${client.id}`, async () => {
      await onDeleteClient(client.id);
      setClientToDelete(null);
    });
  };

  useEffect(() => {
    setProgressDrafts({});
  }, [month]);

  const changeProgressDraft = (clientId, field, value) => {
    const client = clients.find((item) => String(item.id) === String(clientId));
    const deliverable = DELIVERABLES.find((item) => item.done === field);
    const target = deliverable
      ? Math.max(0, Number(client?.[deliverable.pkg] || 0))
      : Number.POSITIVE_INFINITY;
    const boundedValue = Math.min(
      target,
      Math.max(0, Number(value) || 0)
    );
    setProgressSaveError('');
    setProgressDrafts((drafts) => ({
      ...drafts,
      [clientId]: { ...drafts[clientId], [field]: boundedValue }
    }));
  };

  const saveProgress = async (clientId, changes) => {
    setSavingClientId(clientId);
    setProgressSaveError('');
    try {
      await Promise.all(
        changes.map(([field, value]) =>
          onUpdateProgress(clientId, month, field, Number(value))
        )
      );
      await onProgressSaved(month);
      setProgressDrafts((drafts) => {
        const nextDrafts = { ...drafts };
        delete nextDrafts[clientId];
        return nextDrafts;
      });
    } catch (error) {
      setProgressSaveError(error instanceof Error ? error.message : String(error));
    } finally {
      setSavingClientId(null);
    }
  };

  const filtered = clients.filter((c) => {
    const q = searchQuery.trim().toLowerCase();
    const matchesSearch =
      !q ||
      (c.name_ar || '').toLowerCase().includes(q) ||
      (c.name_en || '').toLowerCase().includes(q) ||
      (c.category || '').toLowerCase().includes(q) ||
      (c.category_ar || '').toLowerCase().includes(q) ||
      (c.category_en || '').toLowerCase().includes(q);
    if (!matchesSearch) return false;
    if (filter === 'active') return c.status === 'active';
    if (filter === 'paused') return c.status === 'paused';
    if (filter === 'balance' && isAdmin) return Number(c.remaining_amount) > 0;
    return true;
  });
  if (filter === 'all') {
    filtered.sort((a, b) => Number(a.status === 'paused') - Number(b.status === 'paused'));
  }

  return (
    <div className="space-y-6 pb-28">
      {/* Header Controls */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-2">
          {[
            { id: 'all', label: t.all },
            { id: 'active', label: t.active },
            ...(isAdmin ? [{ id: 'balance', label: t.hasBalance }] : []),
            { id: 'paused', label: t.paused }
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setFilter(tab.id)}
              className={`rounded-full px-4 py-1.5 text-xs font-bold transition cursor-pointer ${
                filter === tab.id
                  ? 'bg-[#EF0606] text-white shadow-[0_6px_20px_-4px_rgba(239,6,6,0.55)]'
                  : 'border border-[#D3CCC7]/25 bg-black/5 hover:bg-black/10 dark:bg-white/5 dark:hover:bg-white/10'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {isAdmin && <button
          onClick={() => onOpenClientModal(null)}
          className="inline-flex items-center gap-2 rounded-full bg-[#EF0606] px-5 py-2.5 text-xs font-extrabold text-white shadow-[0_10px_25px_-6px_rgba(239,6,6,0.6)] transition hover:scale-[1.02] cursor-pointer"
        >
          <Plus className="h-4 w-4" />
          <span>{t.addClient}</span>
        </button>}
      </div>

      {(progressSaveError || clientActionError) && (
        <p className="text-end text-xs text-[#EF0606]">
          {progressSaveError || clientActionError}
        </p>
      )}

      {/* Clients Bento Grid */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
        {filtered.map((c) => {
          const name = lang === 'ar' ? c.name_ar : (c.name_en || '—');
          const draft = progressDrafts[c.id] || {};
          const progressValue = (field) =>
            Number(draft[field] ?? c[field] ?? 0);
          const progressChanges = Object.entries(draft).filter(
            ([field, value]) => Number(value) !== Number(c[field] || 0)
          );
          const totalTarget = DELIVERABLES.reduce(
            (total, deliverable) =>
              total + Math.max(0, Number(c[deliverable.pkg] || 0)),
            0
          );
          const totalDone = DELIVERABLES.reduce(
            (total, deliverable) => {
              const target = Math.max(0, Number(c[deliverable.pkg] || 0));
              const done = Math.min(
                target,
                Math.max(0, progressValue(deliverable.done))
              );
              return total + done;
            },
            0
          );
          const overallPct = totalTarget > 0 ? Math.min(100, Math.round((totalDone / totalTarget) * 100)) : 0;
          const category = getLocalizedField({
            arabic: c.category_ar,
            english: c.category_en,
            legacy: c.category
          }, lang);
          const saving = savingClientId === c.id;
          const savingAny = savingClientId !== null;
          const logoUploadKey = `logo-upload-${c.id}`;
          const logoRemoveKey = `logo-remove-${c.id}`;
          const deleteClientKey = `delete-client-${c.id}`;
          const extraTasks = tasks.filter(
            (task) =>
              Number(task.client_id) === Number(c.id) &&
              Number(task.is_additional) === 1
          );

          const payBadge = isAdmin
            ? c.remaining_amount <= 0
              ? { label: t.fullyPaid, cls: 'client-payment-paid bg-emerald-500/15 text-emerald-500 border-emerald-500/30' }
              : c.paid_amount > 0
              ? { label: t.partialPaid, cls: 'bg-amber-500/15 text-amber-500 border-amber-500/30' }
              : { label: t.unpaid, cls: 'payment-unpaid' }
            : null;
          const clientStatusBadge = c.status === 'paused'
            ? { label: t.paused, cls: 'bg-amber-500/10 text-amber-500' }
            : { label: t.active, cls: 'client-status-active bg-emerald-500/10 text-emerald-500' };

          return (
            <div key={c.id} className="bento-card flex flex-col justify-between p-5 sm:p-6">
              {/* Top: Logo + Name + Payment Status */}
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="flex items-center gap-3.5">
                  <div className="group relative h-16 w-16 shrink-0 overflow-hidden rounded-2xl border border-[#D3CCC7]/25 bg-black text-lg font-black text-[#EFEEE8]">
                    {c.logo_url ? (
                      <img src={c.logo_url} alt={name} className="h-full w-full object-cover" />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center">{name.slice(0, 2)}</div>
                    )}
                    {isAdmin && <button
                      type="button"
                      disabled={pendingClientAction !== null}
                      onClick={() =>
                        runClientAction(logoUploadKey, () => onUploadLogo(c.id))
                      }
                      title={c.logo_url ? t.changeLogo : t.uploadLogo}
                      className="absolute inset-0 flex items-center justify-center bg-black/70 opacity-0 transition group-hover:opacity-100 disabled:opacity-100 cursor-pointer"
                    >
                      {pendingClientAction === logoUploadKey ? (
                        <LoadingSpinner className="text-white" />
                      ) : (
                        <Upload className="h-4 w-4 text-white" />
                      )}
                    </button>}
                  </div>

                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-base font-extrabold">{name}</h3>
                      {payBadge && (
                        <span className={`rounded-full border px-2.5 py-0.5 text-[10px] font-bold ${payBadge.cls}`}>
                          {payBadge.label}
                        </span>
                      )}
                      <span className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${clientStatusBadge.cls}`}>
                        {clientStatusBadge.label}
                      </span>
                    </div>
                    <div
                      dir={lang === 'ar' ? 'rtl' : 'ltr'}
                      className="mt-0.5 text-xs opacity-65"
                    >
                      {category}
                      {c.phone && <> • <bdi dir="ltr" lang="en">{c.phone}</bdi></>}
                    </div>
                    <div className="mt-1.5 flex items-center gap-2">
                      {isAdmin && <button
                        type="button"
                        disabled={pendingClientAction !== null}
                        onClick={() =>
                          runClientAction(logoUploadKey, () => onUploadLogo(c.id))
                        }
                        className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#EF0606] hover:underline disabled:opacity-60 cursor-pointer"
                      >
                        {pendingClientAction === logoUploadKey && <LoadingSpinner />}
                        {c.logo_url ? t.changeLogo : t.uploadLogo}
                      </button>}
                      {isAdmin && c.logo_url && (
                        <button
                          type="button"
                          disabled={pendingClientAction !== null}
                          onClick={() =>
                            runClientAction(logoRemoveKey, () => onRemoveLogo(c.id))
                          }
                          className="inline-flex items-center gap-1 text-[11px] opacity-55 hover:text-[#EF0606] disabled:opacity-50 cursor-pointer"
                        >
                          {pendingClientAction === logoRemoveKey ? (
                            <LoadingSpinner />
                          ) : (
                            '•'
                          )}{' '}
                          {t.removeLogo}
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                <ProgressRing percent={overallPct} size={56} stroke={5} />
              </div>

              {/* Financial Strip */}
              {isAdmin && <div className="mt-4 grid grid-cols-3 gap-2.5 rounded-2xl border border-[#D3CCC7]/15 bg-black/[0.04] p-3.5 dark:bg-white/[0.03]">
                <div>
                  <div className="text-[11px] opacity-65">{t.monthlyFee}</div>
                  <div className="num-tabular mt-0.5 text-sm font-extrabold">
                    {formatMoney(c.effective_fee)} <span className="text-[10px] opacity-65">{t.egp}</span>
                  </div>
                </div>
                <div>
                  <div className="text-[11px] opacity-65">{t.paid}</div>
                  <div className="client-paid-value num-tabular mt-0.5 text-sm font-extrabold text-emerald-500">
                    {formatMoney(c.paid_amount)} <span className="text-[10px] opacity-70">{t.egp}</span>
                  </div>
                </div>
                <div>
                  <div className="text-[11px] opacity-65">{t.remaining}</div>
                  <div className="num-tabular mt-0.5 text-sm font-extrabold text-[#EF0606]">
                    {formatMoney(c.remaining_amount)} <span className="text-[10px] opacity-70">{t.egp}</span>
                  </div>
                </div>
                </div>}

              {/* Deliverables Quotas Grid */}
              <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                {DELIVERABLES.map((d) => {
                  const Icon = d.icon;
                  const target = Math.max(0, Number(c[d.pkg] || 0));
                  const done = Math.min(
                    target,
                    Math.max(0, progressValue(d.done))
                  );
                  const assignedUnits =
                    tasks.filter(
                      (task) =>
                        Number(task.client_id) === Number(c.id) &&
                        Number(task.employee_id) > 0 &&
                        task.category === d.key &&
                        !Number(task.is_additional || 0)
                    ).length +
                    longTasks
                      .filter(
                        (task) =>
                          Number(task.client_id) === Number(c.id) &&
                          task.category === d.key
                      )
                      .reduce(
                        (total, task) => total + Number(task.target_count || 0),
                        0
                      );
                  const pct = target > 0 ? Math.min(100, Math.round((done / target) * 100)) : done > 0 ? 100 : 0;

                  return (
                    <div
                      key={d.key}
                      className={`rounded-2xl border p-2.5 transition ${
                        target === 0 && done === 0
                          ? 'border-[#D3CCC7]/10 opacity-45'
                          : 'border-[#D3CCC7]/20 bg-black/[0.02] dark:bg-white/[0.02]'
                      }`}
                    >
                      <div className="flex items-center justify-between text-[11px] font-bold">
                        <span className="inline-flex items-center gap-1.5">
                          <Icon className="h-3.5 w-3.5 text-[#EF0606]" />
                          {t[d.key]}
                        </span>
                        <span className="num-tabular opacity-75">
                          {done}/{target}
                        </span>
                      </div>

                      <div className="mt-2 h-1 w-full overflow-hidden rounded-full bg-black/10 dark:bg-white/10">
                        <div
                          className="h-full rounded-full bg-[#EF0606] transition-all"
                          style={{ width: `${pct}%` }}
                        />
                      </div>

                      {isAdmin &&
                        (target === 0 || done >= target || assignedUnits >= target) && (
                        <button
                          type="button"
                          disabled={pendingClientAction !== null}
                          onClick={() => onOpenTaskModal({
                            client_id: c.id,
                            category: d.key,
                            month,
                            is_additional: true
                          })}
                          aria-label={`${t.addExtraTask}: ${t[d.key]}`}
                          className="mt-2 w-full rounded-lg border border-amber-500/30 px-2 py-1 text-[10px] font-bold text-amber-600 hover:bg-amber-500/10 disabled:opacity-50"
                        >
                          {t.addExtraTask}
                        </button>
                      )}

                      {isAdmin && <div className="mt-2 flex items-center justify-between gap-1">
                        <button
                          type="button"
                          disabled={savingAny || done <= 0}
                          onClick={() => changeProgressDraft(c.id, d.done, Math.max(0, done - 1))}
                          className="flex h-6 w-7 items-center justify-center rounded-lg border border-[#D3CCC7]/20 hover:bg-black/10 disabled:cursor-not-allowed disabled:opacity-50 dark:hover:bg-white/10 cursor-pointer"
                        >
                          <Minus className="h-3 w-3" />
                        </button>
                        <span className="num-tabular text-[11px] font-extrabold">{pct}%</span>
                        <button
                          type="button"
                          disabled={savingAny || target <= 0 || done >= target}
                          onClick={() => changeProgressDraft(c.id, d.done, Math.min(target, done + 1))}
                          className="flex h-6 w-7 items-center justify-center rounded-lg bg-[#EF0606]/15 text-[#EF0606] hover:bg-[#EF0606] hover:text-white disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
                        >
                          <Plus className="h-3 w-3" />
                        </button>
                      </div>}
                    </div>
                  );
                })}
              </div>

              <section className="mt-4 rounded-2xl border border-amber-500/20 bg-amber-500/[0.04] p-3.5">
                <h4 className="text-xs font-extrabold">{t.extraTasks}</h4>
                {extraTasks.length ? (
                  <ul className="mt-2 max-h-[13rem] space-y-2 overflow-y-auto overscroll-y-auto">
                    {extraTasks.map((task) => (
                      <li
                        key={task.id}
                        className="flex h-24 flex-col overflow-hidden rounded-xl border border-[#D3CCC7]/15 bg-black/[0.02] p-3 dark:bg-white/[0.02]"
                      >
                        <div className="flex min-w-0 items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className="truncate text-xs font-bold">{task.title}</p>
                            <p className="mt-1 truncate text-[11px] opacity-65">
                              {t[task.category] || task.category}
                              {task.employee_name_ar && ` · ${
                                lang === 'ar'
                                  ? task.employee_name_ar
                                  : task.employee_name_en || task.employee_name_ar
                              }`}
                            </p>
                          </div>
                          <span className="rounded-full bg-amber-500/15 px-2 py-0.5 text-[10px] font-bold text-amber-600">
                            {t[task.status] || task.status}
                          </span>
                        </div>
                        {task.notes && (
                          <p className="mt-1 line-clamp-2 break-words text-xs leading-relaxed opacity-75">
                            {task.notes}
                          </p>
                        )}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="mt-2 text-xs opacity-55">{t.noExtraTasks}</p>
                )}
              </section>

              {isAdmin && progressChanges.length > 0 && (
                <div className="mt-2 flex justify-end">
                  {isAdmin && <button
                    type="button"
                    disabled={savingAny}
                    onClick={() => saveProgress(c.id, progressChanges)}
                    className="rounded-lg bg-[#EF0606] px-3 py-1 text-[10px] font-bold text-white hover:opacity-90 disabled:opacity-50 cursor-pointer"
                  >
                    <span className="inline-flex items-center gap-1.5">
                      {saving && <LoadingSpinner />}
                      {saving ? `${t.save}...` : t.save}
                    </span>
                  </button>}
                </div>
              )}

              {/* Action Footer */}
              <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[#D3CCC7]/15 pt-3.5">
                <div className="flex flex-wrap items-center gap-2">
                  {isAdmin && <button
                    onClick={() => onOpenPaymentModal(c)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#EF0606] px-3 py-1.5 text-xs font-bold text-white transition hover:opacity-90 cursor-pointer"
                  >
                    <CreditCard className="h-3.5 w-3.5" />
                    <span>{t.recordPayment}</span>
                  </button>}
                  {isAdmin && <button
                    onClick={() => onOpenHistoryModal(c)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-[#D3CCC7]/25 px-3 py-1.5 text-xs font-bold hover:bg-black/5 dark:hover:bg-white/5 cursor-pointer"
                  >
                    <History className="h-3.5 w-3.5" />
                    <span>{t.paymentHistory} ({(c.payments || []).length})</span>
                  </button>}
                  {isAdmin && <button
                    onClick={() => onExportClientPdf(c)}
                    disabled={pendingPdfAction !== null}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-[#D3CCC7]/25 px-3 py-1.5 text-xs font-bold hover:bg-black/5 dark:hover:bg-white/5 disabled:opacity-60 cursor-pointer"
                  >
                    {pendingPdfAction === `client-pdf-${c.id}` ? (
                      <LoadingSpinner className="text-[#EF0606]" />
                    ) : (
                      <FileDown className="h-3.5 w-3.5 text-[#EF0606]" />
                    )}
                    <span>{t.statementPdf}</span>
                  </button>}
                </div>

                {isAdmin && <div className="flex items-center gap-1.5">
                  <button
                    onClick={() => onOpenClientModal(c)}
                    title={t.edit}
                    className="rounded-xl border border-[#D3CCC7]/20 p-1.5 hover:bg-black/5 dark:hover:bg-white/5 cursor-pointer"
                  >
                    <Edit3 className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={pendingClientAction !== null}
                    onClick={() => setClientToDelete(c)}
                    title={t.delete}
                    className="rounded-xl border border-[#D3CCC7]/20 p-1.5 text-[#EF0606] hover:bg-[#EF0606]/10 disabled:opacity-50 cursor-pointer"
                  >
                    {pendingClientAction === deleteClientKey ? (
                      <LoadingSpinner />
                    ) : (
                      <Trash2 className="h-3.5 w-3.5" />
                    )}
                  </button>
                </div>}
              </div>
            </div>
          );
        })}
      </div>
      {clientToDelete && (
        <ConfirmDialog
          title={t.confirmDeleteTitle}
          message={t.confirmDeleteClient}
          t={t}
          lang={lang}
          error={clientActionError}
          pending={pendingClientAction === `delete-client-${clientToDelete.id}`}
          onCancel={() => setClientToDelete(null)}
          onConfirm={confirmClientDelete}
        />
      )}
    </div>
  );
}
