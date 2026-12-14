import React, { useEffect, useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import {
  Bell,
  BellOff,
  CheckCircle2,
  Clock3,
  FileDown,
  LogOut,
  Pencil,
  Phone,
  Save,
  Upload,
  UserRound,
  Wallet,
  X
} from 'lucide-react';
import { formatMoney, formatMonthLabel } from '../../i18n';
import { LoadingSpinner } from '../../components/LoadingSpinner';
import { useApiAction } from '../../hooks/useApiAction';
import { getLocalizedField } from '../../utils/localizedFields';

function SalaryCard({ label, value, t, emphasis = false }) {
  return (
    <div className={`rounded-2xl border border-[#D3CCC7]/15 p-4 ${emphasis ? 'bg-[#EF0606]/10' : 'bg-black/[0.03] dark:bg-white/[0.03]'}`}>
      <div className="text-xs opacity-65">{label}</div>
      <div className={`num-tabular mt-2 text-xl font-black ${emphasis ? 'text-[#EF0606]' : ''}`}>
        {formatMoney(Number(value || 0))} <span className="text-xs opacity-60">{t.egp}</span>
      </div>
    </div>
  );
}

function TaskList({ tasks, t, lang, emptyLabel }) {
  if (tasks.length === 0) {
    return <p className="rounded-xl border border-dashed border-[#D3CCC7]/20 px-4 py-6 text-center text-sm opacity-60">{emptyLabel}</p>;
  }

  return (
    <ul className="space-y-2">
      {tasks.map((task) => (
        <li key={task.id} className="flex items-center justify-between gap-3 rounded-xl border border-[#D3CCC7]/15 px-4 py-3">
          <div className="min-w-0">
            <p className="truncate text-sm font-bold">{task.title}</p>
            <p className="mt-1 text-xs opacity-60">
              {t[task.category] || task.category || '—'}
              {task.client_name_ar && ` · ${lang === 'ar' ? task.client_name_ar : task.client_name_en || '—'}`}
            </p>
          </div>
          <span className="shrink-0 rounded-full bg-black/5 px-3 py-1 text-xs font-bold dark:bg-white/5">
            {task.progress_label || t[task.status] || task.status}
          </span>
        </li>
      ))}
    </ul>
  );
}

function NotificationSettings({ push, t }) {
  if (!push) return null;

  const installRequired = push.isIos && !push.isStandalone;
  const permissionDenied = push.permission === 'denied';
  const errorMessage =
    push.errorCode === 'permission-denied'
      ? t.notificationsPermissionDenied
      : push.errorCode === 'install-required'
        ? t.notificationsIosInstall
        : push.errorCode
          ? t.notificationsError
          : '';

  return (
    <section className="bento-card p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className="text-lg font-black">{t.notificationsTitle}</h2>
          <p className="mt-1 text-xs opacity-60">{t.notificationsSubtitle}</p>
        </div>
        <span
          className={`rounded-full px-3 py-1 text-xs font-bold ${
            push.enabled
              ? 'bg-emerald-500/15 text-emerald-500'
              : 'bg-[#D3CCC7]/15 opacity-75'
          }`}
        >
          {push.enabled ? t.notificationsEnabled : t.notificationsDisabled}
        </span>
      </div>

      {installRequired ? (
        <p className="mt-4 rounded-xl border border-amber-500/25 bg-amber-500/10 p-3 text-sm font-semibold text-amber-500">
          {t.notificationsIosInstall}
        </p>
      ) : !push.supported ? (
        <p className="mt-4 text-sm font-semibold text-amber-500">
          {t.notificationsUnsupported}
        </p>
      ) : (
        <div className="mt-4 flex flex-wrap gap-2">
          <button
            type="button"
            disabled={push.busy || permissionDenied}
            onClick={push.enabled ? push.disable : push.enable}
            className="inline-flex items-center gap-2 rounded-xl bg-[#EF0606] px-4 py-2.5 text-sm font-bold text-white disabled:opacity-60"
          >
            {push.busy ? (
              <LoadingSpinner />
            ) : push.enabled ? (
              <BellOff className="h-4 w-4" />
            ) : (
              <Bell className="h-4 w-4" />
            )}
            {push.enabled ? t.disableNotifications : t.enableNotifications}
          </button>
          {push.enabled && (
            <button
              type="button"
              disabled={push.busy}
              onClick={push.test}
              className="inline-flex items-center gap-2 rounded-xl border border-[#D3CCC7]/25 px-4 py-2.5 text-sm font-bold disabled:opacity-60"
            >
              {push.busy && <LoadingSpinner />}
              {t.testNotification}
            </button>
          )}
        </div>
      )}

      {push.testStatus && (
        <p
          role="status"
          className="mt-3 text-sm font-semibold text-emerald-500"
        >
          {push.testStatus === 'sent'
            ? t.notificationTestSent
            : t.notificationTestNoSubscriptions}
        </p>
      )}
      {permissionDenied && (
        <p className="mt-3 text-sm font-semibold text-[#EF0606]">
          {t.notificationsPermissionDenied}
        </p>
      )}
      {errorMessage && (
        <p className="mt-3 text-sm font-semibold text-[#EF0606]">{errorMessage}</p>
      )}
    </section>
  );
}

export default function ProfilePage() {
  const { profile } = useOutletContext();
  const {
    user,
    employee,
    tasks = [],
    longTasks = [],
    month,
    t,
    lang,
    onUploadPhoto,
    onRemovePhoto,
    onUpdatePhone,
    onChangePassword,
    onExportSalaryStatement,
    salaryPdfPending = false,
    pushNotifications,
    onLogout
  } = profile;
  const { pendingKey, error, run } = useApiAction();
  const canSeeSalary =
    Boolean(employee) &&
    ((user.role === 'admin' || user.role === 'owner') ||
      String(user.employee?.id) === String(employee.id));
  const [phoneDraft, setPhoneDraft] = useState(employee?.phone || '');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [passwordMessage, setPasswordMessage] = useState('');
  const [passwordError, setPasswordError] = useState('');
  const [editingPhone, setEditingPhone] = useState(false);
  const name = employee
    ? lang === 'ar'
      ? employee.name_ar
      : employee.name_en || '—'
    : lang === 'ar'
      ? user.displayName
      : user.username;
  const employeeTasks = employee
    ? [
        ...tasks.filter((task) => Number(task.employee_id) === Number(employee.id)),
        ...longTasks
          .filter((task) => Number(task.employee_id) === Number(employee.id))
          .map((task) => {
            const completed = Number(task.completed_count || 0);
            const target = Number(task.target_count || 0);
            return {
              ...task,
              id: `long-${task.id}`,
              status: completed >= target
                ? 'delivered'
                : completed > 0
                  ? 'in_progress'
                  : 'todo',
              progress_label: `${completed}/${target}`,
            };
          }),
      ]
    : [];
  const completedTasks = employeeTasks.filter((task) => task.status === 'delivered');
  const incompleteTasks = employeeTasks.filter((task) => task.status !== 'delivered');
  const photoActionPending = pendingKey === 'profile-photo-upload' || pendingKey === 'profile-photo-remove';

  const changePassword = async (event) => {
    event.preventDefault();
    setPasswordMessage('');
    setPasswordError('');
    if (newPassword !== confirmPassword) {
      setPasswordError(t.passwordMismatch);
      return;
    }
    const changed = await run('password-change', () =>
      onChangePassword(currentPassword, newPassword)
    );
    if (!changed) return;
    setCurrentPassword('');
    setNewPassword('');
    setConfirmPassword('');
    setPasswordMessage(t.passwordChanged);
  };

  useEffect(() => {
    setPhoneDraft(employee?.phone || '');
  }, [employee?.phone]);

  return (
    <div className="mx-auto max-w-5xl space-y-5 pb-28">
      <section className="bento-card flex flex-wrap items-center justify-between gap-4 p-5 sm:p-7">
        <div className="flex items-center gap-4">
          <div
            className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-3xl text-2xl font-black text-white"
            style={{ backgroundColor: employee?.avatar_color || '#EF0606' }}
          >
            {employee?.photo_url ? (
              <img src={employee.photo_url} alt={name} className="h-full w-full object-cover" />
            ) : (
              name?.slice(0, 2)
            )}
          </div>
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-[#EF0606]">{t.profileTitle}</p>
            <h1 className="mt-1 text-2xl font-black">{name}</h1>
            <p className="mt-1 text-sm opacity-60" dir="ltr">{user.username}</p>
            {employee?.role && <p className="mt-1 text-sm font-semibold">{employee.role}</p>}
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          {employee && (
            <button
              type="button"
              disabled={photoActionPending}
              onClick={() => run('profile-photo-upload', onUploadPhoto)}
              className="inline-flex items-center gap-2 rounded-xl border border-[#D3CCC7]/25 px-4 py-2.5 text-sm font-bold hover:border-[#EF0606] disabled:opacity-60"
            >
              {pendingKey === 'profile-photo-upload' ? <LoadingSpinner /> : <Upload className="h-4 w-4" />}
              {employee.photo_url ? t.changePhoto : t.uploadPhoto}
            </button>
          )}
          {employee?.photo_url && (
            <button
              type="button"
              disabled={photoActionPending}
              onClick={() => run('profile-photo-remove', onRemovePhoto)}
              className="inline-flex items-center gap-2 rounded-xl border border-[#D3CCC7]/25 px-4 py-2.5 text-sm font-bold text-[#EF0606] hover:bg-[#EF0606]/10 disabled:opacity-60"
            >
              {pendingKey === 'profile-photo-remove' ? <LoadingSpinner /> : <X className="h-4 w-4" />}
              {t.removePhoto}
            </button>
          )}
          <button
            type="button"
            disabled={pendingKey === 'logout'}
            onClick={() => run('logout', onLogout)}
            className="inline-flex items-center gap-2 rounded-xl border border-[#D3CCC7]/25 px-4 py-2.5 text-sm font-bold hover:border-[#EF0606] disabled:opacity-60"
          >
            {pendingKey === 'logout' ? <LoadingSpinner /> : <LogOut className="h-4 w-4" />}
            {t.logout}
          </button>
        </div>
      </section>

      <NotificationSettings push={pushNotifications} t={t} />

      <section className="bento-card p-5 sm:p-6">
        <h2 className="text-lg font-black">{t.changePassword}</h2>
        <form onSubmit={changePassword} className="mt-4 grid gap-3 sm:grid-cols-3">
          <label className="space-y-2 text-sm font-bold">
            <span>{t.currentPassword}</span>
            <input
              type="password"
              autoComplete="current-password"
              required
              maxLength={128}
              value={currentPassword}
              onChange={(event) => setCurrentPassword(event.target.value)}
              className="w-full rounded-xl border border-[#D3CCC7]/25 bg-black/5 px-4 py-3 text-sm outline-none focus:border-[#EF0606] dark:bg-white/5"
              dir="ltr"
            />
          </label>
          <label className="space-y-2 text-sm font-bold">
            <span>{t.newPassword}</span>
            <input
              type="password"
              autoComplete="new-password"
              minLength={10}
              maxLength={128}
              required
              value={newPassword}
              onChange={(event) => setNewPassword(event.target.value)}
              className="w-full rounded-xl border border-[#D3CCC7]/25 bg-black/5 px-4 py-3 text-sm outline-none focus:border-[#EF0606] dark:bg-white/5"
              dir="ltr"
            />
          </label>
          <label className="space-y-2 text-sm font-bold">
            <span>{t.confirmPassword}</span>
            <input
              type="password"
              autoComplete="new-password"
              minLength={10}
              maxLength={128}
              required
              value={confirmPassword}
              onChange={(event) => setConfirmPassword(event.target.value)}
              className="w-full rounded-xl border border-[#D3CCC7]/25 bg-black/5 px-4 py-3 text-sm outline-none focus:border-[#EF0606] dark:bg-white/5"
              dir="ltr"
            />
          </label>
          {(passwordError || passwordMessage) && (
            <p
              role={passwordError ? 'alert' : 'status'}
              className={`text-sm font-semibold sm:col-span-3 ${passwordError ? 'text-[#EF0606]' : 'text-emerald-500'}`}
            >
              {passwordError || passwordMessage}
            </p>
          )}
          <button
            type="submit"
            disabled={pendingKey === 'password-change'}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#EF0606] px-4 py-3 text-sm font-extrabold text-white disabled:opacity-60 sm:col-span-3"
          >
            {pendingKey === 'password-change' && <LoadingSpinner />}
            {t.changePassword}
          </button>
        </form>
      </section>

      {error && (
        <p role="alert" className="text-sm font-semibold text-[#EF0606]">{error}</p>
      )}

      {!employee ? (
        <section className="bento-card p-6 text-sm font-semibold text-amber-500">
          {t.profileNotLinked}
        </section>
      ) : (
        <>
          <div dir="ltr" className="grid items-start gap-5 lg:grid-cols-2">
            <div dir={lang === 'ar' ? 'rtl' : 'ltr'} className="space-y-5">
              <section className="grid gap-3 sm:grid-cols-2">
              <div className="bento-card p-4">
                <div className="flex items-center gap-2 text-xs opacity-60"><UserRound className="h-4 w-4" />{t.displayName}</div>
                <p className="mt-2 font-bold">{name}</p>
              </div>
              <div className="bento-card p-4">
                <div className="flex items-center gap-2 text-xs opacity-60"><Wallet className="h-4 w-4" />{t.role}</div>
                <p className="mt-2 font-bold">{employee.role || '—'}</p>
              </div>
              <div className="bento-card p-4">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs opacity-60"><Phone className="h-4 w-4" />{t.phone}</div>
                  {!editingPhone && (
                    <button
                      type="button"
                      onClick={() => setEditingPhone(true)}
                      aria-label={t.editPhone}
                      title={t.editPhone}
                      className="rounded-lg p-1.5 hover:bg-black/5 dark:hover:bg-white/10"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
                {editingPhone ? (
                  <div className="mt-2 flex gap-2">
                    <input
                      type="tel"
                      value={phoneDraft}
                      maxLength={32}
                      onChange={(event) => setPhoneDraft(event.target.value)}
                      dir="ltr"
                      lang="en"
                      className="min-w-0 flex-1 rounded-lg border border-[#D3CCC7]/25 bg-black/5 px-2.5 py-1.5 text-sm outline-none focus:border-[#EF0606] dark:bg-white/5"
                    />
                    <button
                      type="button"
                      disabled={pendingKey === 'phone-update'}
                      onClick={() => run('phone-update', async () => {
                        const updated = await onUpdatePhone(phoneDraft);
                        if (updated === false) return;
                        setEditingPhone(false);
                      })}
                      aria-label={t.save}
                      title={t.save}
                      className="rounded-lg p-1.5 text-emerald-500 hover:bg-black/5 disabled:opacity-60 dark:hover:bg-white/10"
                    >
                      {pendingKey === 'phone-update' ? <LoadingSpinner /> : <Save className="h-4 w-4" />}
                    </button>
                    <button
                      type="button"
                      disabled={pendingKey === 'phone-update'}
                      onClick={() => {
                        setPhoneDraft(employee.phone || '');
                        setEditingPhone(false);
                      }}
                      aria-label={t.cancel}
                      title={t.cancel}
                      className="rounded-lg p-1.5 hover:bg-black/5 disabled:opacity-60 dark:hover:bg-white/10"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                ) : (
                  <p className="mt-2 font-bold" dir="ltr" lang="en">{employee.phone || '—'}</p>
                )}
              </div>
              <div className="bento-card p-4">
                <div className="text-xs opacity-60">{t.accountRole}</div>
                <p className="mt-2 font-bold">
                  {user.role === 'owner' ? t.ownerRole : user.role === 'admin' ? t.adminRole : t.memberRole}
                </p>
              </div>
              </section>

              {getLocalizedField({
                arabic: employee.responsibilities_ar,
                english: employee.responsibilities_en,
                legacy: employee.responsibilities
              }, lang) && (
              <section className="bento-card p-5">
                <h2 className="text-sm font-black">{t.responsibilities}</h2>
                <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed opacity-80">
                  {getLocalizedField({
                    arabic: employee.responsibilities_ar,
                    english: employee.responsibilities_en,
                    legacy: employee.responsibilities
                  }, lang)}
                </p>
              </section>
              )}

              {canSeeSalary && <section className="bento-card p-5 sm:p-6">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-lg font-black">{t.mySalary}</h2>
                  <p className="mt-1 text-xs opacity-60">{formatMonthLabel(month, lang)}</p>
                </div>
                <div className="flex items-center gap-2">
                  {onExportSalaryStatement && (
                    <button
                      type="button"
                      disabled={salaryPdfPending}
                      onClick={onExportSalaryStatement}
                      className="inline-flex items-center gap-2 rounded-xl border border-[#D3CCC7]/25 px-3 py-2 text-xs font-bold hover:border-[#EF0606] disabled:opacity-60"
                    >
                      {salaryPdfPending
                        ? <LoadingSpinner />
                        : <FileDown className="h-4 w-4 text-[#EF0606]" />}
                      {t.salaryStatementPdf}
                    </button>
                  )}
                  <Wallet className="h-5 w-5 text-[#EF0606]" />
                </div>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <SalaryCard label={t.baseSalary} value={employee.base_salary} t={t} />
                <SalaryCard label={t.bonus} value={employee.bonus} t={t} />
                <SalaryCard label={t.deduction} value={employee.deduction} t={t} />
                <SalaryCard label={t.netSalary} value={employee.net_salary} t={t} emphasis />
                <SalaryCard label={t.paidSalary} value={employee.paid_amount} t={t} />
                <SalaryCard label={t.remainingSalary} value={employee.remaining_salary} t={t} />
              </div>
              </section>}
            </div>

            <section
              dir={lang === 'ar' ? 'rtl' : 'ltr'}
              className="bento-card flex min-w-0 flex-col gap-5 p-5 sm:p-6"
            >
              <div className="flex items-center gap-2">
                <CheckCircle2 className="h-5 w-5 text-[#EF0606]" />
                <h2 className="text-lg font-black">{t.myTasks}</h2>
                <span className="text-xs opacity-60">({employeeTasks.length})</span>
              </div>
              <div className="space-y-5 pe-1">
                <div className="space-y-3">
                  <h3 className="flex items-center gap-2 text-sm font-bold text-emerald-500">
                    <CheckCircle2 className="h-4 w-4" />{t.completedTasks}
                    <span className="opacity-70">({completedTasks.length})</span>
                  </h3>
                  <TaskList tasks={completedTasks} t={t} lang={lang} emptyLabel={t.noProfileTasks} />
                </div>
                <div className="space-y-3">
                  <h3 className="flex items-center gap-2 text-sm font-bold text-amber-500">
                    <Clock3 className="h-4 w-4" />{t.incompleteTasks}
                    <span className="opacity-70">({incompleteTasks.length})</span>
                  </h3>
                  <TaskList tasks={incompleteTasks} t={t} lang={lang} emptyLabel={t.noProfileTasks} />
                </div>
              </div>
            </section>
          </div>
        </>
      )}
    </div>
  );
}
