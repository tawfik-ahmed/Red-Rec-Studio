import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  BriefcaseBusiness,
  ChevronDown,
  LoaderCircle,
  Power,
  Trash2,
  UserPlus,
  X
} from 'lucide-react';
import { Navigate, useOutletContext } from 'react-router-dom';
import { ConfirmDialog } from '../../components/Modals';
import { AccountPasswordModal } from '../../components/AccountPasswordModal';
import { isInvalidEgyptianPhoneError } from '../../utils/phoneErrors';
import { responsibilityFields } from '../../utils/workCategories';
import { useAccountUsersQuery } from '../../hooks/useAppQueries';

const fieldClass =
  'w-full rounded-xl border border-[#D3CCC7]/25 bg-black/5 px-4 py-3 text-sm outline-none transition focus:border-[#EF0606] dark:bg-white/5';

export default function AccountsPage() {
  const { accounts } = useOutletContext();
  if (accounts.user?.role !== 'admin' && accounts.user?.role !== 'owner') {
    return <Navigate to="/dashboard" replace />;
  }
  return <AccountsContent {...accounts} />;
}

function AccountsContent({
  user,
  t,
  lang,
  month,
  employees = [],
  initialWorkCategories = [],
  onNotify = () => {},
  onAccountsChanged
}) {
  const [users, setUsers] = useState([]);
  const [saving, setSaving] = useState(false);
  const [savingRoleId, setSavingRoleId] = useState(null);
  const [savingAccountStatusId, setSavingAccountStatusId] = useState(null);
  const [deletingAccountId, setDeletingAccountId] = useState(null);
  const [accountToDelete, setAccountToDelete] = useState(null);
  const [selectedAccount, setSelectedAccount] = useState(null);
  const [passwordModalOpen, setPasswordModalOpen] = useState(false);
  const [roleDrafts, setRoleDrafts] = useState({});
  const [accountsListOpen, setAccountsListOpen] = useState(true);
  const [photo, setPhoto] = useState(null);
  const [workCategories, setWorkCategories] = useState(initialWorkCategories);
  const [workCategoryDraft, setWorkCategoryDraft] = useState({
    name: '',
    responsibilities: ''
  });
  const [savingWorkCategories, setSavingWorkCategories] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const isOwner = user.role === 'owner';
  const isAdmin = user.role === 'admin' || isOwner;
  const usersQuery = useAccountUsersQuery(isAdmin);
  const loadingUsers = usersQuery.isFetching;
  const [form, setForm] = useState({
    username: '',
    password: '',
    authRole: 'member',
    name_ar: '',
    name_en: '',
    employeeRole: initialWorkCategories[0]?.name || '',
    monthly_salary: '0',
    phone: '',
    ...responsibilityFields(initialWorkCategories[0]?.responsibilities || '')
  });
  const visibleUsers = users.filter((account) => account.id !== user.id);
  const canManageAccount = (account) =>
    account.id !== user.id &&
    account.role !== 'owner' &&
    (isOwner || account.role === 'member');

  const loadUsers = async () => {
    setError('');
    try {
      const { data: loadedUsers } = await usersQuery.refetch({
        throwOnError: true
      });
      setUsers(loadedUsers);
      setRoleDrafts(Object.fromEntries(loadedUsers.map((account) => [account.id, account.role])));
    } catch {
      setError(t.accountActionFailed);
    }
  };

  useEffect(() => {
    if (!usersQuery.data) return;
    setUsers(usersQuery.data);
    setRoleDrafts(
      Object.fromEntries(
        usersQuery.data.map((account) => [account.id, account.role])
      )
    );
  }, [usersQuery.data]);

  useEffect(() => {
    if (usersQuery.isError) setError(t.accountActionFailed);
  }, [usersQuery.isError, t.accountActionFailed]);

  useEffect(() => {
    setWorkCategories(initialWorkCategories);
  }, [initialWorkCategories]);

  useEffect(() => {
    setForm((current) => {
      if (workCategories.some((category) => category.name === current.employeeRole)) {
        return current;
      }
      const firstCategory = workCategories[0];
      return {
        ...current,
        employeeRole: firstCategory?.name || '',
        ...responsibilityFields(firstCategory?.responsibilities || '')
      };
    });
  }, [workCategories]);

  const createAccount = async (event) => {
    event.preventDefault();
    setSaving(true);
    setError('');
    setMessage('');
    try {
      await window.redrecAPI.createEmployeeAccount({
        username: form.username.trim(),
        password: form.password,
        authRole: form.authRole,
        name_ar: form.name_ar.trim(),
        name_en: form.name_en.trim(),
        role: form.employeeRole.trim(),
        monthly_salary: Number(form.monthly_salary),
        phone: form.phone.trim(),
        responsibilities_ar: form.responsibilities_ar.trim(),
        responsibilities_en: form.responsibilities_en.trim()
      }, photo, month);
      setForm({
        username: '',
        password: '',
        authRole: 'member',
        name_ar: '',
        name_en: '',
        employeeRole: workCategories[0]?.name || '',
        monthly_salary: '0',
        phone: '',
        ...responsibilityFields(workCategories[0]?.responsibilities || '')
      });
      setPhoto(null);
      setMessage(t.accountCreatedSuccess);
      await loadUsers();
      await onAccountsChanged();
    } catch (createError) {
      if (isInvalidEgyptianPhoneError(createError) && form.phone.trim()) {
        onNotify(t.invalidEgyptianPhone);
        return;
      }
      setError(
        createError instanceof Error
          ? createError.message
          : t.accountActionFailed
      );
    } finally {
      setSaving(false);
    }
  };

  const updateWorkCategories = async (save) => {
    setSavingWorkCategories(true);
    setError('');
    setMessage('');
    try {
      await save();
      setMessage(t.workCategoriesSaved);
      await onAccountsChanged();
      return true;
    } catch (saveError) {
      setError(
        saveError instanceof Error ? saveError.message : t.accountActionFailed
      );
      return false;
    } finally {
      setSavingWorkCategories(false);
    }
  };

  const addWorkCategory = async (event) => {
    event.preventDefault();
    const name = workCategoryDraft.name.trim();
    const responsibilities = workCategoryDraft.responsibilities.trim();
    if (!name || !responsibilities) return;
    if (workCategories.some((category) => category.name.toLowerCase() === name.toLowerCase())) {
      setError(t.workCategoryExists);
      return;
    }
    if (await updateWorkCategories(() =>
      window.redrecAPI.createWorkCategory({ name, responsibilities })
    )) {
      setWorkCategoryDraft({ name: '', responsibilities: '' });
    }
  };

  const deleteWorkCategory = async (category) => {
    if (!window.confirm(t.confirmDeleteWorkCategory)) return;
    await updateWorkCategories(() =>
      window.redrecAPI.deleteWorkCategory(category.id)
    );
  };

  const deleteAccount = async (account) => {
    setDeletingAccountId(account.id);
    setError('');
    setMessage('');
    try {
      if (account.employee?.id) {
        await window.redrecAPI.deleteEmployee(account.employee.id);
      } else {
        await window.redrecAPI.deleteUser(account.id);
      }
      setMessage(t.accountDeletedSuccess);
      setAccountToDelete(null);
      await loadUsers();
      await onAccountsChanged();
    } catch (deleteError) {
      setError(deleteError instanceof Error ? deleteError.message : t.accountActionFailed);
    } finally {
      setDeletingAccountId(null);
    }
  };

  const updateAccountRole = async (account) => {
    const role = roleDrafts[account.id];
    if (!role || role === account.role) return;
    if (role === 'owner' && !window.confirm(t.confirmOwnerTransfer)) return;
    setSavingRoleId(account.id);
    setError('');
    setMessage('');
    try {
      const updatedUser = await window.redrecAPI.updateUserRole(account.id, role);
      setUsers((currentUsers) =>
        currentUsers.map((current) =>
          current.id === account.id ? { ...current, role: updatedUser.role } : current
        )
      );
      setRoleDrafts((current) => ({ ...current, [account.id]: updatedUser.role }));
      setMessage(t.roleUpdated);
      if (role === 'owner') window.location.reload();
    } catch {
      setError(t.roleUpdateFailed);
    } finally {
      setSavingRoleId(null);
    }
  };

  const updateAccountActive = async (account) => {
    const isActive = !account.isActive;
    if (!isActive && !window.confirm(t.confirmDeactivateAccount)) return;
    setSavingAccountStatusId(account.id);
    setError('');
    setMessage('');
    try {
      const updatedUser = await window.redrecAPI.updateUserActive(account.id, isActive);
      setUsers((currentUsers) =>
        currentUsers.map((current) =>
          current.id === account.id
            ? { ...current, isActive: updatedUser.isActive }
            : current
        )
      );
      setMessage(isActive ? t.accountActivated : t.accountDeactivated);
    } catch {
      setError(t.accountActionFailed);
    } finally {
      setSavingAccountStatusId(null);
    }
  };

  return (
    <section className="bento-card mx-auto w-full max-w-7xl p-6 sm:p-8">
        <header className="mb-6">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#EF0606]/15 text-[#EF0606]">
              <UserPlus className="h-6 w-6" />
            </div>
            <div>
              <h1 className="text-xl font-black">{t.manageAccounts}</h1>
              <p className="mt-1 text-xs opacity-60">{t.accounts}</p>
            </div>
          </div>
        </header>

        {isAdmin && (
          <div dir="ltr" className="mt-7 grid items-start gap-6 lg:grid-cols-2">
            <div dir={lang === 'ar' ? 'rtl' : 'ltr'} className="min-w-0">
              <form onSubmit={createAccount} className="grid gap-3 rounded-2xl border border-[#D3CCC7]/20 p-4 sm:grid-cols-2">
              <label className="space-y-1.5 text-xs font-bold">
                <span>{t.username}</span>
                <input
                  required
                  minLength={3}
                  maxLength={32}
                  pattern="[A-Za-z0-9._-]+"
                  value={form.username}
                  onChange={(event) => setForm({ ...form, username: event.target.value })}
                  className={fieldClass}
                  dir="ltr"
                />
              </label>
              <label className="space-y-1.5 text-xs font-bold">
                <span>{t.password}</span>
                <input
                  type="password"
                  required
                  minLength={10}
                  maxLength={128}
                  autoComplete="new-password"
                  value={form.password}
                  onChange={(event) => setForm({ ...form, password: event.target.value })}
                  className={fieldClass}
                  dir="ltr"
                />
              </label>
              <label className="space-y-1.5 text-xs font-bold">
                <span>{t.accountRole}</span>
                <select
                  value={form.authRole}
                  onChange={(event) => setForm({ ...form, authRole: event.target.value })}
                  className={fieldClass}
                >
                  <option value="member">{t.memberRole}</option>
                  <option value="admin">{t.adminRole}</option>
                </select>
              </label>
              <label className="space-y-1.5 text-xs font-bold">
                <span>{t.employeeNameArabic}</span>
                <input
                  required
                  maxLength={80}
                  value={form.name_ar}
                  onChange={(event) => setForm({ ...form, name_ar: event.target.value })}
                  className={fieldClass}
                />
              </label>
              <label className="space-y-1.5 text-xs font-bold">
                <span>{t.employeeNameEnglish} <span className="opacity-50">({t.optional})</span></span>
                <input
                  maxLength={80}
                  value={form.name_en}
                  onChange={(event) => setForm({ ...form, name_en: event.target.value })}
                  className={fieldClass}
                  dir="ltr"
                />
              </label>
              <label className="space-y-1.5 text-xs font-bold">
                <span>{t.jobRole}</span>
                <select
                  required
                  value={form.employeeRole}
                  onChange={(event) => {
                    const category = workCategories.find(
                      (item) => item.name === event.target.value
                    );
                    setForm({
                      ...form,
                      employeeRole: event.target.value,
                      ...responsibilityFields(category?.responsibilities || '')
                    });
                  }}
                  className={fieldClass}
                >
                  {form.employeeRole && !workCategories.some((category) => category.name === form.employeeRole) && (
                    <option value={form.employeeRole}>{form.employeeRole}</option>
                  )}
                  {workCategories.map((category) => (
                    <option key={category.name} value={category.name}>{category.name}</option>
                  ))}
                </select>
              </label>
              <label className="space-y-1.5 text-xs font-bold">
                <span>{t.monthlySalary}</span>
                <input
                  required
                  type="number"
                  min="0"
                  step="0.01"
                  value={form.monthly_salary}
                  onChange={(event) => setForm({ ...form, monthly_salary: event.target.value })}
                  className={fieldClass}
                  dir="ltr"
                />
              </label>
              <label className="space-y-1.5 text-xs font-bold">
                <span>{t.phone} <span className="opacity-50">({t.optional})</span></span>
                <input
                  maxLength={32}
                  value={form.phone}
                  onChange={(event) => setForm({ ...form, phone: event.target.value })}
                  className={fieldClass}
                  dir="ltr"
                  lang="en"
                />
              </label>
              <label className="space-y-1.5 text-xs font-bold sm:col-span-2">
                <span>{t.responsibilities} <span className="opacity-50">({t.optional})</span></span>
                <textarea
                  maxLength={2000}
                  rows={2}
                  value={form.responsibilities_ar || form.responsibilities_en}
                  onChange={(event) => setForm({
                    ...form,
                    ...responsibilityFields(event.target.value)
                  })}
                  className={fieldClass}
                  dir={/[\u0600-\u06FF]/.test(form.responsibilities_ar || form.responsibilities_en) ? 'rtl' : 'ltr'}
                />
              </label>
              <label className="space-y-1.5 text-xs font-bold sm:col-span-2">
                <span>{t.uploadPhoto} <span className="opacity-50">({t.optional})</span></span>
                <input
                  key={photo ? `${photo.name}-${photo.lastModified}` : 'no-photo'}
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/svg+xml"
                  onChange={(event) => setPhoto(event.target.files?.[0] || null)}
                  className={fieldClass}
                />
                {photo && <span className="block truncate text-xs opacity-60">{photo.name}</span>}
              </label>
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#EF0606] px-4 py-3 text-sm font-extrabold text-white disabled:opacity-60 sm:col-span-2"
              >
                {saving && <LoaderCircle className="h-4 w-4 animate-spin" />}
                {t.createAccount}
              </button>
              </form>
            </div>

            <aside dir={lang === 'ar' ? 'rtl' : 'ltr'} className="min-w-0">
              <div className="mb-2 flex items-center justify-between gap-3">
                <h4 className="text-sm font-extrabold">{t.accounts}</h4>
                <button
                  type="button"
                  aria-expanded={accountsListOpen}
                  onClick={() => setAccountsListOpen((open) => !open)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#D3CCC7]/20 px-3 py-1.5 text-xs font-bold hover:bg-black/5 dark:hover:bg-white/5"
                >
                  {accountsListOpen ? t.hideList : t.showList}
                  <ChevronDown className={`h-3.5 w-3.5 transition-transform ${accountsListOpen ? 'rotate-180' : ''}`} />
                </button>
              </div>
              {accountsListOpen && (
                <div className="rounded-2xl border border-[#D3CCC7]/20 px-4">
              {loadingUsers ? (
                <p className="py-3 text-sm opacity-60">{t.loading}</p>
              ) : visibleUsers.length === 0 ? (
                <p className="py-3 text-sm opacity-60">{t.noAccounts}</p>
              ) : (
                <ul className="divide-y divide-[#D3CCC7]/15">
                  {visibleUsers.map((account) => {
                    const linkedEmployee = employees.find(
                      (employee) => employee.id === account.employee?.id
                    );
                    const linkedEmployeeName = linkedEmployee
                      ? lang === 'ar'
                        ? linkedEmployee.name_ar
                          : linkedEmployee.name_en || '—'
                      : '—';
                    const linkedEmployeeRole = linkedEmployee?.role;
                    const canManage = canManageAccount(account);
                    const roleLabel = account.role === 'owner'
                      ? t.ownerRole
                      : account.role === 'admin'
                        ? t.adminRole
                        : t.memberRole;
                    return (
                      <li key={account.id} className="flex items-center justify-between gap-3 py-3">
                        <div className="min-w-0 flex-1">
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedAccount(account);
                              setPasswordModalOpen(false);
                            }}
                            className="block w-full text-start hover:text-[#EF0606]"
                          >
                            <p className="truncate text-sm font-bold">
                              {lang === 'ar' ? linkedEmployee?.name_ar || account.displayName : linkedEmployee?.name_en || account.username}
                            </p>
                            <p className="text-xs opacity-60" dir="ltr">{account.username} · {roleLabel}</p>
                            <div className="mt-2 flex items-center gap-2 text-xs opacity-70">
                              <span
                                className="flex h-7 w-7 shrink-0 items-center justify-center overflow-hidden rounded-full text-[10px] font-black text-white"
                                style={{
                                  backgroundColor:
                                    linkedEmployee?.avatar_color || '#EF0606'
                                }}
                              >
                                {linkedEmployee?.photo_url ? (
                                  <img
                                    src={linkedEmployee.photo_url}
                                    alt=""
                                    className="h-full w-full object-cover"
                                  />
                                ) : (
                                  linkedEmployeeName.slice(0, 1)
                                )}
                              </span>
                              <span className="min-w-0 truncate">
                                {t.linkedEmployee}: {linkedEmployeeName}
                                {linkedEmployeeRole && (
                                  <span className="ms-2 inline-flex items-center gap-1">
                                    <BriefcaseBusiness className="h-3 w-3" />
                                    {linkedEmployeeRole}
                                  </span>
                                )}
                              </span>
                            </div>
                          </button>
                          <p className={`mt-1 text-xs font-bold ${account.isActive ? 'text-emerald-500' : 'text-[#EF0606]'}`}>
                            {account.isActive ? t.accountActive : t.accountInactive}
                          </p>
                          {canManage && (
                            <div className="mt-2 flex flex-wrap items-center gap-2">
                              <select
                                value={roleDrafts[account.id] || account.role}
                                onChange={(event) =>
                                  setRoleDrafts((current) => ({
                                    ...current,
                                    [account.id]: event.target.value
                                  }))
                                }
                                disabled={savingRoleId !== null}
                                aria-label={`${t.accountRole}: ${account.username}`}
                                className={`${fieldClass} max-w-48 py-2`}
                              >
                                <option value="member">{t.memberRole}</option>
                                <option value="admin">{t.adminRole}</option>
                                {isOwner && <option value="owner">{t.ownerRole}</option>}
                              </select>
                              {roleDrafts[account.id] !== account.role && (
                                <button
                                  type="button"
                                  disabled={savingRoleId !== null}
                                  onClick={() => updateAccountRole(account)}
                                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#EF0606] px-3 py-2 text-xs font-bold text-white disabled:opacity-60"
                                >
                                  {savingRoleId === account.id && <LoaderCircle className="h-3.5 w-3.5 animate-spin" />}
                                  {t.save}
                                </button>
                              )}
                            </div>
                          )}
                        </div>
                        {canManage && (
                          <div className="flex shrink-0 items-center gap-1">
                            <button
                              type="button"
                              disabled={savingAccountStatusId !== null || deletingAccountId !== null}
                              onClick={() => updateAccountActive(account)}
                              aria-label={`${account.isActive ? t.deactivateAccount : t.activateAccount}: ${account.username}`}
                              className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-2 text-xs font-bold disabled:opacity-50 ${account.isActive ? 'border-[#EF0606]/30 text-[#EF0606] hover:bg-[#EF0606]/10' : 'border-emerald-500/30 text-emerald-600 hover:bg-emerald-500/10'}`}
                            >
                              {savingAccountStatusId === account.id
                                ? <LoaderCircle className="h-3.5 w-3.5 animate-spin" />
                                : <Power className="h-3.5 w-3.5" />}
                              {account.isActive ? t.deactivateAccount : t.activateAccount}
                            </button>
                            <button
                              type="button"
                              disabled={deletingAccountId !== null || savingAccountStatusId !== null}
                              onClick={() => setAccountToDelete(account)}
                              aria-label={`${t.delete} ${account.username}`}
                              className="rounded-full p-2 text-[#EF0606] hover:bg-[#EF0606]/10 disabled:opacity-50"
                            >
                              {deletingAccountId === account.id
                                ? <LoaderCircle className="h-4 w-4 animate-spin" />
                                : <Trash2 className="h-4 w-4" />}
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
            </aside>
          </div>
        )}

        {isAdmin && (
          <section dir={lang === 'ar' ? 'rtl' : 'ltr'} className="mt-7 rounded-2xl border border-[#D3CCC7]/20 p-4">
            <header className="mb-4">
              <h2 className="text-sm font-extrabold">{t.workCategories}</h2>
            </header>
            <form onSubmit={addWorkCategory} className="grid gap-3 sm:grid-cols-2">
              <label className="space-y-1.5 text-xs font-bold">
                <span>{t.categoryName}</span>
                <input
                  required
                  maxLength={80}
                  value={workCategoryDraft.name}
                  onChange={(event) => setWorkCategoryDraft({
                    ...workCategoryDraft,
                    name: event.target.value
                  })}
                  className={fieldClass}
                />
              </label>
              <label className="space-y-1.5 text-xs font-bold sm:col-span-2">
                <span>{t.defaultResponsibilities}</span>
                <textarea
                  required
                  maxLength={2000}
                  rows={2}
                  value={workCategoryDraft.responsibilities}
                  onChange={(event) => setWorkCategoryDraft({
                    ...workCategoryDraft,
                    responsibilities: event.target.value
                  })}
                  className={fieldClass}
                  dir={/[\u0600-\u06FF]/.test(workCategoryDraft.responsibilities) ? 'rtl' : 'ltr'}
                />
              </label>
              <button
                type="submit"
                disabled={savingWorkCategories}
                className="rounded-xl bg-[#EF0606] px-4 py-2.5 text-xs font-extrabold text-white disabled:opacity-60 sm:col-span-2"
              >
                {savingWorkCategories ? <LoaderCircle className="mx-auto h-4 w-4 animate-spin" /> : t.newWorkCategory}
              </button>
            </form>
            <div className="mt-4 pe-1">
              <ul className="divide-y divide-[#D3CCC7]/15">
                {workCategories.map((category) => (
                  <li key={category.name} className="flex items-start justify-between gap-3 py-3">
                    <div className="min-w-0">
                      <p className="text-xs font-bold">{category.name}</p>
                      <p className="mt-1 whitespace-pre-wrap text-xs opacity-65">{category.responsibilities}</p>
                    </div>
                    <button
                      type="button"
                      disabled={savingWorkCategories || workCategories.length <= 1}
                      onClick={() => deleteWorkCategory(category)}
                      aria-label={`${t.delete} ${category.name}`}
                      title={workCategories.length <= 1 ? t.workCategories : t.delete}
                      className="shrink-0 rounded-full p-2 text-[#EF0606] hover:bg-[#EF0606]/10 disabled:opacity-40"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          </section>
        )}

        {(error || message) && (
          <p role={error ? 'alert' : 'status'} className={`mt-4 text-sm font-semibold ${error ? 'text-[#EF0606]' : 'text-emerald-500'}`}>
            {error || message}
          </p>
        )}
        {accountToDelete && (
          <ConfirmDialog
            title={t.confirmDeleteTitle}
            message={t.confirmDeleteAccount}
            t={t}
            lang={lang}
            error={error}
            pending={deletingAccountId === accountToDelete.id}
            onCancel={() => setAccountToDelete(null)}
            onConfirm={() => deleteAccount(accountToDelete)}
          />
        )}
        {selectedAccount && createPortal(
          <div
            className="fixed inset-0 z-[100] flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
            onClick={(event) => {
              if (event.target === event.currentTarget) {
                setSelectedAccount(null);
                setPasswordModalOpen(false);
              }
            }}
          >
            <section
              role="dialog"
              aria-modal="true"
              aria-labelledby="account-details-title"
              dir={lang === 'ar' ? 'rtl' : 'ltr'}
              className="bento-card max-h-[calc(100dvh-2rem)] w-full max-w-lg overflow-y-auto rounded-3xl border border-[#D3CCC7]/20 p-6 shadow-2xl"
            >
              <header className="mb-5 flex items-center justify-between gap-3 border-b border-[#D3CCC7]/15 pb-3">
                <h2 id="account-details-title" className="text-lg font-extrabold">
                  {t.userDetails}
                </h2>
                <button
                  type="button"
                  onClick={() => setSelectedAccount(null)}
                  aria-label={t.close}
                  className="rounded-full border border-[#D3CCC7]/20 p-1.5 hover:bg-[#EF0606] hover:text-white disabled:opacity-50"
                >
                  <X className="h-4 w-4" />
                </button>
              </header>
              {(() => {
                const employee = employees.find(
                  (item) => String(item.id) === String(selectedAccount.employee?.id)
                );
                const canChangePassword =
                  canManageAccount(selectedAccount) &&
                  selectedAccount.role === 'member';
                return (
                  <>
                    <dl className="grid gap-3 text-sm sm:grid-cols-2">
                      <div>
                        <dt className="text-xs opacity-60">{t.displayName}</dt>
                        <dd className="mt-1 font-bold">{selectedAccount.displayName}</dd>
                      </div>
                      <div>
                        <dt className="text-xs opacity-60">{t.username}</dt>
                        <dd className="mt-1 font-bold" dir="ltr">{selectedAccount.username}</dd>
                      </div>
                      <div>
                        <dt className="text-xs opacity-60">{t.accountRole}</dt>
                        <dd className="mt-1 font-bold">
                          {selectedAccount.role === 'owner'
                            ? t.ownerRole
                            : selectedAccount.role === 'admin'
                              ? t.adminRole
                              : t.memberRole}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-xs opacity-60">{t.linkedEmployee}</dt>
                        <dd className="mt-1 flex items-center gap-2 font-bold">
                          {employee && (
                            <span
                              className="flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-full text-xs font-black text-white"
                              style={{
                                backgroundColor: employee.avatar_color || '#EF0606'
                              }}
                            >
                              {employee.photo_url ? (
                                <img
                                  src={employee.photo_url}
                                  alt=""
                                  className="h-full w-full object-cover"
                                />
                              ) : (
                                (lang === 'ar'
                                  ? employee.name_ar
                                  : employee.name_en || employee.name_ar
                                ).slice(0, 1)
                              )}
                            </span>
                          )}
                          <span>
                            {employee
                              ? lang === 'ar'
                                ? employee.name_ar
                                : employee.name_en || employee.name_ar
                              : '—'}
                            {employee?.role && (
                              <span className="ms-2 inline-flex items-center gap-1 text-xs font-medium opacity-70">
                                <BriefcaseBusiness className="h-3 w-3" />
                                {employee.role}
                              </span>
                            )}
                          </span>
                        </dd>
                      </div>
                      <div>
                        <dt className="text-xs opacity-60">{t.accountCreated}</dt>
                        <dd className="mt-1 font-bold">
                          {selectedAccount.createdAt
                            ? new Date(selectedAccount.createdAt).toLocaleDateString(lang)
                            : '—'}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-xs opacity-60">{t.status}</dt>
                        <dd className="mt-1 font-bold">
                          {selectedAccount.isActive ? t.accountActive : t.accountInactive}
                        </dd>
                      </div>
                    </dl>
                    {canChangePassword ? (
                      <div className="mt-5 border-t border-[#D3CCC7]/15 pt-4">
                        <button
                          type="button"
                          onClick={() => setPasswordModalOpen(true)}
                          className="rounded-xl bg-[#EF0606] px-3 py-2 text-xs font-extrabold text-white"
                        >
                          {t.setPassword}
                        </button>
                      </div>
                    ) : (
                      <p className="mt-5 border-t border-[#D3CCC7]/15 pt-4 text-sm opacity-65">
                        {t.accountPasswordUnavailable}
                      </p>
                    )}
                  </>
                );
              }              )()}
            </section>
          </div>,
          document.body
        )}
        {selectedAccount && passwordModalOpen && (
          <AccountPasswordModal
            account={selectedAccount}
            t={t}
            onClose={() => setPasswordModalOpen(false)}
            onSaved={() => {
              setPasswordModalOpen(false);
              onNotify(t.accountPasswordUpdated);
            }}
          />
        )}
    </section>
  );
}