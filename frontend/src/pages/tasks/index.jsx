import React, { useState } from 'react';
import { useLocation, useNavigate, useOutletContext } from 'react-router-dom';
import {
  Plus,
  LayoutGrid,
  List,
  Edit3,
  Trash2,
  Target,
  Video,
  Camera,
  Lightbulb,
  Palette,
  Smartphone,
  FileText,
  Layers,
  Monitor
} from 'lucide-react';
import { LoadingSpinner } from '../../components/LoadingSpinner';
import { ConfirmDialog } from '../../components/Modals';
import { useApiAction } from '../../hooks/useApiAction';
import {
  buildStyles,
  CircularProgressbar
} from 'react-circular-progressbar';
import 'react-circular-progressbar/dist/styles.css';

const STATUSES = ['todo', 'in_progress', 'review', 'delivered'];

const CATEGORY_ICON = {
  videos: Video,
  shooting: Camera,
  content: Lightbulb,
  designs: Palette,
  stories: Smartphone,
  posts: FileText,
  other: Layers,
  website: Monitor
};

export default function TasksPage() {
  const { tasks: pageProps } = useOutletContext();
  const location = useLocation();
  const navigate = useNavigate();
  const {
    snapshot,
    t,
    lang,
    searchQuery,
    onOpenTaskModal,
    onOpenLongTaskModal,
    onOpenRedRecMonthlyTaskModal,
    onQuickStatusChange,
    onDeleteTask,
    onDeleteLongTask,
    onDeleteRedRecMonthlyTask,
    month,
    isAdmin
  } = pageProps;
  const [viewMode, setViewMode] = useState('kanban');
  const initialType = new URLSearchParams(location.search).get('type');
  const [taskType, setTaskType] = useState(
    initialType === 'monthly'
      ? 'long'
      : initialType === 'redrec'
        ? 'redrec'
        : 'daily'
  );
  const [deleteRequest, setDeleteRequest] = useState(null);
  const [clientFilter, setClientFilter] = useState('all');
  const [empFilter, setEmpFilter] = useState('all');
  const [catFilter, setCatFilter] = useState('all');
  const { pendingKey, error, run } = useApiAction();

  React.useEffect(() => {
    const type = new URLSearchParams(location.search).get('type');
    if (type === 'monthly') setTaskType('long');
    else if (type === 'redrec') setTaskType('redrec');
  }, [location.search]);

  const {
    tasks = [],
    longTasks = [],
    redRecMonthlyTasks = [],
    clients = [],
    employees = []
  } = snapshot;

  React.useEffect(() => {
    const params = new URLSearchParams(location.search);
    const taskId = params.get('task');
    const type = params.get('type');
    if (!taskId || (type !== 'monthly' && type !== 'redrec')) return;
    const requestedMonth = params.get('month');
    if (
      requestedMonth &&
      (String(month) !== requestedMonth ||
        String(snapshot.month) !== requestedMonth)
    ) {
      return;
    }

    if (type === 'monthly') {
      const task = longTasks.find((item) => Number(item.id) === Number(taskId));
      if (!task) return;
      onOpenLongTaskModal(task);
    } else {
      const goal = redRecMonthlyTasks.find(
        (item) => Number(item.id) === Number(taskId)
      );
      if (!goal) return;
      onOpenRedRecMonthlyTaskModal({
        ...goal,
        title: t[goal.category] || goal.title,
        readOnly: true
      });
    }

    params.delete('task');
    const query = params.toString();
    navigate(`${location.pathname}${query ? `?${query}` : ''}`, {
      replace: true
    });
  }, [
    location.pathname,
    location.search,
    longTasks,
    month,
    navigate,
    onOpenLongTaskModal,
    onOpenRedRecMonthlyTaskModal,
    redRecMonthlyTasks,
    snapshot.month,
    t
  ]);

  const q = searchQuery.trim().toLowerCase();
  const filtered = tasks.filter((tk) => {
    if (clientFilter !== 'all' && String(tk.client_id) !== clientFilter) return false;
    if (empFilter !== 'all' && String(tk.employee_id) !== empFilter) return false;
    if (catFilter !== 'all' && tk.category !== catFilter) return false;
    if (
      q &&
      !(tk.title || '').toLowerCase().includes(q) &&
      !(tk.client_name_ar || '').toLowerCase().includes(q) &&
      !(tk.employee_name_ar || '').toLowerCase().includes(q)
    ) {
      return false;
    }
    return true;
  });
  const filteredLongTasks = longTasks.filter((task) => {
    if (
      q &&
      !(task.title || '').toLowerCase().includes(q) &&
      !(task.client_name_ar || '').toLowerCase().includes(q) &&
      !(task.client_name_en || '').toLowerCase().includes(q) &&
      !(task.employee_name_ar || '').toLowerCase().includes(q) &&
      !(task.employee_name_en || '').toLowerCase().includes(q) &&
      !(t[task.category] || task.category || '').toLowerCase().includes(q)
    ) return false;
    return true;
  });
  const filteredMonthlyTasks = filteredLongTasks.filter((task) => {
    if (clientFilter !== 'all' && String(task.client_id) !== clientFilter) return false;
    if (empFilter !== 'all' && String(task.employee_id) !== empFilter) return false;
    if (catFilter !== 'all' && task.category !== catFilter) return false;
    return true;
  });
  const displayedTasks = [
    ...filtered.map((task) => ({ ...task, taskType: 'daily' })),
    ...filteredMonthlyTasks.map((task) => ({
      ...task,
      taskType: 'monthly',
      status: Number(task.completed_count || 0) >= Number(task.target_count || 0)
        ? 'delivered'
        : Number(task.completed_count || 0) > 0
          ? 'in_progress'
          : 'todo',
    })),
  ];
  const filteredRedRecMonthlyTasks = redRecMonthlyTasks.filter((task) =>
    !q ||
    (task.title || '').toLowerCase().includes(q) ||
    (task.description || '').toLowerCase().includes(q) ||
    (t[task.category] || task.category || '').toLowerCase().includes(q)
  );

  const selectCls =
    'w-full min-w-0 rounded-xl border border-[#D3CCC7]/25 bg-black/5 px-1 py-2 text-[10px] font-semibold outline-none focus:border-[#EF0606] dark:bg-white/5 sm:px-3 sm:text-xs lg:w-auto';
  const statusKey = (taskId) => `status-${taskId}`;
  const deleteKey = (taskId) => `delete-${taskId}`;
  const updateStatus = (task, status) =>
    run(statusKey(task.id), () => onQuickStatusChange(task, status));
  const confirmDelete = () => {
    if (!deleteRequest) return;
    const request = deleteRequest;
    const pendingDeleteKey = request.type === 'long'
      ? `long-task-delete-${request.id}`
      : request.type === 'redrec'
        ? `redrec-task-delete-${request.id}`
        : deleteKey(request.id);
    run(pendingDeleteKey, async () => {
      if (request.type === 'long') {
        await onDeleteLongTask(request.id);
      } else if (request.type === 'redrec') {
        await onDeleteRedRecMonthlyTask(request.id);
      } else {
        await onDeleteTask(request.id);
      }
      setDeleteRequest(null);
    });
  };

  return (
    <div className="space-y-5 pb-28">
      <div className="bento-card flex flex-wrap items-center justify-between gap-3 p-4">
        <div>
          <h1 className="text-lg font-black">
            {taskType === 'daily'
              ? t.allTasksTab
              : taskType === 'long'
                ? t.longTasksTab
                : t.redRecMonthlyTasks}
          </h1>
          {taskType === 'long' && <p className="mt-1 text-xs opacity-60">{t.longTaskSubtitle}</p>}
          {taskType === 'redrec' && <p className="mt-1 text-xs opacity-60">{t.redRecMonthlyTaskDescription}</p>}
        </div>
        <div className="inline-flex rounded-full border border-[#D3CCC7]/20 p-0.5">
          <button
            type="button"
            onClick={() => setTaskType('daily')}
            className={`rounded-full px-3 py-1.5 text-xs font-bold ${taskType === 'daily' ? 'bg-[#EF0606] text-white' : 'opacity-70'}`}
          >
            {t.allTasksTab}
          </button>
          <button
            type="button"
            onClick={() => setTaskType('long')}
            className={`rounded-full px-3 py-1.5 text-xs font-bold ${taskType === 'long' ? 'bg-[#EF0606] text-white' : 'opacity-70'}`}
          >
            {t.longTasksTab}
          </button>
          <button
            type="button"
            onClick={() => setTaskType('redrec')}
            className={`rounded-full px-3 py-1.5 text-xs font-bold ${taskType === 'redrec' ? 'bg-[#EF0606] text-white' : 'opacity-70'}`}
          >
            {t.redRecMonthlyTasks}
          </button>
        </div>
        {isAdmin && taskType === 'long' && (
          <button
            type="button"
            onClick={() => onOpenLongTaskModal(null)}
            className="inline-flex items-center gap-2 rounded-full bg-[#EF0606] px-4 py-2 text-xs font-extrabold text-white"
          >
            <Plus className="h-4 w-4" />
            {t.addLongTask}
          </button>
        )}
      </div>

      {taskType === 'redrec' ? (
        <section className="bento-card space-y-3 p-4">
          {filteredRedRecMonthlyTasks.length === 0 ? (
            <p className="py-8 text-center text-sm opacity-60">{t.noRedRecMonthlyTasks}</p>
          ) : filteredRedRecMonthlyTasks.map((task) => {
            const percentage = Number(task.progress_percent || 0);
            const target = Number(task.target_count || 0);
            const completed = Number(task.completed_count || 0);
            const assigned = Number(task.assigned_count || 0);
            const deleteGoalKey = `redrec-task-delete-${task.id}`;
            return (
              <article key={task.id} className="rounded-2xl border border-[#D3CCC7]/15 p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h2 className="text-sm font-black">
                      {t[task.category] || task.title}
                    </h2>
                    <p className="mt-1 text-xs opacity-65">
                      {t[task.category] || task.category} · {task.month || month}
                    </p>
                    {task.description && (
                      <p className="mt-2 whitespace-pre-wrap text-xs leading-relaxed opacity-75">
                        {task.description}
                      </p>
                    )}
                  </div>
                </div>
                <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                  <div className="text-xs font-bold">
                    {task.progress_mode === 'percentage'
                      ? `${t.percentageProgress}: ${percentage}%`
                      : `${t.goalProgress}: ${completed} / ${target}`}
                    <p className="mt-1 text-[11px] font-normal opacity-55">
                      {t.completedTasks}: {completed} / {target}
                    </p>
                    <p className="mt-1 text-[11px] font-normal opacity-55">
                      {t.assignedTaskUnits}: {assigned} / {target}
                    </p>
                    {assigned > target && (
                      <p className="mt-1 text-[11px] font-bold text-amber-500">
                        {t.overAllocatedUnits}: {assigned - target}
                      </p>
                    )}
                    <p className="mt-1 text-[11px] font-normal opacity-55">
                      {t.linkedTaskCount}: {Number(task.linked_task_count || 0)}
                    </p>
                  </div>
                  <div className="h-[62px] w-[62px]">
                    <CircularProgressbar
                      value={percentage}
                      text={`${percentage}%`}
                      strokeWidth={9}
                      styles={buildStyles({
                        pathColor: 'var(--accent-red)',
                        textColor: 'currentColor',
                        trailColor: 'rgba(125, 125, 125, 0.18)',
                        textSize: '19px',
                        pathTransitionDuration: 0.35
                      })}
                    />
                  </div>
                </div>
              </article>
            );
          })}
          {error && <p role="alert" className="text-xs text-[#EF0606]">{error}</p>}
        </section>
      ) : taskType === 'long' ? (
        <section className="bento-card space-y-3 p-4">
          {filteredLongTasks.length === 0 ? (
            <p className="py-8 text-center text-sm opacity-60">{t.noLongTasks}</p>
          ) : filteredLongTasks.map((task) => {
            const clientName = lang === 'ar'
              ? task.client_name_ar
              : task.client_name_en || '—';
            const employeeName = lang === 'ar'
              ? task.employee_name_ar
              : task.employee_name_en || '—';
            const target = Number(task.target_count || 0);
            const completed = Number(task.completed_count || 0);
            const percentage = target > 0 ? Math.min(100, Math.round((completed / target) * 100)) : 0;
            const status = completed >= target
              ? t.goalCompletedStatus
              : completed > 0
                ? t.goalInProgress
                : t.goalNotStarted;

            return (
              <article key={task.id} className="rounded-2xl border border-[#D3CCC7]/15 p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h2 className="text-sm font-black">{task.title}</h2>
                    <p className="mt-1 text-xs opacity-65">
                      {clientName || '—'} · {employeeName || '—'}
                    </p>
                    <span className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-[#EF0606]/10 px-2.5 py-1 text-[11px] font-bold text-[#EF0606]">
                      <Target className="h-3 w-3" />
                      {t[task.category] || task.category}
                    </span>
                  </div>
                  {isAdmin && (
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => onOpenLongTaskModal(task)}
                        aria-label={t.editLongTask}
                        className="rounded-lg p-2 hover:bg-black/10 dark:hover:bg-white/10"
                      >
                        <Edit3 className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        disabled={pendingKey !== null}
                        onClick={() => setDeleteRequest({ id: task.id, type: 'long' })}
                        aria-label={t.delete}
                        className="rounded-lg p-2 text-[#EF0606] hover:bg-[#EF0606]/10 disabled:opacity-50"
                      >
                        {pendingKey === `long-task-delete-${task.id}` ? <LoadingSpinner /> : <Trash2 className="h-4 w-4" />}
                      </button>
                    </div>
                  )}
                </div>
                <div className="mt-4 flex items-center justify-between gap-3 text-xs">
                  <span className="font-bold">
                    {task.category === 'website'
                      ? `${t.websiteProgressPercent}: ${percentage}%`
                      : `${t.goalProgress}: ${completed} / ${target}`}
                  </span>
                  <span className={`font-bold ${completed >= target ? 'text-emerald-500' : 'opacity-70'}`}>{status}</span>
                </div>
                <div
                  className="mt-2 h-2 overflow-hidden rounded-full bg-black/10 dark:bg-white/10"
                  role="progressbar"
                  aria-valuemin={0}
                  aria-valuemax={target}
                  aria-valuenow={completed}
                  aria-label={`${t.goalProgress}: ${completed} / ${target}`}
                >
                  <div
                    className="h-full rounded-full bg-[#EF0606] transition-all"
                    style={{ width: `${percentage}%` }}
                  />
                </div>
                {task.notes && <p className="mt-3 whitespace-pre-wrap text-xs opacity-70">{task.notes}</p>}
                {!isAdmin && <p className="mt-3 text-[11px] opacity-50">{t.monthlyGoalReadOnly}</p>}
              </article>
            );
          })}
          {error && <p role="alert" className="text-xs text-[#EF0606]">{error}</p>}
        </section>
      ) : (
      <>
      {/* Top Filters & Actions */}
      <div dir="ltr" className="bento-card flex flex-col gap-3 p-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:p-4">
        <div className="grid w-full grid-cols-[1fr_0.9fr_1.2fr] gap-2 sm:flex sm:w-auto sm:flex-wrap sm:items-center sm:gap-2.5">
          <select dir={lang === 'ar' ? 'rtl' : 'ltr'} value={clientFilter} onChange={(e) => setClientFilter(e.target.value)} className={selectCls}>
            <option value="all" className="bg-black text-white">{t.allClients}</option>
            {clients.map((c) => (
              <option key={c.id} value={String(c.id)} className="bg-black text-white">
                {lang === 'ar' ? c.name_ar : c.name_en || '—'}
              </option>
            ))}
          </select>

          <select dir={lang === 'ar' ? 'rtl' : 'ltr'} value={empFilter} onChange={(e) => setEmpFilter(e.target.value)} className={selectCls}>
            <option value="all" className="bg-black text-white">{t.allEmployees}</option>
            {employees.map((emp) => (
              <option key={emp.id} value={String(emp.id)} className="bg-black text-white">
                {lang === 'ar' ? emp.name_ar : emp.name_en || '—'}
              </option>
            ))}
          </select>

          <select dir={lang === 'ar' ? 'rtl' : 'ltr'} value={catFilter} onChange={(e) => setCatFilter(e.target.value)} className={selectCls}>
            <option value="all" className="bg-black text-white">{t.allCategories}</option>
            {Object.keys(CATEGORY_ICON).map((cat) => (
              <option key={cat} value={cat} className="bg-black text-white">
                {t[cat]}
              </option>
            ))}
          </select>
        </div>

        <div className="flex w-full flex-wrap items-center justify-between gap-2 sm:w-auto sm:gap-2.5">
          <div className="inline-flex rounded-full border border-[#D3CCC7]/20 p-0.5">
            <button
              onClick={() => setViewMode('kanban')}
              className={`inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-bold cursor-pointer ${
                viewMode === 'kanban' ? 'bg-[#EF0606] text-white' : 'opacity-70'
              }`}
            >
              <LayoutGrid className="h-3.5 w-3.5" />
              <span dir={lang === 'ar' ? 'rtl' : 'ltr'}>{t.kanbanView}</span>
            </button>
            <button
              onClick={() => setViewMode('list')}
              className={`inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-bold cursor-pointer ${
                viewMode === 'list' ? 'bg-[#EF0606] text-white' : 'opacity-70'
              }`}
            >
              <List className="h-3.5 w-3.5" />
              <span dir={lang === 'ar' ? 'rtl' : 'ltr'}>{t.listView}</span>
            </button>
          </div>

          {isAdmin && (
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => onOpenTaskModal(null)}
                className="inline-flex items-center gap-2 rounded-full bg-[#EF0606] px-4 py-2 text-xs font-extrabold text-white shadow-[0_10px_25px_-6px_rgba(239,6,6,0.6)] transition hover:scale-[1.02] cursor-pointer"
              >
                <Plus className="h-4 w-4" />
                <span dir={lang === 'ar' ? 'rtl' : 'ltr'}>{t.addWeeklyTask}</span>
              </button>
              <button
                type="button"
                onClick={() => onOpenTaskModal({ task_type: 'single' })}
                className="inline-flex items-center gap-2 rounded-full border border-[#EF0606]/40 px-4 py-2 text-xs font-extrabold text-[#EF0606] transition hover:bg-[#EF0606]/10 cursor-pointer"
              >
                <Plus className="h-4 w-4" />
                <span dir={lang === 'ar' ? 'rtl' : 'ltr'}>{t.addSingleTask}</span>
              </button>
              <button
                type="button"
                onClick={() =>
                  onOpenTaskModal({ task_type: 'extra', is_additional: true })
                }
                className="inline-flex items-center gap-2 rounded-full border border-amber-500/40 px-4 py-2 text-xs font-extrabold text-amber-600 transition hover:bg-amber-500/10 cursor-pointer"
              >
                <Plus className="h-4 w-4" />
                <span dir={lang === 'ar' ? 'rtl' : 'ltr'}>{t.addExtraTask}</span>
              </button>
            </div>
          )}
        </div>
      </div>

      <p className="px-1 text-[11px] opacity-65">{t.taskSyncHint}</p>
      {error && <p className="px-1 text-xs text-[#EF0606]">{error}</p>}

      {/* Kanban Board */}
      {viewMode === 'kanban' ? (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4 xl:grid-cols-4">
          {STATUSES.map((st) => {
            const colTasks = displayedTasks.filter((tk) => tk.status === st);
            const columnColor =
              colTasks.length === 0
                ? 'border-[#D3CCC7]/25'
                : st === 'delivered'
                  ? 'border-[#86D3AD] bg-[#F3FBF7] dark:border-emerald-500/35 dark:bg-emerald-500/[0.025]'
                  : st === 'review'
                    ? 'border-[#F5D07A] bg-[#FFF9EB] dark:border-amber-400/35 dark:bg-amber-400/[0.025]'
                    : st === 'in_progress'
                      ? 'border-[#F3A0A0] bg-[#FFF5F5] dark:border-[#EF0606]/35 dark:bg-[#EF0606]/[0.025]'
                      : 'border-[#CBD5E1] bg-[#F8FAFC] dark:border-[#D3CCC7]/20 dark:bg-white/[0.025]';
            return (
              <div key={st} className={`bento-card flex flex-col border p-3 sm:p-4 ${columnColor}`}>
                <div className="mb-3 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span
                      className={`h-2.5 w-2.5 rounded-full ${
                        st === 'delivered'
                          ? 'bg-emerald-500'
                          : st === 'review'
                          ? 'bg-amber-400'
                          : st === 'in_progress'
                          ? 'bg-[#EF0606]'
                          : 'bg-[#D3CCC7]'
                      }`}
                    />
                    <span className="text-sm font-extrabold">{t[st]}</span>
                  </div>
                  <span className="num-tabular rounded-full bg-black/10 px-2.5 py-0.5 text-[11px] font-bold dark:bg-white/10">
                    {colTasks.length}
                  </span>
                </div>

                <div className="max-h-[50.25rem] space-y-3 overflow-y-auto overscroll-y-auto pe-1">
                  {colTasks.map((tk) => {
                    const isMonthlyTask = tk.taskType === 'monthly';
                    const monthlyCompleted = Number(tk.completed_count || 0);
                    const monthlyTarget = Number(tk.target_count || 0);
                    const Icon = CATEGORY_ICON[tk.category] || Layers;
                    const clientName = lang === 'ar' ? tk.client_name_ar : tk.client_name_en || '—';
                    const empName = lang === 'ar' ? tk.employee_name_ar : tk.employee_name_en || '—';

                    return (
                      <div
                        key={`${tk.taskType}-${tk.id}`}
                        role="button"
                        tabIndex={0}
                        aria-label={`${t.taskDetails}: ${tk.title}`}
                        onClick={() =>
                          isMonthlyTask
                            ? onOpenLongTaskModal(tk)
                            : onOpenTaskModal(tk)
                        }
                        onKeyDown={(event) => {
                          if (event.key === 'Enter' || event.key === ' ') {
                            event.preventDefault();
                            isMonthlyTask
                              ? onOpenLongTaskModal(tk)
                              : onOpenTaskModal(tk);
                          }
                        }}
                        className={`flex h-48 flex-col cursor-pointer overflow-hidden rounded-2xl border p-3 transition hover:-translate-y-0.5 hover:shadow-md ${
                          st === 'delivered'
                            ? 'border-[#86D3AD] bg-[#EAF8F1] dark:border-emerald-500/25 dark:bg-emerald-500/[0.08]'
                            : st === 'review'
                              ? 'border-[#F5D07A] bg-[#FFF8E8] dark:border-amber-400/25 dark:bg-amber-400/[0.08]'
                              : st === 'in_progress'
                                ? 'border-[#F3A0A0] bg-[#FFF3F3] dark:border-[#EF0606]/30 dark:bg-[#EF0606]/[0.08]'
                                : 'border-[#CBD5E1] bg-white dark:border-white/15 dark:bg-white/[0.03]'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <span className="inline-flex items-center gap-1 rounded-full bg-[#EF0606] px-2.5 py-0.5 text-[10px] font-bold text-white">
                            <Icon className="h-3 w-3" />
                            <span className="truncate">{t[tk.category] || tk.category}</span>
                          </span>
                          {isMonthlyTask ? (
                            <span className="rounded-full bg-amber-500/15 px-2 py-0.5 text-[10px] font-bold text-amber-600 dark:text-amber-400">
                              {t.monthlyTaskLabel}
                            </span>
                          ) : (
                            <span
                              className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                                tk.priority === 'high'
                                  ? 'priority-high text-white'
                                  : tk.priority === 'medium'
                                  ? 'bg-amber-500/20 text-amber-500'
                                  : 'bg-black/10 dark:bg-white/10 opacity-75'
                              }`}
                            >
                              {t[tk.priority] || tk.priority}
                            </span>
                          )}
                        </div>

                        <h4 className="mt-2 line-clamp-2 text-sm font-bold leading-snug">
                          {tk.title}
                        </h4>
                        {isMonthlyTask && (
                          <p className="mt-1 text-xs font-semibold opacity-70">
                            {t.goalProgress}: {monthlyCompleted} / {monthlyTarget}
                          </p>
                        )}
                        {clientName && (
                          <div className="mt-1 truncate text-xs opacity-70">
                            {clientName}
                          </div>
                        )}

                        <div className="mt-2 flex items-center justify-between gap-2 text-[11px]">
                          <span className="inline-flex min-w-0 items-center gap-1.5 font-semibold">
                            <span
                              className="h-2.5 w-2.5 rounded-full"
                              style={{ backgroundColor: tk.employee_color || '#EF0606' }}
                            />
                            <span className="truncate">{empName || '—'}</span>
                          </span>
                          {(tk.due_date || tk.start_date || (isMonthlyTask && tk.month)) && (
                            <span className="num-tabular max-w-[45%] shrink-0 truncate opacity-60">
                              {isMonthlyTask
                                ? tk.month
                                : tk.task_type === 'weekly' && tk.start_date && tk.end_date
                                  ? `${tk.start_date} – ${tk.end_date}`
                                  : tk.due_date}
                            </span>
                          )}
                        </div>

                        <div className="mt-auto flex items-center justify-between gap-2 border-t border-[#D3CCC7]/15 pt-2">
                          <div className="flex items-center gap-1.5">
                            {isAdmin && !isMonthlyTask ? <select
                              value={tk.status}
                              disabled={pendingKey !== null}
                              onClick={(event) => event.stopPropagation()}
                              onKeyDown={(event) => event.stopPropagation()}
                              onChange={(e) => updateStatus(tk, e.target.value)}
                              className="rounded-lg border border-[#D3CCC7]/20 bg-transparent px-2 py-1 text-[11px] font-bold outline-none focus:border-[#EF0606] disabled:opacity-60"
                            >
                              {STATUSES.map((opt) => (
                                <option key={opt} value={opt} className="bg-black text-white">
                                  {t[opt]}
                                </option>
                              ))}
                            </select> : <span className="text-[11px] font-bold">{t[tk.status]}</span>}
                            {!isMonthlyTask && pendingKey === statusKey(tk.id) && <LoadingSpinner />}
                          </div>

                          {isAdmin && <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={(event) => {
                                event.stopPropagation();
                                isMonthlyTask
                                  ? onOpenLongTaskModal(tk)
                                  : onOpenTaskModal(tk);
                              }}
                              onKeyDown={(event) => event.stopPropagation()}
                              className="rounded-lg p-1 hover:bg-black/10 dark:hover:bg-white/10 cursor-pointer"
                            >
                              <Edit3 className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              disabled={pendingKey !== null}
                              onClick={(event) => {
                                event.stopPropagation();
                                setDeleteRequest({
                                  id: tk.id,
                                  type: isMonthlyTask ? 'long' : 'daily',
                                });
                              }}
                              onKeyDown={(event) => event.stopPropagation()}
                              className="rounded-lg p-1 text-[#EF0606] hover:bg-[#EF0606]/10 disabled:opacity-50 cursor-pointer"
                            >
                              {pendingKey === (isMonthlyTask
                                ? `long-task-delete-${tk.id}`
                                : deleteKey(tk.id)) ? (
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
              </div>
            );
          })}
        </div>
      ) : (
        <div className="bento-card overflow-x-auto p-3 sm:p-4">
          <table className="w-full min-w-[52rem] table-fixed text-xs">
            <colgroup>
              <col className="w-40" />
              <col className="w-36" />
              <col className="w-32" />
              <col className="w-24" />
              <col className="w-32" />
              <col className="w-28" />
              <col className="w-16" />
            </colgroup>
            <thead className="sticky top-0 z-10 bg-[#EF0606] text-white">
              <tr className="border-b border-white/20 text-xs font-bold">
                <th className="p-2.5 text-start">{t.taskTitle}</th>
                <th className="p-2.5 text-start">{t.client}</th>
                <th className="p-2.5 text-start">{t.employee}</th>
                <th className="p-2.5 text-start">{t.category}</th>
                <th className="p-2.5 text-start">{t.dueDate}</th>
                <th className="p-2.5 text-start">{t.status}</th>
                <th className="p-2.5 text-end"></th>
              </tr>
            </thead>
            <tbody>
              {displayedTasks.map((tk) => {
                const isMonthlyTask = tk.taskType === 'monthly';
                const completed = Number(tk.completed_count || 0);
                const target = Number(tk.target_count || 0);
                return (
                  <tr
                    key={`${tk.taskType}-${tk.id}`}
                    role="button"
                    tabIndex={0}
                    onClick={() =>
                      isMonthlyTask
                        ? onOpenLongTaskModal(tk)
                        : onOpenTaskModal(tk)
                    }
                    onKeyDown={(event) => {
                      if (event.key === 'Enter' || event.key === ' ') {
                        event.preventDefault();
                        isMonthlyTask
                          ? onOpenLongTaskModal(tk)
                          : onOpenTaskModal(tk);
                      }
                    }}
                    className="cursor-pointer border-b border-[#D3CCC7]/10 hover:bg-black/[0.02] dark:hover:bg-white/[0.02]"
                  >
                    <td className="p-2.5 align-middle">
                      <span className="block text-xs font-semibold leading-snug">{tk.title}</span>
                      {isMonthlyTask && (
                        <span className="mt-1 inline-flex rounded-full bg-amber-500/15 px-2 py-0.5 text-[10px] font-bold text-amber-600 dark:text-amber-400">
                          {t.monthlyTaskLabel}
                        </span>
                      )}
                    </td>
                    <td className="break-words p-2.5 text-xs">
                      {lang === 'ar'
                        ? tk.client_name_ar || tk.client_name_en || '—'
                        : tk.client_name_en || '—'}
                    </td>
                    <td className="break-words p-2.5 text-xs">
                      {lang === 'ar'
                        ? tk.employee_name_ar || tk.employee_name_en || '—'
                        : tk.employee_name_en || '—'}
                    </td>
                    <td className="break-words p-2.5 text-xs font-semibold text-[#EF0606]">
                      {t[tk.category] || tk.category}
                    </td>
                    <td className="p-2.5 num-tabular text-xs leading-snug opacity-70">
                      {isMonthlyTask
                        ? tk.month
                        : tk.task_type === 'weekly' && tk.start_date && tk.end_date
                          ? `${tk.start_date} – ${tk.end_date}`
                          : tk.due_date || '—'}
                    </td>
                    <td className="p-2.5">
                      <div className="flex items-center gap-1.5">
                        {isMonthlyTask
                          ? <span className="whitespace-nowrap text-xs font-bold">{t[tk.status]} · {completed}/{target}</span>
                          : isAdmin ? <select
                              value={tk.status}
                              disabled={pendingKey !== null}
                              onClick={(event) => event.stopPropagation()}
                              onKeyDown={(event) => event.stopPropagation()}
                              onChange={(e) => updateStatus(tk, e.target.value)}
                              className="rounded-lg border border-[#D3CCC7]/20 bg-transparent px-2 py-1 text-xs font-bold disabled:opacity-60"
                            >
                              {STATUSES.map((opt) => (
                                <option key={opt} value={opt} className="bg-black text-white">{t[opt]}</option>
                              ))}
                            </select>
                            : <span className="text-xs font-bold">{t[tk.status]}</span>}
                        {!isMonthlyTask && pendingKey === statusKey(tk.id) && <LoadingSpinner />}
                      </div>
                    </td>
                    <td className="p-2.5 text-end">
                      {isAdmin && <div className="inline-flex gap-1">
                        <button
                          type="button"
                          onClick={(event) => {
                            event.stopPropagation();
                            isMonthlyTask
                              ? onOpenLongTaskModal(tk)
                              : onOpenTaskModal(tk);
                          }}
                          onKeyDown={(event) => event.stopPropagation()}
                          className="rounded-lg p-1.5 hover:bg-black/10 dark:hover:bg-white/10 cursor-pointer"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={pendingKey !== null}
                          onClick={(event) => {
                            event.stopPropagation();
                            setDeleteRequest({
                              id: tk.id,
                              type: isMonthlyTask ? 'long' : 'daily',
                            });
                          }}
                          className="rounded-lg p-1.5 text-[#EF0606] hover:bg-[#EF0606]/10 disabled:opacity-50 cursor-pointer"
                        >
                          {pendingKey === (isMonthlyTask
                            ? `long-task-delete-${tk.id}`
                            : deleteKey(tk.id)) ? (
                            <LoadingSpinner />
                          ) : (
                            <Trash2 className="h-3.5 w-3.5" />
                          )}
                        </button>
                      </div>}
                    </td>
                  </tr>
                );
              })}
              {displayedTasks.length === 0 && (
                <tr>
                  <td colSpan={7} className="p-8 text-center text-sm opacity-60">
                    {t.noTasksForMonth}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}
      </>
      )}
      {deleteRequest && (
        <ConfirmDialog
          title={t.confirmDeleteTitle}
          message={
            deleteRequest.type === 'long'
              ? t.confirmDeleteLongTask
              : deleteRequest.type === 'redrec'
                ? t.confirmDeleteRedRecMonthlyTask
                : t.confirmDeleteTask
          }
          t={t}
          lang={lang}
          error={error}
          pending={pendingKey === (deleteRequest.type === 'long'
            ? `long-task-delete-${deleteRequest.id}`
            : deleteRequest.type === 'redrec'
              ? `redrec-task-delete-${deleteRequest.id}`
              : deleteKey(deleteRequest.id))}
          onCancel={() => setDeleteRequest(null)}
          onConfirm={confirmDelete}
        />
      )}
    </div>
  );
}
