import React from 'react';
import { useOutletContext } from 'react-router-dom';
import {
  Plus,
  CreditCard,
  UserPlus,
  CheckSquare,
  Video,
  Camera,
  Lightbulb,
  Palette,
  Smartphone,
  FileText,
  ArrowUpRight,
  Users,
  Wallet,
  Clock3,
  UserRoundCheck,
  TrendingUp
} from 'lucide-react';
import { formatMoney, formatMonthLabel } from '../../i18n';
import { SplineChart } from '../../components/SplineChart';
import { ProgressRing } from '../../components/ProgressRing';
import { getLocalizedField } from '../../utils/localizedFields';

const PACKAGE_META = [
  { key: 'videos', targetCol: 'pkg_videos', doneCol: 'done_videos', icon: Video },
  { key: 'shooting', targetCol: 'pkg_shooting', doneCol: 'done_shooting', icon: Camera },
  { key: 'content', targetCol: 'pkg_content', doneCol: 'done_content', icon: Lightbulb },
  { key: 'designs', targetCol: 'pkg_designs', doneCol: 'done_designs', icon: Palette },
  { key: 'stories', targetCol: 'pkg_stories', doneCol: 'done_stories', icon: Smartphone },
  { key: 'posts', targetCol: 'pkg_posts', doneCol: 'done_posts', icon: FileText }
];

export default function DashboardPage() {
  const { dashboard } = useOutletContext();
  const {
    snapshot,
    t,
    lang,
    onNavigate,
    onOpenPaymentModal,
    onOpenClientModal,
    onOpenTaskModal,
    isAdmin,
    viewerEmployeeId
  } = dashboard;
  const {
    clients = [],
    employees = [],
    tasks = [],
    longTasks = [],
    trend = [],
    month
  } = snapshot;

  const activeClients = clients.filter((c) => c.status === 'active');
  const totalExpected = activeClients.reduce((s, c) => s + Number(c.effective_fee || 0), 0);
  const totalCollected = clients.reduce((s, c) => s + Number(c.paid_amount || 0), 0);
  const totalRemaining = clients.reduce((s, c) => s + Number(c.remaining_amount || 0), 0);
  const collectionPct = totalExpected > 0 ? Math.min(100, Math.round((totalCollected / totalExpected) * 100)) : 0;

  const totalPayroll = employees.reduce((s, e) => s + Number(e.net_salary || 0), 0);
  const paidPayroll = employees.reduce((s, e) => s + Number(e.paid_amount || 0), 0);
  const payrollOutstanding = employees.reduce((s, e) => s + Number(e.remaining_salary || 0), 0);
  const deliveredTasks =
    tasks.filter((tk) => tk.status === 'delivered').length +
    longTasks.reduce(
      (total, task) => total + Number(task.completed_count || 0),
      0
    );
  const totalTasks =
    tasks.length +
    longTasks.reduce(
      (total, task) => total + Number(task.target_count || 0),
      0
    );
  const personalTasks = viewerEmployeeId == null
    ? []
    : tasks.filter(
        (task) => String(task.employee_id) === String(viewerEmployeeId)
      );
  const personalLongTasks = viewerEmployeeId == null
    ? []
    : longTasks.filter(
        (task) => String(task.employee_id) === String(viewerEmployeeId)
      );
  const personalDeliveredTasks =
    personalTasks.filter((task) => task.status === 'delivered').length +
    personalLongTasks.reduce(
      (total, task) => total + Number(task.completed_count || 0),
      0
    );
  const personalTotalTasks =
    personalTasks.length +
    personalLongTasks.reduce(
      (total, task) => total + Number(task.target_count || 0),
      0
    );
  const dashboardDeliveredTasks = isAdmin
    ? deliveredTasks
    : personalDeliveredTasks;
  const dashboardTotalTasks = isAdmin ? totalTasks : personalTotalTasks;
  const dashboardCompletionRate = dashboardTotalTasks > 0
    ? Math.round((dashboardDeliveredTasks / dashboardTotalTasks) * 100)
    : 0;
  const personalTaskRows = [
    ...personalTasks.map((task) => ({
      id: `daily-${task.id}`,
      title: task.title,
      completed: task.status === 'delivered',
      status: t[task.status] || task.status,
      progress: ''
    })),
    ...personalLongTasks.map((task) => {
      const completed = Number(task.completed_count || 0);
      const target = Number(task.target_count || 0);
      return {
        id: `monthly-${task.id}`,
        title: task.title,
        completed: target > 0 && completed >= target,
        status: completed >= target
          ? t.goalCompletedStatus
          : completed > 0
            ? t.goalInProgress
            : t.goalNotStarted,
        progress: `${completed} / ${target}`
      };
    })
  ];
  const completedPersonalTasks = personalTaskRows.filter(
    (task) => task.completed
  );
  const incompletePersonalTasks = personalTaskRows.filter(
    (task) => !task.completed
  );
  const now = new Date();
  const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  const overdueTasks = tasks.filter(
    (task) => task.status !== 'delivered' && task.due_date && task.due_date < today
  ).length;
  const personalOverdueTasks = personalTasks.filter(
    (task) => task.status !== 'delivered' && task.due_date && task.due_date < today
  ).length;
  const dashboardOverdueTasks = isAdmin ? overdueTasks : personalOverdueTasks;
  const clientsWithBalance = clients.filter((client) => Number(client.remaining_amount || 0) > 0).length;

  const packageTotals = PACKAGE_META.map((m) => {
    const target = activeClients.reduce((s, c) => s + Number(c[m.targetCol] || 0), 0);
    const done = activeClients.reduce((s, c) => s + Number(c[m.doneCol] || 0), 0);
    const pct = target > 0 ? Math.min(100, Math.round((done / target) * 100)) : 0;
    return { ...m, target, done, pct };
  });

  return (
    <div className="space-y-6 pb-28">
      {/* Top Hero Row */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Hero Fintech Balance Card (PayPal / Vaulta Inspired) */}
        <div className="hero-fintech-card relative overflow-hidden p-6 sm:p-7 lg:col-span-5">
          <div className="pointer-events-none absolute -top-24 -right-24 h-64 w-64 rounded-full bg-[#EF0606]/25 blur-3xl" />
          <div className="relative z-10 flex flex-col justify-between gap-6 h-full">
            {isAdmin ? (
              <>
            <div className="flex items-center justify-between gap-3">
              <div className="inline-flex items-center gap-2 rounded-full border border-[#D3CCC7]/20 bg-white/5 px-3 py-1 text-xs font-medium text-[#D3CCC7]">
                <span className="h-2 w-2 rounded-full bg-[#EF0606] shadow-[0_0_8px_#EF0606]" />
                <span>{formatMonthLabel(month, lang)}</span>
              </div>
              <span className="num-tabular rounded-full bg-[#EF0606]/20 px-3 py-1 text-xs font-bold text-[#EFEEE8] border border-[#EF0606]/40">
                {t.collectionRate}: {collectionPct}%
              </span>
            </div>

            <div>
              <p className="text-xs font-medium uppercase tracking-wider text-[#D3CCC7]/80">
                {t.totalCollected}
              </p>
              <div className="mt-1 flex items-baseline gap-2.5">
                <span className="num-tabular text-4xl font-black tracking-tight text-[#EFEEE8] sm:text-5xl">
                  {formatMoney(totalCollected)}
                </span>
                <span className="text-sm font-bold text-[#D3CCC7]">{t.currencyCode}</span>
              </div>
              <div className="mt-4 grid grid-cols-2 gap-3">
                <div className="rounded-2xl border border-white/10 bg-white/5 p-3">
                  <div className="text-[11px] text-[#D3CCC7]/75">{t.totalExpected}</div>
                  <div className="num-tabular mt-0.5 text-base font-extrabold text-[#EFEEE8]">
                    {formatMoney(totalExpected)} <span className="text-[11px] opacity-70">{t.currencyCode}</span>
                  </div>
                </div>
                <div className="rounded-2xl border border-[#EF0606]/30 bg-[#EF0606]/10 p-3">
                  <div className="text-[11px] text-[#D3CCC7]/85">{t.totalRemaining}</div>
                  <div className="num-tabular mt-0.5 text-base font-extrabold text-[#ff6b6b]">
                    {formatMoney(totalRemaining)} <span className="text-[11px] opacity-80">{t.currencyCode}</span>
                  </div>
                </div>
              </div>
            </div>

            {/* PayPal-style High-Contrast Action Pills */}
            {isAdmin && <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
              <button
                onClick={() => onOpenPaymentModal(null)}
                className="flex flex-col items-center justify-center gap-1.5 rounded-2xl bg-[#EFEEE8] px-3 py-3 text-xs font-bold text-[#000000] transition hover:scale-[1.02] hover:bg-white cursor-pointer"
              >
                <CreditCard className="h-4 w-4 text-[#EF0606]" />
                <span>{t.addPayment}</span>
              </button>
              <button
                onClick={() => onOpenClientModal(null)}
                className="flex flex-col items-center justify-center gap-1.5 rounded-2xl border border-white/15 bg-white/10 px-3 py-3 text-xs font-bold text-[#EFEEE8] transition hover:bg-white/15 cursor-pointer"
              >
                <UserPlus className="h-4 w-4" />
                <span>{t.addClient}</span>
              </button>
              <button
                onClick={() => onOpenTaskModal(null)}
                className="flex flex-col items-center justify-center gap-1.5 rounded-2xl border border-white/15 bg-white/10 px-3 py-3 text-xs font-bold text-[#EFEEE8] transition hover:bg-white/15 cursor-pointer"
              >
                <CheckSquare className="h-4 w-4" />
                <span>{t.addTask}</span>
              </button>
            </div>}
              </>
            ) : (
              <>
                <div className="inline-flex w-fit items-center gap-2 rounded-full border border-[#D3CCC7]/20 bg-white/5 px-3 py-1 text-xs font-medium text-[#D3CCC7]">
                  <span className="h-2 w-2 rounded-full bg-[#EF0606] shadow-[0_0_8px_#EF0606]" />
                  <span>{formatMonthLabel(month, lang)}</span>
                </div>
                <div className="flex items-center justify-between gap-4">
                  <div>
                    <p className="text-xs font-medium uppercase tracking-wider text-[#D3CCC7]/80">
                      {t.monthlyTaskProgress}
                    </p>
                    <div className="mt-2 text-3xl font-black text-[#EFEEE8]">
                      {dashboardDeliveredTasks} <span className="text-base opacity-60">/ {dashboardTotalTasks}</span>
                    </div>
                  </div>
                  <ProgressRing percent={dashboardCompletionRate} size={68} stroke={6} />
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate('targets')}
                  className="inline-flex w-fit items-center gap-2 rounded-xl bg-[#EF0606] px-4 py-2.5 text-xs font-bold text-white transition hover:bg-[#D60000]"
                >
                  <UserPlus className="h-4 w-4" />
                  {t.submitTargetClient}
                </button>
              </>
            )}
          </div>
        </div>

        {/* Right Side: Spline Revenue Chart + Mini KPI Strip */}
        <div className="flex flex-col gap-5 lg:col-span-7">
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            <div className="bento-card p-4">
              <div className="flex items-start justify-between gap-2 text-sm leading-tight opacity-75">
                <span>{t.activeClients}</span>
                <Users className="h-4 w-4 shrink-0 text-[#EF0606]" />
              </div>
              <div className="num-tabular mt-2 text-2xl font-black">{activeClients.length}</div>
            </div>
            {isAdmin && <div className="bento-card p-4">
              <div className="flex items-start justify-between gap-2 text-sm leading-tight opacity-75">
                <span>{t.teamPayroll}</span>
                <Wallet className="h-4 w-4 shrink-0 text-[#EF0606]" />
              </div>
              <div className="num-tabular mt-2 text-xl font-black">
                {formatMoney(totalPayroll)} <span className="text-[11px] font-semibold opacity-60">{t.egp}</span>
              </div>
            </div>}
            {isAdmin && <div className="bento-card p-4">
              <div className="flex items-start justify-between gap-2 text-sm leading-tight opacity-75">
                <span>{t.paidPayroll}</span>
                <Wallet className="h-4 w-4 shrink-0 text-emerald-500" />
              </div>
              <div className="num-tabular mt-2 text-xl font-black text-emerald-500">
                {formatMoney(paidPayroll)} <span className="text-[11px] font-semibold opacity-70">{t.egp}</span>
              </div>
            </div>}
            <div className="bento-card p-4">
              <div className="flex items-start justify-between gap-2 text-sm leading-tight opacity-75">
                <span>{t.tasksCompleted}</span>
                <CheckSquare className="h-4 w-4 shrink-0 text-[#EF0606]" />
              </div>
              <div className="num-tabular mt-2 text-2xl font-black">
                {dashboardDeliveredTasks} <span className="text-xs font-medium opacity-60">/ {dashboardTotalTasks}</span>
              </div>
            </div>
          </div>

          <div className="bento-card flex-1 p-5 sm:p-6">
            <div className="mb-2 flex items-center justify-between">
              <h3 className="text-base font-bold sm:text-lg">{isAdmin ? t.revenueTrend : t.analyticsTrend}</h3>
            </div>
            <SplineChart data={trend} lang={lang} shapeOnly={!isAdmin} />
          </div>
        </div>
      </div>

      <section className={`grid grid-cols-2 gap-3 ${isAdmin ? 'xl:grid-cols-4' : 'xl:grid-cols-3'}`}>
        <div className="bento-card flex items-center gap-3 p-4">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#EF0606]/10 text-[#EF0606] sm:h-10 sm:w-10">
            <Clock3 className="h-5 w-5" />
          </span>
          <div className="min-w-0">
            <p className="text-sm font-semibold leading-tight opacity-75">{t.overdueTasks}</p>
            <p className="num-tabular mt-0.5 text-xl font-black">{dashboardOverdueTasks}</p>
          </div>
        </div>
        {isAdmin && <div className="bento-card flex items-center gap-3 p-4">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-500/10 text-amber-500 sm:h-10 sm:w-10">
            <Users className="h-5 w-5" />
          </span>
          <div className="min-w-0">
            <p className="text-sm font-semibold leading-tight opacity-75">{t.clientsWithBalance}</p>
            <p className="num-tabular mt-0.5 text-xl font-black">{clientsWithBalance}</p>
          </div>
        </div>}
        <div className="bento-card flex items-center gap-3 p-4">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-500 sm:h-10 sm:w-10">
            <TrendingUp className="h-5 w-5" />
          </span>
          <div className="min-w-0">
            <p className="text-sm font-semibold leading-tight opacity-75">{t.completionRate}</p>
            <p className="num-tabular mt-0.5 text-xl font-black">{dashboardCompletionRate}%</p>
          </div>
        </div>
        {isAdmin && (
          <div className="bento-card flex items-center gap-3 p-4">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-sky-500/10 text-sky-500 sm:h-10 sm:w-10">
              <UserRoundCheck className="h-5 w-5" />
            </span>
            <div className="min-w-0">
              <p className="text-sm font-semibold leading-tight opacity-75">{t.payrollOutstanding}</p>
              <p className="num-tabular mt-0.5 truncate text-lg font-black">
                {formatMoney(payrollOutstanding)} <span className="text-[10px] opacity-60">{t.egp}</span>
              </p>
            </div>
          </div>
        )}
      </section>

      {/* Monthly Deliverables Usage Bento Grid (Vaulta "This Month Uses" Inspired) */}
      <div className="bento-card p-5 sm:p-6">
        <div className="mb-4 flex items-center justify-between">
          <h3 className="text-base font-extrabold">{t.packagesProgress}</h3>
          <button
            onClick={() => onNavigate('clients')}
            className="inline-flex items-center gap-1 text-xs font-bold text-[#EF0606] hover:underline cursor-pointer"
          >
            <span dir={lang === 'ar' ? 'rtl' : 'ltr'}>{t.viewAll}</span>
            <ArrowUpRight className="h-3.5 w-3.5" />
          </button>
        </div>
        <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-3 lg:grid-cols-6">
          {packageTotals.map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.key}
                className="rounded-2xl border border-[#D3CCC7]/20 bg-black/5 p-4 dark:bg-white/[0.03]"
              >
                <div className="flex items-center justify-between">
                  <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-[#EF0606]/12 text-[#EF0606]">
                    <Icon className="h-4 w-4" />
                  </span>
                  <span className="num-tabular rounded-full bg-[#EF0606]/15 px-2 py-0.5 text-[11px] font-extrabold text-[#EF0606]">
                    {item.pct}%
                  </span>
                </div>
                <div className="mt-3 text-sm font-semibold opacity-75">{t[item.key]}</div>
                <div className="num-tabular mt-1 text-lg font-black">
                  {item.done} <span className="text-xs font-medium opacity-55">/ {item.target}</span>
                </div>
                <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-black/10 dark:bg-white/10">
                  <div
                    className="h-full rounded-full bg-[#EF0606] transition-all duration-300"
                    style={{ width: `${item.pct}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {!isAdmin && (
        <section className="bento-card p-5 sm:p-6">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-extrabold">{t.myTasks}</h3>
              <p className="mt-1 text-xs opacity-65">
                {dashboardDeliveredTasks} / {dashboardTotalTasks} {t.completedTasks}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => onNavigate('myTasks')}
                className="inline-flex items-center gap-2 rounded-xl bg-[#EF0606] px-3.5 py-2 text-xs font-bold text-white hover:opacity-90"
              >
                <CheckSquare className="h-4 w-4" />
                {t.myTasks}
              </button>
            </div>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <div>
              <h4 className="mb-2 text-xs font-bold text-emerald-700 dark:text-emerald-400">
                {t.completedTasks} ({completedPersonalTasks.length})
              </h4>
              <div className="max-h-[11.5rem] space-y-2 overflow-y-auto overscroll-y-auto pe-1">
                {completedPersonalTasks.length ? completedPersonalTasks.map((task) => (
                  <div
                    key={task.id}
                    className="flex h-10 shrink-0 items-center justify-between gap-3 rounded-xl border border-emerald-500/25 bg-emerald-50 px-3 text-[#17231C] dark:bg-emerald-500/10 dark:text-[var(--text-primary)]"
                  >
                    <span className="min-w-0 truncate text-xs font-semibold">{task.title}</span>
                    <span className="shrink-0 text-[10px] font-bold text-emerald-700 dark:text-emerald-400">
                      {task.progress || task.status}
                    </span>
                  </div>
                )) : (
                  <p className="rounded-xl border border-dashed border-[#D3CCC7]/25 px-3 py-4 text-center text-xs opacity-65">
                    {t.noProfileTasks}
                  </p>
                )}
              </div>
            </div>
            <div>
              <h4 className="mb-2 text-xs font-bold text-amber-700 dark:text-amber-400">
                {t.incompleteTasks} ({incompletePersonalTasks.length})
              </h4>
              <div className="max-h-[11.5rem] space-y-2 overflow-y-auto overscroll-y-auto pe-1">
                {incompletePersonalTasks.length ? incompletePersonalTasks.map((task) => (
                  <div
                    key={task.id}
                    className="flex h-10 shrink-0 items-center justify-between gap-3 rounded-xl border border-amber-500/25 bg-amber-50 px-3 text-[#292115] dark:bg-amber-500/10 dark:text-[var(--text-primary)]"
                  >
                    <span className="min-w-0 truncate text-xs font-semibold">{task.title}</span>
                    <span className="shrink-0 text-[10px] font-bold text-amber-800 dark:text-amber-400">
                      {task.progress || task.status}
                    </span>
                  </div>
                )) : (
                  <p className="rounded-xl border border-dashed border-[#D3CCC7]/25 px-3 py-4 text-center text-xs opacity-65">
                    {t.noProfileTasks}
                  </p>
                )}
              </div>
            </div>
          </div>
        </section>
      )}

      {/* Bottom Row: Clients Overview + Team Snapshot */}
      <div dir="ltr" className="-mx-2 grid grid-cols-1 gap-6 md:mx-0 md:grid-cols-12">
        {/* Clients Balances */}
        {isAdmin && <div className="bento-card h-full p-5 sm:p-6 md:col-span-7">
          <div dir="ltr" className="mb-4 flex items-center justify-between">
            <h3 dir={lang === 'ar' ? 'rtl' : 'ltr'} className="text-base font-extrabold">{t.clientsOverview}</h3>
            <button
              onClick={() => onNavigate('clients')}
              className="inline-flex items-center gap-1 text-xs font-bold text-[#EF0606] hover:underline cursor-pointer"
            >
              <span dir={lang === 'ar' ? 'rtl' : 'ltr'}>{t.viewAll}</span>
              <ArrowUpRight className="h-3.5 w-3.5" />
            </button>
          </div>
          <div className="space-y-3">
            {clients.map((c) => {
              const name = lang === 'ar' ? c.name_ar : (c.name_en || '—');
              const category = getLocalizedField({
                arabic: c.category_ar,
                english: c.category_en,
                legacy: c.category
              }, lang);
              const totalPkg =
                c.pkg_videos + c.pkg_shooting + c.pkg_content + c.pkg_designs + c.pkg_stories + c.pkg_posts;
              const totalDone =
                c.done_videos + c.done_shooting + c.done_content + c.done_designs + c.done_stories + c.done_posts;
              const pkgPct = totalPkg > 0 ? Math.min(100, Math.round((totalDone / totalPkg) * 100)) : 0;

              return (
                <div
                  key={c.id}
                  dir={lang === 'ar' ? 'rtl' : 'ltr'}
                  className="flex w-full flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#D3CCC7]/15 bg-black/[0.03] px-4 py-3 transition hover:border-[#EF0606]/40 dark:bg-white/[0.03]"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-black text-sm font-black text-[#EFEEE8]">
                      {c.logo_url ? (
                        <img src={c.logo_url} alt={name} className="h-full w-full object-cover" />
                      ) : (
                        name.slice(0, 2)
                      )}
                    </div>
                    <div dir={lang === 'ar' ? 'rtl' : 'ltr'} className="min-w-0">
                      <div className="truncate text-sm font-bold">{name}</div>
                      <div className="text-[11px] opacity-65">
                        {category && <>{category} • </>}
                        {formatMoney(c.effective_fee)} {t.egp}
                      </div>
                    </div>
                  </div>

                  <div className="flex w-full items-center justify-between gap-4 sm:w-auto sm:justify-start">
                    <div dir={lang === 'ar' ? 'rtl' : 'ltr'} className="text-start">
                      <div className="client-paid-value num-tabular text-xs font-bold text-emerald-500">
                        {t.paid}: {formatMoney(c.paid_amount)}
                      </div>
                      <div className="num-tabular text-xs font-bold text-[#EF0606]">
                        {t.remaining}: {formatMoney(c.remaining_amount)}
                      </div>
                    </div>
                    <ProgressRing percent={pkgPct} size={44} stroke={4} />
                    {isAdmin && <button
                      onClick={() => onOpenPaymentModal(c)}
                      title={t.recordPayment}
                      className="rounded-xl bg-[#EF0606] p-2 text-white transition hover:opacity-90 cursor-pointer"
                    >
                      <Plus className="h-4 w-4" />
                    </button>}
                  </div>
                </div>
              );
            })}
          </div>
        </div>}

        {/* Team Snapshot */}
        <div className={`bento-card h-full p-5 sm:p-6 ${isAdmin ? 'md:col-span-5' : 'md:col-span-12'}`}>
          <div dir="ltr" className="mb-4 flex items-center justify-between">
            <h3 dir={lang === 'ar' ? 'rtl' : 'ltr'} className="text-base font-extrabold">{t.teamSnapshot}</h3>
            <button
              onClick={() => onNavigate('team')}
              className="inline-flex items-center gap-1 text-xs font-bold text-[#EF0606] hover:underline cursor-pointer"
            >
              <span dir={lang === 'ar' ? 'rtl' : 'ltr'}>{t.viewAll}</span>
              <ArrowUpRight className="h-3.5 w-3.5" />
            </button>
          </div>
          <div className="space-y-3">
            {employees.map((e) => {
              const name = lang === 'ar' ? e.name_ar : (e.name_en || '—');
              const empTasksCount =
                tasks.filter((task) => Number(task.employee_id) === Number(e.id))
                  .length +
                longTasks
                  .filter((task) => Number(task.employee_id) === Number(e.id))
                  .reduce(
                    (total, task) => total + Number(task.target_count || 0),
                    0
                  );
              return (
                <div
                  key={e.id}
                  dir={lang === 'ar' ? 'rtl' : 'ltr'}
                  className="flex items-center justify-between gap-3 rounded-2xl border border-[#D3CCC7]/15 bg-black/[0.03] px-4 py-3 dark:bg-white/[0.03]"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-xl text-xs font-black text-white"
                      style={{ backgroundColor: e.avatar_color || '#EF0606' }}
                    >
                      {e.photo_url ? (
                        <img src={e.photo_url} alt={name} className="h-full w-full object-cover" />
                      ) : (
                        name.slice(0, 2)
                      )}
                    </div>
                    <div dir={lang === 'ar' ? 'rtl' : 'ltr'} className="min-w-0">
                      <div className="truncate text-sm font-bold">{name}</div>
                      <div className="truncate text-[11px] opacity-65">{e.role}</div>
                    </div>
                  </div>
                  <div dir={lang === 'ar' ? 'rtl' : 'ltr'} className="text-start shrink-0">
                    {isAdmin && e.net_salary !== undefined && (
                      <div className="num-tabular text-xs font-extrabold">
                        {formatMoney(e.net_salary)} {t.egp}
                      </div>
                    )}
                    <div className="text-[11px] opacity-65">
                      {empTasksCount} {lang === 'ar' ? 'مهام' : 'tasks'}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
