import React, { useEffect, useCallback } from 'react';
import {
  Search,
  Sun,
  Moon,
  Languages,
  Palette,
  Check,
  ChevronLeft,
  ChevronRight,
  LogOut
} from 'lucide-react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { APP_ROUTES } from '../appRoutes';
import { TRANSLATIONS, formatMonthLabel } from '../i18n';
import { ACCENT_PALETTES } from '../accentPalettes';
import {
  ClientModal,
  PaymentModal,
  PaymentHistoryModal,
  EmployeeModal,
  SalaryModal,
  TaskModal,
  LongTaskModal,
  RedRecMonthlyTaskModal
} from './Modals';
import {
  buildClientStatementHtml,
  buildEmployeeSalaryStatementHtml
} from '../utils/pdfTemplates';
import { LoadingSpinner } from './LoadingSpinner';
import { useApiAction } from '../hooks/useApiAction';
import { usePushNotifications } from '../hooks/usePushNotifications';
import { useTaskNotifications } from '../hooks/useTaskNotifications';
import { TaskNotificationBell } from './TaskNotificationBell';
import { isInvalidEgyptianPhoneError } from '../utils/phoneErrors';
import { useAppStore } from '../store/appStore';
import { LoginPage } from '../pages/login';
import {
  queryKeys,
  useBrandAssetsQuery,
  useCurrentUserQuery,
  useSnapshotMutation,
  useSnapshotQuery
} from '../hooks/useAppQueries';

function normalizeLanguage(value) {
  return value === 'ar' || value === 'en' ? value : null;
}

function shiftMonth(ym, delta) {
  const [y, m] = ym.split('-').map(Number);
  const d = new Date(y, m - 1 + delta, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

export default function WorkspaceLayout() {
  const location = useLocation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const {
    month,
    setMonth,
    lang,
    setLang,
    theme,
    setTheme,
    accent,
    setAccent,
    accentPickerOpen,
    setAccentPickerOpen,
    searchQuery,
    setSearchQuery,
    toast,
    setToast,
    authUnavailable,
    setAuthUnavailable,
    clientModal,
    setClientModal,
    paymentModal,
    setPaymentModal,
    historyModal,
    setHistoryModal,
    employeeModal,
    setEmployeeModal,
    salaryModal,
    setSalaryModal,
    taskModal,
    setTaskModal,
    longTaskModal,
    setLongTaskModal,
    redRecMonthlyTaskModal,
    setRedRecMonthlyTaskModal
  } = useAppStore();
  const openLongTaskModal = useCallback(
    (data) => setLongTaskModal({ open: true, data }),
    [setLongTaskModal]
  );
  const openRedRecMonthlyTaskModal = useCallback(
    (data) => setRedRecMonthlyTaskModal({ open: true, data }),
    [setRedRecMonthlyTaskModal]
  );
  const currentUserQuery = useCurrentUserQuery();
  const authUser = currentUserQuery.data || null;
  const authReady = currentUserQuery.isFetched;
  const snapshotQuery = useSnapshotQuery(month, Boolean(authUser));
  const snapshot = snapshotQuery.data;
  const snapshotLoading = snapshotQuery.isFetching;
  const connectionError = snapshotQuery.error
    ? snapshotQuery.error instanceof Error
      ? snapshotQuery.error.message
      : String(snapshotQuery.error)
    : '';
  const brandAssetsQuery = useBrandAssetsQuery(Boolean(authUser));
  const brandAssets = brandAssetsQuery.data || {};
  const pushNotifications = usePushNotifications(authUser);
  const taskNotifications = useTaskNotifications(authUser);
  const currentEmployee = snapshot?.employees?.find(
    (employee) => String(employee.id) === String(authUser?.employee?.id)
  );
  const currentUserDisplayName = lang === 'ar'
    ? currentEmployee?.name_ar || authUser?.displayName || authUser?.username
    : currentEmployee?.name_en || authUser?.username;
  const workCategories = snapshot?.work_categories || [];
  const {
    pendingKey: pendingAppAction,
    error: appActionError,
    run: runAppAction
  } = useApiAction();
  const {
    pendingKey: pendingPdfAction,
    error: pdfActionError,
    run: runPdfAction
  } = useApiAction();
  const deleteClientMutation = useSnapshotMutation((id) =>
    window.redrecAPI.deleteClient(id)
  );
  const uploadClientPhotoMutation = useSnapshotMutation((clientId) =>
    window.redrecAPI.uploadPhoto('clients', clientId),
  { shouldInvalidate: Boolean });
  const removeClientPhotoMutation = useSnapshotMutation((clientId) =>
    window.redrecAPI.removePhoto('clients', clientId)
  );
  const deleteEmployeeMutation = useSnapshotMutation((id) =>
    window.redrecAPI.deleteEmployee(id)
  );
  const updateClientProgressMutation = useSnapshotMutation(
    ({ clientId, targetMonth, field, value }) =>
      window.redrecAPI.updateClientProgress(clientId, targetMonth, field, value),
    { shouldInvalidate: () => false }
  );
  const saveTaskMutation = useSnapshotMutation((task) =>
    window.redrecAPI.saveTask(task)
  );
  const deleteLongTaskMutation = useSnapshotMutation((taskId) =>
    window.redrecAPI.deleteLongTask(taskId)
  );
  const deleteTaskMutation = useSnapshotMutation((taskId) =>
    window.redrecAPI.deleteTask(taskId)
  );
  const deleteMonthlyTaskMutation = useSnapshotMutation((taskId) =>
    window.redrecAPI.deleteRedRecMonthlyTask(taskId)
  );
  const uploadEmployeePhotoMutation = useSnapshotMutation(
    (employeeId) => window.redrecAPI.uploadPhoto('employees', employeeId),
    { shouldInvalidate: Boolean }
  );
  const removeEmployeePhotoMutation = useSnapshotMutation((employeeId) =>
    window.redrecAPI.removePhoto('employees', employeeId)
  );
  const updateEmployeePhoneMutation = useSnapshotMutation((phone) =>
    window.redrecAPI.updateOwnEmployeePhone(phone)
  );
  const saveClientMutation = useSnapshotMutation(({ payload, targetMonth }) =>
    window.redrecAPI.saveClient(payload, targetMonth)
  );
  const addPaymentMutation = useSnapshotMutation((payload) =>
    window.redrecAPI.addPayment(payload)
  );
  const deletePaymentMutation = useSnapshotMutation((paymentId) =>
    window.redrecAPI.deletePayment(paymentId)
  );
  const saveEmployeeMutation = useSnapshotMutation(({ payload, targetMonth }) =>
    window.redrecAPI.saveEmployee(payload, targetMonth)
  );
  const updateSalaryMutation = useSnapshotMutation((payload) =>
    window.redrecAPI.updateSalary(payload)
  );
  const saveLongTaskMutation = useSnapshotMutation((payload) =>
    window.redrecAPI.saveLongTask(payload)
  );
  const saveMonthlyTaskMutation = useSnapshotMutation((payload) =>
    window.redrecAPI.saveRedRecMonthlyTask(payload)
  );
  const navigateToTab = useCallback((tab) => {
    const route = APP_ROUTES.find((item) => item.id === tab);
    if (route) navigate(`/${route.path}`);
  }, [navigate]);


  const t = TRANSLATIONS[lang] || TRANSLATIONS.ar;
  const isAdmin = authUser?.role === 'admin' || authUser?.role === 'owner';
  const taskNotificationItems = taskNotifications.notifications.map(
    (notification) => {
      if (String(notification.month) !== String(snapshot?.month)) {
        return { ...notification, isDone: Boolean(notification.isDone) };
      }

      const task =
        notification.taskType === 'monthly'
          ? (snapshot?.longTasks || []).find(
              (item) => Number(item.id) === Number(notification.taskId)
            )
          : notification.taskType === 'redrec'
            ? (snapshot?.redRecMonthlyTasks || []).find(
                (item) => Number(item.id) === Number(notification.taskId)
              )
            : (snapshot?.tasks || []).find(
                (item) => Number(item.id) === Number(notification.taskId)
              );
      if (!task) return notification;
      const isDone =
        notification.taskType === 'monthly'
          ? Number(task.completed_count || 0) >= Number(task.target_count || 0)
          : notification.taskType === 'redrec'
            ? Number(task.progress_percent || 0) >= 100
            : task.status === 'delivered';
      return { ...notification, isDone };
    }
  );

  const notify = useCallback((msg) => {
    setToast(msg);
    setTimeout(() => setToast(''), 3200);
  }, []);

  const openTaskDetails = useCallback(async (taskId) => {
    const numericTaskId = Number(taskId);
    if (!numericTaskId) return;

    let task = snapshot?.tasks?.find(
      (item) => Number(item.id) === numericTaskId
    );
    if (!task) {
      task = await window.redrecAPI.getTask(numericTaskId);
    }

    setTaskModal({ open: true, data: task });
    navigate('/my-tasks');
  }, [navigate, snapshot]);

  const openTaskNotification = useCallback((notification) => {
    if (notification.month) setMonth(notification.month);
    const taskId = encodeURIComponent(notification.taskId);
    if (
      notification.taskType === 'weekly' ||
      notification.taskType === 'single' ||
      notification.taskType === 'extra'
    ) {
      navigate(`/my-tasks?task=${taskId}`);
      return;
    }

    const type = notification.taskType === 'redrec' ? 'redrec' : 'monthly';
    navigate(
      `/tasks?type=${type}&task=${taskId}${
        notification.month
          ? `&month=${encodeURIComponent(notification.month)}`
          : ''
      }`
    );
  }, [navigate, setMonth]);

  useEffect(() => {
    localStorage.removeItem('redrec-access-token');
  }, []);

  useEffect(() => {
    if (
      currentUserQuery.isError &&
      currentUserQuery.error?.status !== 401
    ) {
      setAuthUnavailable(true);
    }
  }, [
    currentUserQuery.isError,
    currentUserQuery.error,
    setAuthUnavailable
  ]);

  useEffect(() => {
    const handleAuthExpired = () => {
      queryClient.setQueryData(queryKeys.currentUser, null);
      queryClient.removeQueries({ queryKey: queryKeys.snapshot() });
      queryClient.removeQueries({ queryKey: queryKeys.brandAssets });
    };
    window.addEventListener('redrec:auth-expired', handleAuthExpired);
    return () => window.removeEventListener('redrec:auth-expired', handleAuthExpired);
  }, [queryClient]);

  const loadSnapshot = useCallback(async (targetMonth) => {
    if (!authUser) return;
    await queryClient.invalidateQueries({
      queryKey: queryKeys.snapshot(targetMonth)
    });
  }, [authUser, queryClient]);

  useEffect(() => {
    if (!authUser || !snapshot) return;
    if (authUser.role !== 'member' && snapshot?.settings?.lang) {
      const savedLanguage = normalizeLanguage(snapshot.settings.lang);
      if (savedLanguage) {
        setLang(savedLanguage);
        localStorage.setItem('redrec-lang', savedLanguage);
      } else {
        console.warn(
          `Ignoring unsupported language setting "${snapshot.settings.lang}"; expected "ar" or "en".`
        );
      }
    }
    if (authUser.role !== 'member' && snapshot?.settings?.theme) {
      setTheme(snapshot.settings.theme);
    }
  }, [authUser, snapshot, setLang, setTheme]);

  useEffect(() => {
    if (brandAssetsQuery.isError) {
      console.error(
        'Unable to load RedRec brand assets:',
        brandAssetsQuery.error
      );
    }
  }, [brandAssetsQuery.isError, brandAssetsQuery.error]);

  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
  }, [lang]);

  useEffect(() => {
    if (theme === 'dark') document.documentElement.classList.add('dark');
    else document.documentElement.classList.remove('dark');
  }, [theme]);

  useEffect(() => {
    if (!authUser) {
      setAccent('red');
      return;
    }
    const savedAccent = localStorage.getItem(`redrec-accent:${authUser.id}`);
    setAccent(ACCENT_PALETTES.some((palette) => palette.id === savedAccent) ? savedAccent : 'red');
  }, [authUser?.id]);

  useEffect(() => {
    document.documentElement.dataset.accent = accent;
  }, [accent]);

  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const taskId = params.get('task');
    const taskType = params.get('notificationTaskType');
    if (
      !taskId ||
      !authUser ||
      location.pathname !== '/my-tasks' ||
      taskType
    ) return;

    openTaskDetails(taskId)
      .then(() => navigate('/my-tasks', { replace: true }))
      .catch(() => navigate('/my-tasks', { replace: true }));
  }, [authUser, location.pathname, location.search, navigate, openTaskDetails]);

  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const notificationTaskId = params.get('notificationTaskId');
    const notificationTaskType = params.get('notificationTaskType');
    if (!notificationTaskId || !notificationTaskType || !authUser) return;
    let active = true;
    const markAsRead = async () => {
      try {
        await window.redrecAPI.markTaskNotificationRead(
          notificationTaskId,
          notificationTaskType
        );
      } catch (error) {
        console.error('Unable to mark the opened task notification as read:', error);
        notify(t.notificationReadFailed);
      }
      if (!active) return;
      params.delete('notificationTaskId');
      params.delete('notificationTaskType');
      const query = params.toString();
      navigate(
        `${location.pathname}${query ? `?${query}` : ''}`,
        { replace: true }
      );
    };
    markAsRead();
    return () => {
      active = false;
    };
  }, [
    authUser,
    location.pathname,
    location.search,
    navigate,
    notify,
    t.notificationReadFailed
  ]);

  useEffect(() => {
    if (location.pathname !== '/tasks') return;
    const targetMonth = new URLSearchParams(location.search).get('month');
    if (/^\d{4}-(0[1-9]|1[0-2])$/.test(targetMonth || '')) {
      setMonth(targetMonth);
    }
  }, [location.pathname, location.search, setMonth]);

  const chooseAccent = (nextAccent) => {
    setAccent(nextAccent);
    if (authUser) localStorage.setItem(`redrec-accent:${authUser.id}`, nextAccent);
  };

  const renderAccentPicker = (placement = '', compact = false) => (
    <div className={`relative ${placement}`}>
      <button
        type="button"
        aria-label={t.accentColor}
        aria-expanded={accentPickerOpen}
        title={t.accentColor}
        onClick={() => setAccentPickerOpen((open) => !open)}
        className={`inline-flex items-center rounded-full border border-[#D3CCC7]/25 bg-black/5 text-xs font-bold hover:border-[#EF0606] dark:bg-white/5 ${
          compact ? 'h-7 w-7 justify-center p-0' : 'gap-1.5 px-2.5 py-1.5'
        }`}
      >
        <Palette className="h-3.5 w-3.5 text-[#EF0606]" />
        <span className={compact ? 'hidden' : 'hidden sm:inline lg:hidden'}>{t.accentColor}</span>
      </button>
      {accentPickerOpen && (
        <div
          dir={lang === 'ar' ? 'rtl' : 'ltr'}
          className="bento-card absolute end-0 top-full z-50 mt-2 w-52 rounded-2xl p-2 shadow-2xl"
        >
          <p className="px-2 py-1.5 text-[10px] font-bold uppercase tracking-wider opacity-55">
            {t.accentColor}
          </p>
          {ACCENT_PALETTES.map((palette) => (
            <button
              key={palette.id}
              type="button"
              onClick={() => {
                chooseAccent(palette.id);
                setAccentPickerOpen(false);
              }}
              className="flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-start text-xs font-semibold hover:bg-black/5 dark:hover:bg-white/10"
            >
              <span
                className="palette-swatch flex h-5 w-5 items-center justify-center rounded-full"
                style={{ backgroundColor: palette.color }}
              >
                {accent === palette.id && <Check className="h-3 w-3 text-white" />}
              </span>
              <span>{t[palette.labelKey]}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );

  const toggleLang = () => {
    const next = lang === 'ar' ? 'en' : 'ar';
    if (!isAdmin) {
      localStorage.setItem('redrec-lang', next);
      setLang(next);
      return;
    }
    return runAppAction('language', async () => {
      await window.redrecAPI.setSetting('lang', next);
      localStorage.setItem('redrec-lang', next);
      setLang(next);
    });
  };

  const toggleLoginLang = () => {
    const next = lang === 'ar' ? 'en' : 'ar';
    localStorage.setItem('redrec-lang', next);
    setLang(next);
  };

  const handleLogin = async (credentials) => {
    try {
      const result = await window.redrecAPI.login(credentials);
      queryClient.setQueryData(queryKeys.currentUser, result);
      queryClient.removeQueries({ queryKey: queryKeys.snapshot() });
      queryClient.removeQueries({ queryKey: queryKeys.brandAssets });
      setAuthUnavailable(false);
      navigate('/dashboard');
    } catch (error) {
      const unavailable = error?.status !== 401;
      setAuthUnavailable(unavailable);
      throw new Error(unavailable ? t.authUnavailable : t.loginFailed);
    }
  };

  const handleLogout = async () => {
    await window.redrecAPI.logout();
    queryClient.setQueryData(queryKeys.currentUser, null);
    queryClient.removeQueries({ queryKey: queryKeys.snapshot() });
    queryClient.removeQueries({ queryKey: queryKeys.brandAssets });
  };

  const toggleTheme = () => {
    const next = theme === 'dark' ? 'light' : 'dark';
    if (!isAdmin) {
      setTheme(next);
      return;
    }
    return runAppAction('theme', async () => {
      await window.redrecAPI.setSetting('theme', next);
      setTheme(next);
    });
  };

  const handleBackup = () => runAppAction('backup', async () => {
    const res = await window.redrecAPI.exportBackup();
    if (!res?.canceled) notify(t.backupSaved);
  });

  const handleExportClientPdf = (client) => runPdfAction(`client-pdf-${client.id}`, async () => {
    const tasks = (snapshot?.tasks || []).filter(
      (task) => Number(task.client_id) === Number(client.id)
    );
    const longTasks = (snapshot?.longTasks || []).filter(
      (task) => Number(task.client_id) === Number(client.id)
    );
    const html = buildClientStatementHtml({
      client,
      month,
      brandAssets,
      tasks,
      longTasks,
    });
    const clientFileName = client.name_ar || client.name_en || 'client';
    const safeName = clientFileName.replace(/[^a-zA-Z0-9\u0600-\u06FF-_ ]/g, '');
    const res = await window.redrecAPI.exportPdf({
      html,
      defaultFilename: `RedRec-كشف-حساب-${safeName}-${month}.pdf`
    });
    if (!res?.canceled) notify(t.pdfSaved);
  });

  const handleExportEmployeeSalaryPdf = (employee) => {
    if (!employee) return;
    return runPdfAction(`employee-salary-pdf-${employee.id}`, async () => {
      const html = buildEmployeeSalaryStatementHtml({
        employee,
        month,
        tasks: (snapshot?.tasks || []).filter(
          (task) => Number(task.employee_id) === Number(employee.id)
        ),
        longTasks: (snapshot?.longTasks || []).filter(
          (task) => Number(task.employee_id) === Number(employee.id)
        ),
        brandAssets
      });
      const employeeName = employee.name_ar || employee.name_en || 'employee';
      const safeName = employeeName.replace(/[^a-zA-Z0-9\u0600-\u06FF-_ ]/g, '');
      const res = await window.redrecAPI.exportPdf({
        html,
        defaultFilename: `RedRec-كشف-راتب-${safeName}-${month}.pdf`
      });
      if (!res?.canceled) notify(t.pdfSaved);
    });
  };

  if (!authReady) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#000000] text-[#EFEEE8]">
        <LoadingSpinner className="text-[#EF0606]" />
      </div>
    );
  }

  if (!authUser) {
    return (
      <LoginPage
        t={t}
        authUnavailable={authUnavailable}
        onLogin={handleLogin}
        onToggleLanguage={toggleLoginLang}
      />
    );
  }

  if (!snapshot) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#000000] text-[#EFEEE8]">
        <div className="flex flex-col items-center gap-4">
          {brandAssets.markDark && <img src={brandAssets.markDark} alt="RedRec" className="h-16 w-16 rounded-2xl" />}
          {connectionError ? (
            <>
              <p className="text-sm font-bold">Unable to connect to the backend</p>
              <p className="max-w-md text-center text-xs opacity-70">{connectionError}</p>
              <p className="max-w-md text-center text-xs opacity-70">
                Check that the MySQL server is reachable and DATABASE_* settings are configured for the backend environment.
              </p>
              <button
                type="button"
                disabled={snapshotLoading}
                onClick={() => loadSnapshot(month)}
                className="inline-flex items-center gap-2 rounded-full bg-[#EF0606] px-4 py-2 text-xs font-bold text-white disabled:opacity-60"
              >
                {snapshotLoading && <LoadingSpinner />}
                Retry
              </button>
            </>
          ) : (
            <div className="h-1.5 w-32 overflow-hidden rounded-full bg-white/10">
              <div className="h-full w-1/2 animate-pulse rounded-full bg-[#EF0606]" />
            </div>
          )}
        </div>
      </div>
    );
  }

  const navItems = APP_ROUTES
    .filter((route) => !route.adminOnly || isAdmin)
    .map((route) => ({
      ...route,
      label: t[route.labelKey]
    }));

  const pageProps = {
    dashboard: {
      snapshot, t, lang, isAdmin, viewerEmployeeId: authUser.employee?.id,
      onNavigate: navigateToTab,
      onOpenPaymentModal: (client) => setPaymentModal({ open: true, client }),
      onOpenClientModal: (data) => setClientModal({ open: true, data }),
      onOpenTaskModal: (data) => setTaskModal({ open: true, data })
    },
    clients: {
      snapshot, t, lang, isAdmin, searchQuery,
      onOpenClientModal: (data) => setClientModal({ open: true, data }),
      onOpenTaskModal: (data) => setTaskModal({ open: true, data }),
      onDeleteClient: (id) => deleteClientMutation.mutateAsync(id),
      onUploadLogo: (clientId) =>
        uploadClientPhotoMutation.mutateAsync(clientId),
      onRemoveLogo: (clientId) =>
        removeClientPhotoMutation.mutateAsync(clientId),
      onUpdateProgress: (clientId, targetMonth, field, value) =>
        updateClientProgressMutation.mutateAsync({
          clientId, targetMonth, field, value
        }),
      onProgressSaved: () => loadSnapshot(month),
      onOpenPaymentModal: (client) => setPaymentModal({ open: true, client }),
      onOpenHistoryModal: (client) => setHistoryModal({ open: true, client }),
      onExportClientPdf: handleExportClientPdf,
      pendingPdfAction
    },
    team: {
      snapshot, t, lang, isAdmin, viewerEmployeeId: authUser.employee?.id,
      searchQuery,
      onOpenEmployeeModal: (data) => setEmployeeModal({ open: true, data }),
      onOpenSalaryModal: (employee) => setSalaryModal({ open: true, employee }),
      onExportSalaryStatement: handleExportEmployeeSalaryPdf,
      salaryPdfPendingId: pendingPdfAction,
      onDeleteEmployee: (id) => deleteEmployeeMutation.mutateAsync(id),
      onOpenTaskModal: (data) => {
        navigate('/tasks');
        setTaskModal({ open: true, data });
      },
      onOpenLongTaskModal: (data) => {
        navigate('/tasks');
        openLongTaskModal(data);
      }
    },
    tasks: {
      snapshot, t, lang, month, isAdmin, searchQuery,
      onOpenTaskModal: (data) => setTaskModal({ open: true, data }),
      onOpenLongTaskModal: openLongTaskModal,
      onOpenRedRecMonthlyTaskModal: openRedRecMonthlyTaskModal,
      onQuickStatusChange: (task, status) =>
        saveTaskMutation.mutateAsync({ ...task, status }),
      onDeleteLongTask: (taskId) =>
        deleteLongTaskMutation.mutateAsync(taskId),
      onDeleteTask: (taskId) => deleteTaskMutation.mutateAsync(taskId),
      onDeleteRedRecMonthlyTask: (taskId) =>
        deleteMonthlyTaskMutation.mutateAsync(taskId)
    },
    myTasks: {
      snapshot, employeeId: authUser.employee?.id, t, lang, month,
      onOpenTaskModal: (data) => setTaskModal({ open: true, data }),
      onOpenLongTaskModal: openLongTaskModal
    },
    profile: {
      user: authUser, employee: currentEmployee,
      tasks: snapshot.tasks, longTasks: snapshot.longTasks, month, t, lang,
      onExportSalaryStatement: () =>
        handleExportEmployeeSalaryPdf(currentEmployee),
      salaryPdfPending:
        pendingPdfAction === `employee-salary-pdf-${currentEmployee?.id}`,
      onUploadPhoto: async () => {
        const employeeId = authUser.employee?.id;
        if (!employeeId) return;
        const url = await uploadEmployeePhotoMutation.mutateAsync(employeeId);
        if (url) notify(t.photoUpdated);
      },
      onRemovePhoto: async () => {
        const employeeId = authUser.employee?.id;
        if (!employeeId) return;
        await removeEmployeePhotoMutation.mutateAsync(employeeId);
        notify(t.photoRemoved);
      },
      onUpdatePhone: async (phone) => {
        try {
          await updateEmployeePhoneMutation.mutateAsync(phone);
        } catch (phoneError) {
          if (isInvalidEgyptianPhoneError(phoneError)) {
            notify(t.invalidEgyptianPhone);
            return false;
          }
          throw phoneError;
        }
        notify(t.phoneUpdated);
        return true;
      },
      onChangePassword: async (currentPassword, newPassword) => {
        try {
          return await window.redrecAPI.changeOwnPassword(
            currentPassword,
            newPassword
          );
        } catch (passwordError) {
          if (passwordError?.status === 400) {
            throw new Error(t.currentPasswordIncorrect);
          }
          throw passwordError;
        }
      },
      pushNotifications,
      onLogout: handleLogout
    },
    targets: {
      user: authUser, t, lang, month,
      employees: snapshot.employees,
      onNotify: notify,
      onClientsChanged: () => loadSnapshot(month)
    },
    accounts: {
      user: authUser, t, lang, month,
      employees: snapshot.employees,
      initialWorkCategories: workCategories,
      onNotify: notify,
      onAccountsChanged: () => loadSnapshot(month)
    }
  };

  return (
    <div className="app-shell relative min-h-screen overflow-x-hidden">
      {/* Ambient RedRec Top Glow */}
      <div className="ambient-red-glow pointer-events-none fixed inset-0" />

      <div
        dir={lang === 'ar' ? 'rtl' : 'ltr'}
        className="relative z-10 mx-auto flex max-w-[1680px] gap-5 px-4 py-4 sm:px-7 lg:min-h-screen"
      >
        <aside
          dir={lang === 'ar' ? 'rtl' : 'ltr'}
          className="sidebar-glass sticky top-4 hidden h-[calc(100vh-2rem)] w-64 shrink-0 flex-col p-4 lg:flex"
        >
          <div className="mb-8 flex items-center gap-3 px-2 pt-2">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-black p-1">
              <img
                src={theme === 'dark' ? '/assets/brand/mark-dark.jpg' : '/assets/brand/mark-white.png'}
                alt="RedRec"
                className="h-full w-full object-contain"
              />
            </div>
            <div className="min-w-0">
              <p className={`truncate text-base font-black tracking-tight ${theme === 'dark' ? 'text-[#EFEEE8]' : 'text-black'}`}>
                RedRec
              </p>
              <p className={`truncate text-[10px] font-semibold opacity-60 ${theme === 'dark' ? 'text-[#EFEEE8]' : 'text-black'}`}>
                {t.appSubtitle}
              </p>
            </div>
          </div>

          <div className="mb-2 flex items-center justify-between gap-2 px-2">
            <p className="sidebar-workspace-label text-[10px] font-bold uppercase tracking-[0.18em] text-white/40">
              {t.workspace}
            </p>
            {renderAccentPicker('hidden lg:block')}
          </div>
          <nav className="flex-1 space-y-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.id}
                  to={`/${item.path}`}
                  end
                  className="app-nav-item flex w-full items-center gap-3 rounded-xl px-3 py-3 text-start text-sm font-bold"
                >
                  <Icon className="h-[18px] w-[18px] shrink-0" />
                  <span className="truncate">{item.label}</span>
                </NavLink>
              );
            })}
          </nav>

          <div className="sidebar-user-card mt-4 rounded-2xl border border-white/10 bg-white/[0.06] p-3">
            <div className="flex min-w-0 items-center gap-2.5">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-full bg-white/10 text-xs font-black text-white">
                {(currentEmployee?.photo_url || authUser.employee?.photo_url) ? (
                  <img
                    src={currentEmployee?.photo_url || authUser.employee.photo_url}
                    alt={currentUserDisplayName || authUser.username}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  (currentUserDisplayName || authUser.username).slice(0, 2)
                )}
              </div>
              <div className="min-w-0">
                <p className="truncate text-xs font-bold text-white">{currentUserDisplayName}</p>
                <p className="truncate text-[10px] text-white/55" dir="ltr">
                  {authUser.role === 'owner' ? t.ownerRole : authUser.role === 'admin' ? t.adminRole : t.memberRole}
                </p>
              </div>
            </div>
          </div>
        </aside>

        <div className="min-w-0 flex-1">
        {/* Top Glass Header */}
        <header className="toolbar-glass mb-4 grid grid-cols-1 items-center gap-2 rounded-[22px] px-3 py-2.5 sm:px-4 lg:mb-6 lg:flex lg:flex-wrap lg:justify-between lg:gap-4 lg:px-5 lg:py-3.5">
          <div className="flex min-w-0 items-center gap-2 lg:hidden">
            <div className="h-7 w-7 shrink-0 rounded-lg bg-black p-0.5">
              <img
                src={brandAssets.markWhite || '/assets/brand/mark-white.png'}
                alt="RedRec"
                className="h-full w-full object-contain"
              />
            </div>
            <div className="relative min-w-0 flex-1">
              <Search className="pointer-events-none absolute top-1/2 h-3.5 w-3.5 -translate-y-1/2 opacity-50 ltr:left-3 rtl:right-3" />
              <input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={t.searchPlaceholder}
                className="h-8 w-full rounded-full border border-[#D3CCC7]/25 bg-black/5 py-1 text-xs outline-none focus:border-[#EF0606] dark:bg-white/5 ltr:pl-8 ltr:pr-3 rtl:pr-8 rtl:pl-3"
              />
            </div>
          </div>
          <div className="hidden items-center gap-3.5 lg:flex">
            {theme === 'dark' && brandAssets.wordmarkDark ? (
              <div className="flex items-center gap-3">
                <div className="h-11 w-36 overflow-hidden rounded-xl bg-black">
                  <img
                    src={brandAssets.wordmarkDark}
                    alt="RedRec"
                    className="h-full w-full scale-115 object-cover object-center"
                  />
                </div>
                <span className="hidden text-xs font-bold opacity-60 md:inline">{t.appSubtitle}</span>
              </div>
            ) : brandAssets.markWhite ? (
              <div className="flex items-center gap-2.5">
                <div className="h-8 w-8 rounded-lg bg-black p-1">
                  <img src={brandAssets.markWhite} alt="RedRec" className="h-full w-full object-contain" />
                </div>
                <div>
                  <div className="text-base font-black tracking-tight">RedRec</div>
                  <div className="text-[10px] font-semibold opacity-60">{t.appSubtitle}</div>
                </div>
              </div>
            ) : (
              <div className="text-lg font-black">{t.appName}</div>
            )}
          </div>

          {/* Search & Month & Controls */}
          <div className="flex w-full flex-nowrap items-center justify-between gap-1 lg:w-auto lg:flex-wrap lg:justify-start lg:gap-2.5">
            <div className="relative hidden lg:block">
              <Search className="pointer-events-none absolute top-1/2 h-3.5 w-3.5 -translate-y-1/2 opacity-50 ltr:left-3 rtl:right-3" />
              <input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={t.searchPlaceholder}
                className="w-52 rounded-full border border-[#D3CCC7]/25 bg-black/5 py-1.5 text-xs outline-none focus:border-[#EF0606] dark:bg-white/5 sm:w-64 ltr:pl-8 ltr:pr-3 rtl:pr-8 rtl:pl-3"
              />
            </div>

            {/* Month Switcher */}
            <div className="inline-flex shrink-0 items-center gap-1 rounded-full border border-[#D3CCC7]/25 bg-black/5 px-1.5 py-1 dark:bg-white/5">
              <button
                type="button"
                disabled={snapshotLoading}
                onClick={() => setMonth((m) => shiftMonth(m, -1))}
                className="rounded-full p-1 hover:bg-black/10 dark:hover:bg-white/10 disabled:opacity-50 cursor-pointer"
              >
                {lang === 'ar' ? <ChevronRight className="h-3.5 w-3.5" /> : <ChevronLeft className="h-3.5 w-3.5" />}
              </button>
              <span className="inline-flex items-center gap-1 px-1 text-xs font-bold">
                <span className="sm:hidden">{formatMonthLabel(month, lang, true)}</span>
                <span className="hidden sm:inline">{formatMonthLabel(month, lang)}</span>
                {snapshotLoading && <LoadingSpinner className="text-[#EF0606]" />}
              </span>
              <button
                type="button"
                disabled={snapshotLoading}
                onClick={() => setMonth((m) => shiftMonth(m, 1))}
                className="rounded-full p-1 hover:bg-black/10 dark:hover:bg-white/10 disabled:opacity-50 cursor-pointer"
              >
                {lang === 'ar' ? <ChevronLeft className="h-3.5 w-3.5" /> : <ChevronRight className="h-3.5 w-3.5" />}
              </button>
            </div>

            {/* Language Toggle */}
            <button
              type="button"
              disabled={pendingAppAction !== null}
              onClick={toggleLang}
              aria-label={t.langSwitch}
              title={t.langSwitch}
              className="inline-flex h-7 w-7 shrink-0 items-center justify-center gap-1.5 rounded-full border border-[#D3CCC7]/25 bg-black/5 p-0 text-xs font-extrabold hover:border-[#EF0606] dark:bg-white/5 disabled:opacity-60 cursor-pointer lg:h-auto lg:w-auto lg:px-3 lg:py-1.5"
            >
              {pendingAppAction === 'language' ? (
                <LoadingSpinner className="text-[#EF0606]" />
              ) : (
                <Languages className="h-3.5 w-3.5 text-[#EF0606]" />
              )}
              <span className="hidden lg:inline">{t.langSwitch}</span>
            </button>

            <div className="shrink-0">
              <TaskNotificationBell
                notifications={taskNotificationItems}
                unreadCount={taskNotifications.unreadCount}
                onMarkAllRead={taskNotifications.markAllRead}
                onMarkNotificationRead={taskNotifications.markNotificationRead}
                onOpenNotification={openTaskNotification}
                t={t}
              />
            </div>

            {renderAccentPicker('lg:hidden', true)}

            {/* Theme Toggle */}
            <button
              type="button"
              disabled={pendingAppAction !== null}
              onClick={toggleTheme}
              title={theme === 'dark' ? t.lightMode : t.darkMode}
              className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-[#D3CCC7]/25 bg-black/5 p-0 hover:border-[#EF0606] dark:bg-white/5 disabled:opacity-60 cursor-pointer"
            >
              {pendingAppAction === 'theme' ? (
                <LoadingSpinner />
              ) : theme === 'dark' ? (
                <Sun className="h-4 w-4 text-amber-400" />
              ) : (
                <Moon className="h-4 w-4" />
              )}
            </button>
            <button
              type="button"
              disabled={pendingAppAction !== null}
              onClick={() => runAppAction('logout', handleLogout)}
              aria-label={t.logout}
              title={t.logout}
              className="inline-flex h-7 w-7 shrink-0 items-center justify-center gap-2 rounded-full border border-[#D3CCC7]/25 bg-black/5 p-0 text-xs font-extrabold hover:border-[#EF0606] dark:bg-white/5 disabled:opacity-60 cursor-pointer lg:h-auto lg:w-auto lg:gap-2 lg:px-3 lg:py-1.5"
            >
              {pendingAppAction === 'logout' ? (
                <LoadingSpinner className="text-[#EF0606]" />
              ) : (
                <LogOut className="h-3.5 w-3.5 text-[#EF0606]" />
              )}
              <span className="hidden lg:inline">{t.logout}</span>
            </button>
          </div>
        </header>

        {appActionError && (
          <p role="alert" className="mb-3 text-end text-xs text-[#EF0606]">
            {appActionError}
          </p>
        )}
        {pdfActionError && (
          <p role="alert" className="mb-3 text-end text-xs text-[#EF0606]">
            {pdfActionError}
          </p>
        )}

        <main>
          <Outlet context={pageProps} />
        </main>
        </div>
      </div>

      {/* Floating Pill Dock Navigation (Inspired by Vela & Fitness Shots) */}
      <nav className="fixed bottom-4 left-1/2 z-40 -translate-x-1/2 lg:hidden">
        <div className="floating-dock flex items-center gap-1.5 rounded-full p-2">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.id}
                to={`/${item.path}`}
                end
                className={({ isActive }) =>
                  `workspace-mobile-nav-item inline-flex items-center gap-1.5 rounded-full px-2.5 py-2.5 text-xs font-extrabold transition cursor-pointer sm:gap-2 sm:px-4 ${
                    isActive
                    ? 'bg-[#EF0606] text-white shadow-[0_8px_24px_-4px_rgba(239,6,6,0.75)]'
                    : 'text-[#EFEEE8]/75 hover:bg-white/10 hover:text-[#EFEEE8]'
                  }`
                }
              >
                <Icon className="h-4 w-4" />
                <span className="hidden sm:inline">{item.label}</span>
              </NavLink>
            );
          })}
        </div>
      </nav>

      {/* Toast */}
      {toast && (
        <div className="fixed top-6 left-1/2 z-50 -translate-x-1/2 rounded-full bg-[#EF0606] px-5 py-2.5 text-xs font-extrabold text-white shadow-xl">
          {toast}
        </div>
      )}

      {/* Modals */}
      {clientModal.open && (
        <ClientModal
          initial={clientModal.data}
          t={t}
          lang={lang}
          onClose={() => setClientModal({ open: false, data: null })}
          onUploadPhoto={(file) => window.redrecAPI.uploadPendingPhoto('clients', file)}
          onDeletePendingPhoto={(url) =>
            window.redrecAPI.deletePendingPhoto('clients', url)
          }
          onSave={async (payload) => {
            try {
              await saveClientMutation.mutateAsync({ payload, targetMonth: month });
            } catch (saveError) {
              if (isInvalidEgyptianPhoneError(saveError) && payload.phone?.trim()) {
                notify(t.invalidEgyptianPhone);
                return;
              }
              throw saveError;
            }
            setClientModal({ open: false, data: null });
          }}
        />
      )}

      {paymentModal.open && (
        <PaymentModal
          clients={snapshot.clients}
          initialClient={paymentModal.client}
          month={month}
          t={t}
          lang={lang}
          onClose={() => setPaymentModal({ open: false, client: null })}
          onSave={async (payload) => {
            await addPaymentMutation.mutateAsync(payload);
            setPaymentModal({ open: false, client: null });
          }}
        />
      )}

      {historyModal.open && historyModal.client && (
        <PaymentHistoryModal
          client={
            snapshot.clients.find((c) => c.id === historyModal.client.id) || historyModal.client
          }
          t={t}
          lang={lang}
          onClose={() => setHistoryModal({ open: false, client: null })}
          onDeletePayment={(pid) => deletePaymentMutation.mutateAsync(pid)}
        />
      )}

      {employeeModal.open && (
        <EmployeeModal
          initial={employeeModal.data}
          t={t}
          lang={lang}
          workCategories={workCategories}
          onClose={() => setEmployeeModal({ open: false, data: null })}
          onUploadPhoto={(file) => window.redrecAPI.uploadPendingPhoto('employees', file)}
          onDeletePendingPhoto={(url) =>
            window.redrecAPI.deletePendingPhoto('employees', url)
          }
          onSave={async (payload) => {
            try {
              await saveEmployeeMutation.mutateAsync({
                payload, targetMonth: month
              });
            } catch (saveError) {
              if (isInvalidEgyptianPhoneError(saveError) && payload.phone?.trim()) {
                notify(t.invalidEgyptianPhone);
                return;
              }
              throw saveError;
            }
            setEmployeeModal({ open: false, data: null });
          }}
        />
      )}

      {salaryModal.open && salaryModal.employee && (
        <SalaryModal
          employee={salaryModal.employee}
          month={month}
          t={t}
          lang={lang}
          onClose={() => setSalaryModal({ open: false, employee: null })}
          onSave={async (payload) => {
            await updateSalaryMutation.mutateAsync(payload);
            setSalaryModal({ open: false, employee: null });
          }}
        />
      )}

      {taskModal.open && (
        <TaskModal
          initial={taskModal.data}
          readOnly={authUser.role === 'member'}
          clients={snapshot.clients}
          employees={snapshot.employees}
          tasks={snapshot.tasks}
          longTasks={snapshot.longTasks}
          month={month}
          t={t}
          lang={lang}
          onClose={() => setTaskModal({ open: false, data: null })}
          onSave={async (payload) => {
            await saveTaskMutation.mutateAsync(payload);
            setTaskModal({ open: false, data: null });
          }}
        />
      )}

      {longTaskModal.open && (
        <LongTaskModal
          initial={longTaskModal.data}
          clients={snapshot.clients}
          employees={snapshot.employees}
          tasks={snapshot.tasks}
          longTasks={snapshot.longTasks}
          month={month}
          t={t}
          lang={lang}
          readOnly={authUser.role === 'member'}
          onClose={() => setLongTaskModal({ open: false, data: null })}
          onSave={async (payload) => {
            await saveLongTaskMutation.mutateAsync(payload);
            setLongTaskModal({ open: false, data: null });
          }}
        />
      )}

      {redRecMonthlyTaskModal.open && (
        <RedRecMonthlyTaskModal
          initial={redRecMonthlyTaskModal.data}
          readOnly={Boolean(redRecMonthlyTaskModal.data?.readOnly)}
          month={month}
          t={t}
          lang={lang}
          onClose={() => setRedRecMonthlyTaskModal({ open: false, data: null })}
          onSave={async (payload) => {
            await saveMonthlyTaskMutation.mutateAsync(payload);
            setRedRecMonthlyTaskModal({ open: false, data: null });
          }}
        />
      )}
    </div>
  );
}
