import React, { useEffect, useState, useCallback } from 'react';
import {
  LayoutDashboard,
  Briefcase,
  Users,
  KanbanSquare,
  Search,
  Sun,
  Moon,
  Languages,
  Palette,
  Check,
  ChevronLeft,
  ChevronRight,
  ShieldCheck,
  CheckCircle2,
  UserRound,
  LogOut,
  Target
} from 'lucide-react';
import { Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { TRANSLATIONS, formatMonthLabel } from './i18n';
import { ACCENT_PALETTES } from './accentPalettes';
import { DashboardView } from './components/DashboardView';
import { ClientsView } from './components/ClientsView';
import { TeamView } from './components/TeamView';
import { TasksView } from './components/TasksView';
import {
  ClientModal,
  PaymentModal,
  PaymentHistoryModal,
  EmployeeModal,
  SalaryModal,
  TaskModal,
  LongTaskModal,
  RedRecMonthlyTaskModal
} from './components/Modals';
import {
  buildClientStatementHtml,
  buildEmployeeSalaryStatementHtml
} from './utils/pdfTemplates';
import { LoadingSpinner } from './components/LoadingSpinner';
import { AdminAccountsPage, LoginScreen } from './components/AuthViews';
import { ProfileView } from './components/ProfileView';
import { TargetClientsView } from './components/TargetClientsView';
import { MyTasksView } from './components/MyTasksView';
import { useApiAction } from './hooks/useApiAction';
import { usePushNotifications } from './hooks/usePushNotifications';
import { useTaskNotifications } from './hooks/useTaskNotifications';
import { TaskNotificationBell } from './components/TaskNotificationBell';
import { isInvalidEgyptianPhoneError } from './utils/phoneErrors';

function getCurrentMonth() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
}

function normalizeLanguage(value) {
  return value === 'ar' || value === 'en' ? value : null;
}

function shiftMonth(ym, delta) {
  const [y, m] = ym.split('-').map(Number);
  const d = new Date(y, m - 1 + delta, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

const TAB_ROUTES = {
  dashboard: '/dashboard',
  clients: '/clients',
  team: '/team',
  tasks: '/tasks',
  myTasks: '/my-tasks',
  targets: '/targets',
  profile: '/profile',
  accounts: '/accounts'
};

const PATH_TABS = Object.fromEntries(
  Object.entries(TAB_ROUTES).map(([tab, route]) => [route, tab])
);

export default function App() {
  const location = useLocation();
  const navigate = useNavigate();
  const activeTab = PATH_TABS[location.pathname] || 'dashboard';
  const [month, setMonth] = useState(getCurrentMonth);
  const [lang, setLang] = useState(() => normalizeLanguage(localStorage.getItem('redrec-lang')) || 'ar');
  const [theme, setTheme] = useState('dark');
  const [accent, setAccent] = useState('red');
  const [accentPickerOpen, setAccentPickerOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [snapshot, setSnapshot] = useState(null);
  const [brandAssets, setBrandAssets] = useState({});
  const [connectionError, setConnectionError] = useState('');
  const [toast, setToast] = useState('');
  const [snapshotLoading, setSnapshotLoading] = useState(false);
  const [authUser, setAuthUser] = useState(null);
  const pushNotifications = usePushNotifications(authUser);
  const taskNotifications = useTaskNotifications(authUser);
  const currentEmployee = snapshot?.employees?.find(
    (employee) => String(employee.id) === String(authUser?.employee?.id)
  );
  const currentUserDisplayName = lang === 'ar'
    ? currentEmployee?.name_ar || authUser?.displayName || authUser?.username
    : currentEmployee?.name_en || authUser?.username;
  const workCategories = snapshot?.work_categories || [];
  const [authReady, setAuthReady] = useState(false);
  const [authUnavailable, setAuthUnavailable] = useState(false);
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
  const navigateToTab = useCallback((tab) => {
    const route = TAB_ROUTES[tab];
    if (route) navigate(route);
  }, [navigate]);

  // Modal states
  const [clientModal, setClientModal] = useState({ open: false, data: null });
  const [paymentModal, setPaymentModal] = useState({ open: false, client: null });
  const [historyModal, setHistoryModal] = useState({ open: false, client: null });
  const [employeeModal, setEmployeeModal] = useState({ open: false, data: null });
  const [salaryModal, setSalaryModal] = useState({ open: false, employee: null });
  const [taskModal, setTaskModal] = useState({ open: false, data: null });
  const [longTaskModal, setLongTaskModal] = useState({ open: false, data: null });
  const [redRecMonthlyTaskModal, setRedRecMonthlyTaskModal] = useState({ open: false, data: null });

  const t = TRANSLATIONS[lang] || TRANSLATIONS.ar;
  const isAdmin = authUser?.role === 'admin' || authUser?.role === 'owner';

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
    openTaskDetails(notification.taskId).catch(() => {
      navigate('/my-tasks');
    });
  }, [navigate, openTaskDetails]);

  useEffect(() => {
    let active = true;
    localStorage.removeItem('redrec-access-token');
    window.redrecAPI.getCurrentUser()
      .then((user) => {
        if (active) setAuthUser(user);
      })
      .catch((error) => {
        if (error?.status !== 401 && active) setAuthUnavailable(true);
      })
      .finally(() => {
        if (active) setAuthReady(true);
      });

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const handleAuthExpired = () => {
      setAuthUser(null);
      setSnapshot(null);
    };
    window.addEventListener('redrec:auth-expired', handleAuthExpired);
    return () => window.removeEventListener('redrec:auth-expired', handleAuthExpired);
  }, []);

  const loadSnapshot = useCallback(async (targetMonth) => {
    if (!authUser) return;
    if (!window.redrecAPI) {
      setConnectionError('The backend API is unavailable.');
      return;
    }
    setSnapshotLoading(true);
    try {
      const data = await window.redrecAPI.getSnapshot(targetMonth);
      setSnapshot(data);
      setConnectionError('');
      if (authUser.role !== 'member' && data?.settings?.lang) {
        const savedLanguage = normalizeLanguage(data.settings.lang);
        if (savedLanguage) {
          setLang(savedLanguage);
          localStorage.setItem('redrec-lang', savedLanguage);
        } else {
          console.warn(
            `Ignoring unsupported language setting "${data.settings.lang}"; expected "ar" or "en".`
          );
        }
      }
      if (authUser.role !== 'member' && data?.settings?.theme) {
        setTheme(data.settings.theme);
      }
    } catch (error) {
      setConnectionError(error instanceof Error ? error.message : String(error));
    } finally {
      setSnapshotLoading(false);
    }
  }, [authUser]);

  useEffect(() => {
    if (!authUser) return;
    loadSnapshot(month);
    if (window.redrecAPI?.getBrandAssets) {
      window.redrecAPI.getBrandAssets().then(setBrandAssets).catch((error) => {
        console.error('Unable to load RedRec brand assets:', error);
      });
    }
  }, [month, loadSnapshot, authUser]);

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
    const taskId = new URLSearchParams(location.search).get('task');
    if (!taskId || !authUser) return;

    openTaskDetails(taskId)
      .then(() => navigate('/my-tasks', { replace: true }))
      .catch(() => navigate('/my-tasks', { replace: true }));
  }, [authUser, location.search, navigate, openTaskDetails]);

  const chooseAccent = (nextAccent) => {
    setAccent(nextAccent);
    if (authUser) localStorage.setItem(`redrec-accent:${authUser.id}`, nextAccent);
  };

  const renderAccentPicker = (placement = '') => (
    <div className={`relative ${placement}`}>
      <button
        type="button"
        aria-label={t.accentColor}
        aria-expanded={accentPickerOpen}
        title={t.accentColor}
        onClick={() => setAccentPickerOpen((open) => !open)}
        className="inline-flex items-center gap-1.5 rounded-full border border-[#D3CCC7]/25 bg-black/5 px-2.5 py-1.5 text-xs font-bold hover:border-[#EF0606] dark:bg-white/5"
      >
        <Palette className="h-3.5 w-3.5 text-[#EF0606]" />
        <span className="hidden sm:inline lg:hidden">{t.accentColor}</span>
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
      setSnapshot(null);
      setAuthUser(result);
      setAuthReady(true);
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
    setAuthUser(null);
    setSnapshot(null);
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
    const html = buildClientStatementHtml({ client, month, brandAssets });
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
      <LoginScreen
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
                Check that MongoDB is running and MONGODB_URI is configured in backend/.env.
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

  const navItems = [
    { id: 'dashboard', label: t.navDashboard, icon: LayoutDashboard },
    { id: 'clients', label: t.navClients, icon: Briefcase },
    { id: 'team', label: t.navTeam, icon: Users },
    { id: 'tasks', label: t.navTasks, icon: KanbanSquare },
    { id: 'myTasks', label: t.navMyTasks, icon: CheckCircle2 },
    { id: 'targets', label: t.navTargets, icon: Target },
    { id: 'profile', label: t.navProfile, icon: UserRound },
    ...(isAdmin ? [{ id: 'accounts', label: t.navAccounts, icon: ShieldCheck }] : [])
  ];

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
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => navigateToTab(item.id)}
                  aria-current={isActive ? 'page' : undefined}
                  className="app-nav-item flex w-full items-center gap-3 rounded-xl px-3 py-3 text-start text-sm font-bold"
                >
                  <Icon className="h-[18px] w-[18px] shrink-0" />
                  <span className="truncate">{item.label}</span>
                </button>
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
        <header className="toolbar-glass mb-6 flex flex-wrap items-center justify-between gap-4 rounded-[22px] px-4 py-3.5 sm:px-5">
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
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 h-3.5 w-3.5 -translate-y-1/2 opacity-50 ltr:left-3 rtl:right-3" />
              <input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={t.searchPlaceholder}
                className="w-52 rounded-full border border-[#D3CCC7]/25 bg-black/5 py-1.5 text-xs outline-none focus:border-[#EF0606] dark:bg-white/5 sm:w-64 ltr:pl-8 ltr:pr-3 rtl:pr-8 rtl:pl-3"
              />
            </div>

            {/* Month Switcher */}
            <div className="inline-flex items-center gap-1 rounded-full border border-[#D3CCC7]/25 bg-black/5 px-2 py-1 dark:bg-white/5">
              <button
                type="button"
                disabled={snapshotLoading}
                onClick={() => setMonth((m) => shiftMonth(m, -1))}
                className="rounded-full p-1 hover:bg-black/10 dark:hover:bg-white/10 disabled:opacity-50 cursor-pointer"
              >
                {lang === 'ar' ? <ChevronRight className="h-3.5 w-3.5" /> : <ChevronLeft className="h-3.5 w-3.5" />}
              </button>
              <span className="inline-flex items-center gap-2 px-2 text-xs font-bold">
                {formatMonthLabel(month, lang)}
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
              className="inline-flex items-center gap-1.5 rounded-full border border-[#D3CCC7]/25 bg-black/5 px-3 py-1.5 text-xs font-extrabold hover:border-[#EF0606] dark:bg-white/5 disabled:opacity-60 cursor-pointer"
            >
              {pendingAppAction === 'language' ? (
                <LoadingSpinner className="text-[#EF0606]" />
              ) : (
                <Languages className="h-3.5 w-3.5 text-[#EF0606]" />
              )}
              <span>{t.langSwitch}</span>
            </button>

            <TaskNotificationBell
              notifications={taskNotifications.notifications}
              unreadCount={taskNotifications.unreadCount}
              onMarkNotificationRead={taskNotifications.markNotificationRead}
              onOpenNotification={openTaskNotification}
              t={t}
            />

            {renderAccentPicker('lg:hidden')}

            {/* Theme Toggle */}
            <button
              type="button"
              disabled={pendingAppAction !== null}
              onClick={toggleTheme}
              title={theme === 'dark' ? t.lightMode : t.darkMode}
              className="inline-flex items-center justify-center rounded-full border border-[#D3CCC7]/25 bg-black/5 p-2 hover:border-[#EF0606] dark:bg-white/5 disabled:opacity-60 cursor-pointer"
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
              className="inline-flex items-center gap-2 rounded-full border border-[#D3CCC7]/25 bg-black/5 px-3 py-1.5 text-xs font-extrabold hover:border-[#EF0606] dark:bg-white/5 disabled:opacity-60 cursor-pointer"
            >
              {pendingAppAction === 'logout' ? (
                <LoadingSpinner className="text-[#EF0606]" />
              ) : (
                <LogOut className="h-3.5 w-3.5 text-[#EF0606]" />
              )}
              <span className="hidden sm:inline">{t.logout}</span>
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

        {/* Active View */}
        <main>
          <Routes>
            <Route path="/" element={<Navigate to="/dashboard" replace />} />
            <Route
              path="/dashboard"
              element={
                <DashboardView
                  snapshot={snapshot}
                  t={t}
                  lang={lang}
                  isAdmin={isAdmin}
                  viewerEmployeeId={authUser.employee?.id}
                  onNavigate={navigateToTab}
                  onOpenPaymentModal={(client) =>
                    setPaymentModal({ open: true, client })
                  }
                  onOpenClientModal={(data) =>
                    setClientModal({ open: true, data })
                  }
                  onOpenTaskModal={(data) =>
                    setTaskModal({ open: true, data })
                  }
                />
              }
            />
            <Route
              path="/clients"
              element={
                <ClientsView
                  snapshot={snapshot}
                  t={t}
                  lang={lang}
                  isAdmin={isAdmin}
                  searchQuery={searchQuery}
                  onOpenClientModal={(data) =>
                    setClientModal({ open: true, data })
                  }
                  onDeleteClient={async (id) => {
                    await window.redrecAPI.deleteClient(id);
                    await loadSnapshot(month);
                  }}
                  onUploadLogo={async (clientId) => {
                    const url =
                      await window.redrecAPI.uploadPhoto('clients', clientId);
                    if (url) await loadSnapshot(month);
                  }}
                  onRemoveLogo={async (clientId) => {
                    await window.redrecAPI.removePhoto('clients', clientId);
                    await loadSnapshot(month);
                  }}
                  onUpdateProgress={async (clientId, m, field, val) => {
                    await window.redrecAPI.updateClientProgress(
                      clientId,
                      m,
                      field,
                      val,
                    );
                  }}
                  onProgressSaved={() => loadSnapshot(month)}
                  onOpenPaymentModal={(client) =>
                    setPaymentModal({ open: true, client })
                  }
                  onOpenHistoryModal={(client) =>
                    setHistoryModal({ open: true, client })
                  }
                  onExportClientPdf={handleExportClientPdf}
                  pendingPdfAction={pendingPdfAction}
                />
              }
            />
            <Route
              path="/team"
              element={
                <TeamView
                  snapshot={snapshot}
                  t={t}
                  lang={lang}
                  isAdmin={isAdmin}
                  viewerEmployeeId={authUser.employee?.id}
                  searchQuery={searchQuery}
                  onOpenEmployeeModal={(data) =>
                    setEmployeeModal({ open: true, data })
                  }
                  onOpenSalaryModal={(employee) =>
                    setSalaryModal({ open: true, employee })
                  }
                  onExportSalaryStatement={handleExportEmployeeSalaryPdf}
                  salaryPdfPendingId={pendingPdfAction}
                  onDeleteEmployee={async (id) => {
                    await window.redrecAPI.deleteEmployee(id);
                    await loadSnapshot(month);
                  }}
                  onOpenTaskModal={(data) =>
                    {
                      navigate('/tasks');
                      setTaskModal({ open: true, data });
                    }
                  }
                  onOpenLongTaskModal={(data) =>
                    {
                      navigate('/tasks');
                      setLongTaskModal({ open: true, data });
                    }
                  }
                />
              }
            />
            <Route
              path="/tasks"
              element={
                <TasksView
                  snapshot={snapshot}
                  t={t}
                  lang={lang}
                  month={month}
                  isAdmin={isAdmin}
                  searchQuery={searchQuery}
                  onOpenTaskModal={(data) =>
                    setTaskModal({ open: true, data })
                  }
                  onOpenLongTaskModal={(data) =>
                    setLongTaskModal({ open: true, data })
                  }
                  onOpenRedRecMonthlyTaskModal={(data) =>
                    setRedRecMonthlyTaskModal({ open: true, data })
                  }
                  onQuickStatusChange={async (task, status) => {
                    await window.redrecAPI.saveTask({ ...task, status });
                    await loadSnapshot(month);
                  }}
                  onDeleteLongTask={async (taskId) => {
                    await window.redrecAPI.deleteLongTask(taskId);
                    await loadSnapshot(month);
                  }}
                  onDeleteTask={async (taskId) => {
                    await window.redrecAPI.deleteTask(taskId);
                    await loadSnapshot(month);
                  }}
                  onDeleteRedRecMonthlyTask={async (taskId) => {
                    await window.redrecAPI.deleteRedRecMonthlyTask(taskId);
                    await loadSnapshot(month);
                  }}
                />
              }
            />
            <Route
              path="/my-tasks"
              element={
                <MyTasksView
                  snapshot={snapshot}
                  employeeId={authUser.employee?.id}
                  t={t}
                  lang={lang}
                  month={month}
                  onOpenTaskModal={(data) =>
                    setTaskModal({ open: true, data })
                  }
                  onOpenLongTaskModal={(data) =>
                    setLongTaskModal({ open: true, data })
                  }
                />
              }
            />
            <Route
              path="/profile"
              element={
                <ProfileView
                  user={authUser}
                  employee={currentEmployee}
                  tasks={snapshot.tasks}
                  longTasks={snapshot.longTasks}
                  month={month}
                  t={t}
                  lang={lang}
                  onExportSalaryStatement={() =>
                    handleExportEmployeeSalaryPdf(currentEmployee)
                  }
                  salaryPdfPending={
                    pendingPdfAction === `employee-salary-pdf-${currentEmployee?.id}`
                  }
                  onUploadPhoto={async () => {
                    const employeeId = authUser.employee?.id;
                    if (!employeeId) return;
                    const url = await window.redrecAPI.uploadPhoto('employees', employeeId);
                    if (url) {
                      await loadSnapshot(month);
                      notify(t.photoUpdated);
                    }
                  }}
                  onRemovePhoto={async () => {
                    const employeeId = authUser.employee?.id;
                    if (!employeeId) return;
                    await window.redrecAPI.removePhoto('employees', employeeId);
                    await loadSnapshot(month);
                    notify(t.photoRemoved);
                  }}
                  onUpdatePhone={async (phone) => {
                    try {
                      await window.redrecAPI.updateOwnEmployeePhone(phone);
                    } catch (phoneError) {
                      if (isInvalidEgyptianPhoneError(phoneError)) {
                        notify(t.invalidEgyptianPhone);
                        return false;
                      }
                      throw phoneError;
                    }
                    await loadSnapshot(month);
                    notify(t.phoneUpdated);
                    return true;
                  }}
                  pushNotifications={pushNotifications}
                  onLogout={handleLogout}
                />
              }
            />
            <Route
              path="/targets"
              element={
                <TargetClientsView
                  user={authUser}
                  t={t}
                  lang={lang}
                  month={month}
                  employees={snapshot?.employees || []}
                  onNotify={notify}
                  onClientsChanged={() => loadSnapshot(month)}
                />
              }
            />
            <Route
              path="/accounts"
              element={
                isAdmin ? (
                  <AdminAccountsPage
                    user={authUser}
                    t={t}
                    lang={lang}
                    month={month}
                    employees={snapshot.employees}
                    initialWorkCategories={workCategories}
                    onNotify={notify}
                    onAccountsChanged={() => loadSnapshot(month)}
                  />
                ) : (
                  <Navigate to="/dashboard" replace />
                )
              }
            />
            <Route path="*" element={<Navigate to="/dashboard" replace />} />
          </Routes>
        </main>
        </div>
      </div>

      {/* Floating Pill Dock Navigation (Inspired by Vela & Fitness Shots) */}
      <nav className="fixed bottom-4 left-1/2 z-40 -translate-x-1/2 lg:hidden">
        <div className="floating-dock flex items-center gap-1.5 rounded-full p-2">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => navigateToTab(item.id)}
                aria-current={isActive ? 'page' : undefined}
                className={`workspace-mobile-nav-item inline-flex items-center gap-1.5 rounded-full px-2.5 py-2.5 text-xs font-extrabold transition cursor-pointer sm:gap-2 sm:px-4 ${
                  isActive
                    ? 'bg-[#EF0606] text-white shadow-[0_8px_24px_-4px_rgba(239,6,6,0.75)]'
                    : 'text-[#EFEEE8]/75 hover:bg-white/10 hover:text-[#EFEEE8]'
                }`}
              >
                <Icon className="h-4 w-4" />
                <span className="hidden sm:inline">{item.label}</span>
              </button>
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
              await window.redrecAPI.saveClient(payload, month);
            } catch (saveError) {
              if (isInvalidEgyptianPhoneError(saveError) && payload.phone?.trim()) {
                notify(t.invalidEgyptianPhone);
                return;
              }
              throw saveError;
            }
            await loadSnapshot(month);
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
            await window.redrecAPI.addPayment(payload);
            await loadSnapshot(month);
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
          onDeletePayment={async (pid) => {
            await window.redrecAPI.deletePayment(pid);
            await loadSnapshot(month);
          }}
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
              await window.redrecAPI.saveEmployee(payload, month);
            } catch (saveError) {
              if (isInvalidEgyptianPhoneError(saveError) && payload.phone?.trim()) {
                notify(t.invalidEgyptianPhone);
                return;
              }
              throw saveError;
            }
            await loadSnapshot(month);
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
            await window.redrecAPI.updateSalary(payload);
            await loadSnapshot(month);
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
          month={month}
          t={t}
          lang={lang}
          onClose={() => setTaskModal({ open: false, data: null })}
          onSave={async (payload) => {
            await window.redrecAPI.saveTask(payload);
            await loadSnapshot(month);
            setTaskModal({ open: false, data: null });
          }}
        />
      )}

      {longTaskModal.open && (
        <LongTaskModal
          initial={longTaskModal.data}
          clients={snapshot.clients}
          employees={snapshot.employees}
          month={month}
          t={t}
          lang={lang}
          readOnly={authUser.role === 'member'}
          onClose={() => setLongTaskModal({ open: false, data: null })}
          onSave={async (payload) => {
            await window.redrecAPI.saveLongTask(payload);
            await loadSnapshot(month);
            setLongTaskModal({ open: false, data: null });
          }}
        />
      )}

      {redRecMonthlyTaskModal.open && (
        <RedRecMonthlyTaskModal
          initial={redRecMonthlyTaskModal.data}
          month={month}
          t={t}
          lang={lang}
          onClose={() => setRedRecMonthlyTaskModal({ open: false, data: null })}
          onSave={async (payload) => {
            await window.redrecAPI.saveRedRecMonthlyTask(payload);
            await loadSnapshot(month);
            setRedRecMonthlyTaskModal({ open: false, data: null });
          }}
        />
      )}
    </div>
  );
}
