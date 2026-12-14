import React, { useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import {
  Plus,
  Edit3,
  Trash2,
  Wallet,
  CheckCircle2,
  FileDown
} from 'lucide-react';
import { formatMoney } from '../../i18n';
import { LoadingSpinner } from '../../components/LoadingSpinner';
import { ConfirmDialog } from '../../components/Modals';
import { useApiAction } from '../../hooks/useApiAction';
import { getLocalizedField } from '../../utils/localizedFields';

export default function TeamPage() {
  const { team } = useOutletContext();
  const {
    snapshot,
    t,
    lang,
    searchQuery,
    onOpenEmployeeModal,
    onOpenSalaryModal,
    onExportSalaryStatement,
    salaryPdfPendingId,
    onDeleteEmployee,
    onOpenTaskModal,
    onOpenLongTaskModal,
    isAdmin,
    viewerEmployeeId
  } = team;
  const [employeeToDelete, setEmployeeToDelete] = useState(null);
  const { pendingKey, error, run } = useApiAction();
  const { employees = [], tasks = [], longTasks = [] } = snapshot;
  const confirmEmployeeDelete = () => {
    if (!employeeToDelete) return;
    const employee = employeeToDelete;
    run(`delete-employee-${employee.id}`, async () => {
      await onDeleteEmployee(employee.id);
      setEmployeeToDelete(null);
    });
  };

  const q = searchQuery.trim().toLowerCase();
  const filtered = employees.filter(
    (e) =>
      !q ||
      (e.name_ar || '').toLowerCase().includes(q) ||
      (e.name_en || '').toLowerCase().includes(q) ||
      (e.role || '').toLowerCase().includes(q)
  );

  const totalNet = employees.reduce((s, e) => s + Number(e.net_salary || 0), 0);
  const totalPaid = employees.reduce((s, e) => s + Number(e.paid_amount || 0), 0);
  const totalRemaining = employees.reduce((s, e) => s + Number(e.remaining_salary || 0), 0);

  return (
    <div className="space-y-6 pb-28">
      {/* Payroll Summary Banner */}
      <div className="hero-fintech-card flex flex-wrap items-center justify-between gap-4 p-5 sm:p-6">
        {isAdmin ? (
          <div className="flex flex-wrap items-center gap-6 sm:gap-10">
            <div>
              <div className="text-xs text-[#D3CCC7]/75">{isAdmin ? t.teamPayroll : t.mySalary}</div>
              <div className="num-tabular mt-1 text-2xl font-black text-[#EFEEE8]">
                {formatMoney(totalNet)} <span className="text-xs opacity-70">{t.currencyCode}</span>
              </div>
            </div>
            <div>
              <div className="text-xs text-[#D3CCC7]/75">{t.paidSalary}</div>
              <div className="num-tabular mt-1 text-2xl font-black text-emerald-400">
                {formatMoney(totalPaid)} <span className="text-xs opacity-70">{t.currencyCode}</span>
              </div>
            </div>
            <div>
              <div className="text-xs text-[#D3CCC7]/75">{t.remainingSalary}</div>
              <div className="num-tabular mt-1 text-2xl font-black text-[#ff6b6b]">
                {formatMoney(totalRemaining)} <span className="text-xs opacity-70">{t.currencyCode}</span>
              </div>
            </div>
          </div>
        ) : <p className="text-sm font-semibold">{t.salaryAdminOnly}</p>}

        {isAdmin && <button
          onClick={() => onOpenEmployeeModal(null)}
          className="inline-flex items-center gap-2 rounded-full bg-[#EF0606] px-5 py-2.5 text-xs font-extrabold text-white shadow-[0_10px_25px_-6px_rgba(239,6,6,0.6)] transition hover:scale-[1.02] cursor-pointer"
        >
          <Plus className="h-4 w-4" />
          <span>{t.addEmployee}</span>
        </button>}
      </div>

      {error && <p className="text-end text-xs text-[#EF0606]">{error}</p>}

      {/* Team Members Grid */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {filtered.map((emp) => {
          const name = lang === 'ar' ? emp.name_ar : (emp.name_en || '—');
          const empTasks = tasks.filter((tk) => Number(tk.employee_id) === Number(emp.id));
          const empLongTasks = longTasks.filter(
            (task) => Number(task.employee_id) === Number(emp.id)
          );
          const doneCount =
            empTasks.filter((tk) => tk.status === 'delivered').length +
            empLongTasks.reduce(
              (total, task) => total + Number(task.completed_count || 0),
              0
            );
          const totalTaskCount =
            empTasks.length +
            empLongTasks.reduce(
              (total, task) => total + Number(task.target_count || 0),
              0
            );
          const deleteKey = `delete-employee-${emp.id}`;
          const salaryPdfKey = `employee-salary-pdf-${emp.id}`;
          const canSeeSalary = isAdmin;

          const salBadge = canSeeSalary
            ? emp.net_salary > 0 && emp.remaining_salary <= 0
              ? { label: t.salaryStatusPaid, cls: 'bg-emerald-500/15 text-emerald-500 border-emerald-500/30' }
              : emp.paid_amount > 0
                ? { label: t.salaryStatusPartial, cls: 'bg-amber-500/15 text-amber-500 border-amber-500/30' }
                : { label: t.salaryStatusUnpaid, cls: 'bg-[#D3CCC7]/15 text-current border-[#D3CCC7]/25 opacity-75' }
            : null;

          return (
            <div key={emp.id} className="bento-card flex flex-col justify-between p-5 sm:p-6">
              <div>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex items-center gap-3.5">
                    <div
                      className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-2xl text-base font-black text-white shadow-lg"
                      style={{ backgroundColor: emp.avatar_color || '#EF0606' }}
                    >
                      {emp.photo_url ? (
                        <img src={emp.photo_url} alt={name} className="h-full w-full object-cover" />
                      ) : (
                        name.slice(0, 2)
                      )}
                    </div>
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-base font-extrabold">{name}</h3>
                        {salBadge && (
                          <span className={`rounded-full border px-2.5 py-0.5 text-[10px] font-bold ${salBadge.cls}`}>
                            {salBadge.label}
                          </span>
                        )}
                      </div>
                      <div className="mt-0.5 text-xs font-semibold text-[#EF0606]">{emp.role}</div>
                      {emp.phone && (
                        <div
                          dir={lang === 'ar' ? 'rtl' : 'ltr'}
                          className="mt-0.5 text-end text-[11px] opacity-60"
                        >
                          <bdi dir="ltr" lang="en">{emp.phone}</bdi>
                        </div>
                      )}
                    </div>
                  </div>

                  {isAdmin && <div className="flex items-center gap-1.5">
                    <button
                      onClick={() => onOpenEmployeeModal(emp)}
                      title={t.edit}
                      className="rounded-xl border border-[#D3CCC7]/20 p-1.5 hover:bg-black/5 dark:hover:bg-white/5 cursor-pointer"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={pendingKey !== null}
                      onClick={() => setEmployeeToDelete(emp)}
                      title={t.delete}
                      className="rounded-xl border border-[#D3CCC7]/20 p-1.5 text-[#EF0606] hover:bg-[#EF0606]/10 disabled:opacity-50 cursor-pointer"
                    >
                      {pendingKey === deleteKey ? (
                        <LoadingSpinner />
                      ) : (
                        <Trash2 className="h-3.5 w-3.5" />
                      )}
                    </button>
                  </div>}
                </div>

                {/* Responsibilities */}
                <div className="mt-4 rounded-2xl border border-[#D3CCC7]/15 bg-black/[0.03] p-3.5 dark:bg-white/[0.03]">
                  <div className="text-[11px] font-bold opacity-65">{t.responsibilities}</div>
                  <p className="mt-1 text-xs leading-relaxed opacity-90">
                    {getLocalizedField({
                      arabic: emp.responsibilities_ar,
                      english: emp.responsibilities_en,
                      legacy: emp.responsibilities
                    }, lang) || '—'}
                  </p>
                </div>

                {/* Salary Breakdown */}
                {canSeeSalary && <div className="mt-3 grid grid-cols-3 gap-2.5 rounded-2xl border border-[#D3CCC7]/15 bg-black/[0.03] p-3.5 dark:bg-white/[0.03]">
                  <div>
                    <div className="text-[11px] opacity-65">{t.netSalary}</div>
                    <div className="num-tabular mt-0.5 text-sm font-extrabold">
                      {formatMoney(emp.net_salary)} <span className="text-[10px] opacity-60">{t.egp}</span>
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] opacity-65">{t.paidSalary}</div>
                    <div className="num-tabular mt-0.5 text-sm font-extrabold text-emerald-500">
                      {formatMoney(emp.paid_amount)} <span className="text-[10px] opacity-60">{t.egp}</span>
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] opacity-65">{t.remainingSalary}</div>
                    <div className="num-tabular mt-0.5 text-sm font-extrabold text-[#EF0606]">
                      {formatMoney(emp.remaining_salary)} <span className="text-[10px] opacity-60">{t.egp}</span>
                    </div>
                  </div>
                </div>}

                {/* Assigned Tasks Preview */}
                <div className="mt-4">
                  <div className="mb-2 flex items-center justify-between text-xs font-bold">
                    <span>
                      {t.assignedTasks} ({doneCount}/{totalTaskCount})
                    </span>
                    {isAdmin && <button
                      onClick={() => onOpenTaskModal({ employee_id: emp.id })}
                      className="text-[11px] font-bold text-[#EF0606] hover:underline cursor-pointer"
                    >
                      + {t.addTask}
                    </button>}
                  </div>
                  {empTasks.length + empLongTasks.length > 0 ? (
                    <div className="max-h-[9.125rem] space-y-1.5 overflow-y-auto overscroll-y-auto pr-1">
                      {empTasks.map((tk) => (
                        <button
                          type="button"
                          key={tk.id}
                          onClick={() => onOpenTaskModal(tk)}
                          className={`team-task-preview flex h-8 shrink-0 w-full items-center justify-between gap-2 rounded-xl border px-3 text-start text-xs transition hover:bg-black/[0.04] dark:hover:bg-white/[0.04] ${
                            tk.status === 'delivered' ? 'team-task-preview-completed' : ''
                          } ${
                            tk.status === 'delivered'
                              ? 'border-[#86D3AD] bg-[#EAF8F1] dark:border-emerald-500/25 dark:bg-emerald-500/[0.08]'
                              : tk.status === 'in_progress'
                                ? 'border-[#F5D07A] bg-[#FFF8E8] dark:border-amber-500/25 dark:bg-amber-500/[0.08]'
                                : 'border-[#F5D07A] bg-[#FFF8E8] dark:border-[#EF0606]/30 dark:bg-[#EF0606]/[0.08]'
                          }`}
                        >
                          <span className="team-task-title min-w-0 truncate font-medium dark:text-[var(--text-primary)]">
                            {tk.title}{' '}
                            <span className="team-task-description opacity-75">
                              ({lang === 'ar' ? tk.client_name_ar : tk.client_name_en || '—'})
                            </span>
                          </span>
                          <span
                            className={`inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full px-2 py-0.5 text-[10px] font-bold ${
                              tk.status === 'delivered'
                                ? 'bg-[#D9F3E6] text-[#096B3C] dark:bg-emerald-500/15 dark:text-emerald-400'
                                : tk.status === 'in_progress'
                                  ? 'bg-[#FFF0C7] text-[#B45309] dark:bg-amber-500/15 dark:text-amber-400'
                                  : 'bg-[#FFF0C7] text-black dark:bg-[#EF0606] dark:text-white'
                            }`}
                          >
                            {tk.status === 'delivered' && <CheckCircle2 className="h-3 w-3" />}
                            {t[tk.status]}
                          </span>
                        </button>
                      ))}
                      {empLongTasks.map((task) => {
                        const completed = Number(task.completed_count || 0);
                        const target = Number(task.target_count || 0);
                        const status = completed >= target
                          ? t.goalCompletedStatus
                          : completed > 0
                            ? t.goalInProgress
                            : t.goalNotStarted;
                        const clientName = lang === 'ar'
                          ? task.client_name_ar || task.client_name_en || '—'
                          : task.client_name_en || '—';
                        return (
                          <button
                            type="button"
                            key={`long-${task.id}`}
                            onClick={() => onOpenLongTaskModal(task)}
                            className={`team-task-preview flex h-8 shrink-0 w-full items-center justify-between gap-2 rounded-xl border px-3 text-start text-xs transition hover:bg-black/[0.04] dark:hover:bg-white/[0.04] ${
                              completed >= target ? 'team-task-preview-completed' : ''
                            } ${
                              completed >= target
                                ? 'border-[#86D3AD] bg-[#EAF8F1] dark:border-emerald-500/25 dark:bg-emerald-500/[0.08]'
                                : completed > 0
                                  ? 'border-[#F5D07A] bg-[#FFF8E8] dark:border-amber-500/25 dark:bg-amber-500/[0.08]'
                                  : 'border-[#F5D07A] bg-[#FFF8E8] dark:border-[#EF0606]/30 dark:bg-[#EF0606]/[0.08]'
                            }`}
                          >
                            <span className="team-task-title min-w-0 truncate font-medium dark:text-[var(--text-primary)]">
                              {task.title}{' '}
                              <span className="team-task-description opacity-75">
                                ({clientName} · {completed}/{target})
                              </span>
                            </span>
                            <span className={`inline-flex shrink-0 items-center whitespace-nowrap rounded-full px-2 py-0.5 text-[10px] font-bold ${
                              completed >= target
                                ? 'bg-[#D9F3E6] text-[#096B3C] dark:bg-emerald-500/15 dark:text-emerald-400'
                                : completed > 0
                                  ? 'bg-[#FFF0C7] text-[#B45309] dark:bg-amber-500/15 dark:text-amber-400'
                                  : 'bg-[#FFF0C7] text-black dark:bg-[#EF0606] dark:text-white'
                            }`}>
                              {status}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="rounded-xl border border-dashed border-[#D3CCC7]/20 px-3 py-2 text-center text-[11px] opacity-55">
                      {lang === 'ar' ? 'لا توجد مهام مسجلة حالياً' : 'No tasks assigned yet'}
                    </div>
                  )}
                </div>
              </div>

              {/* Footer Actions */}
              <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-[#D3CCC7]/15 pt-3.5">
                {isAdmin && <button
                  onClick={() => onOpenSalaryModal(emp)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#EF0606] px-3.5 py-1.5 text-xs font-bold text-white transition hover:opacity-90 cursor-pointer"
                >
                  <Wallet className="h-3.5 w-3.5" />
                  <span>{t.editSalary}</span>
                </button>}
                {isAdmin && <button
                  type="button"
                  disabled={Boolean(salaryPdfPendingId)}
                  onClick={() => onExportSalaryStatement(emp)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#D3CCC7]/25 px-3 py-1.5 text-xs font-bold hover:bg-black/5 dark:hover:bg-white/5 disabled:opacity-60 cursor-pointer"
                >
                  {salaryPdfPendingId === salaryPdfKey ? (
                    <LoadingSpinner />
                  ) : (
                    <FileDown className="h-3.5 w-3.5 text-[#EF0606]" />
                  )}
                  <span>{t.salaryStatementPdf}</span>
                </button>}
              </div>
            </div>
          );
        })}
      </div>
      {employeeToDelete && (
        <ConfirmDialog
          title={t.confirmDeleteTitle}
          message={t.confirmDeleteEmp}
          t={t}
          lang={lang}
          error={error}
          pending={pendingKey === `delete-employee-${employeeToDelete.id}`}
          onCancel={() => setEmployeeToDelete(null)}
          onConfirm={confirmEmployeeDelete}
        />
      )}
    </div>
  );
}
