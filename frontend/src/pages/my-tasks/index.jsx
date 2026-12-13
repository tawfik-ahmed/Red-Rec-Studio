import React from 'react';
import { useOutletContext } from 'react-router-dom';
import {
  CheckCircle2,
  Clock3,
  Target
} from 'lucide-react';
import { formatMonthLabel } from '../../i18n';

function TaskCard({ task, t, lang, onOpen }) {
  const completed = Number(task.completed_count || 0);
  const target = Number(task.target_count || 0);
  const isMonthly = task.taskType === 'monthly';
  const isCompleted =
    task.status === 'delivered' ||
    (isMonthly && target > 0 && completed >= target);
  const clientName = lang === 'ar'
    ? task.client_name_ar || task.client_name_en || '—'
    : task.client_name_en || task.client_name_ar || '—';

  return (
    <button
      type="button"
      onClick={onOpen}
      className={`my-task-card flex w-full items-center justify-between gap-3 rounded-2xl border p-4 text-start transition hover:-translate-y-0.5 hover:shadow-lg ${
        isCompleted
          ? 'my-task-card-completed border-[#86D3AD] bg-[#EAF8F1] dark:border-emerald-500/25 dark:bg-emerald-500/[0.08]'
          : 'my-task-card-incomplete border-[#F5D07A] bg-[#FFF8E8] dark:border-amber-500/30 dark:bg-amber-500/[0.08]'
      }`}
    >
      <span className="min-w-0">
        <span className={`my-task-title block truncate text-sm font-black ${isCompleted ? '' : 'text-white'}`}>
          {task.title}
        </span>
        <span className={`my-task-description mt-1 block text-xs ${isCompleted ? 'opacity-65' : 'text-white opacity-100'}`}>
          {clientName} · {t[task.category] || task.category}
        </span>
        {isMonthly && (
          <span className="mt-2 inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-2 py-0.5 text-[10px] font-bold text-amber-500">
            <Target className="h-3 w-3" />
            {t.monthlyTaskLabel} · {completed}/{target}
          </span>
        )}
      </span>
      <span
        className={`my-task-status shrink-0 rounded-full px-3 py-1 text-[10px] font-bold ${
          isCompleted
            ? 'my-task-status-completed bg-[#D9F3E6] text-[#096B3C] dark:bg-emerald-500/15 dark:text-emerald-400'
            : 'my-task-status-incomplete bg-[#FFF0C7] text-[#8A4B08] dark:bg-amber-500/15 dark:text-amber-400'
        }`}
      >
        {isMonthly
          ? completed >= target
            ? t.goalCompletedStatus
            : completed > 0
              ? t.goalInProgress
              : t.goalNotStarted
          : t[task.status] || task.status}
      </span>
    </button>
  );
}

export default function MyTasksPage() {
  const { myTasks } = useOutletContext();
  const {
    snapshot,
    employeeId,
    t,
    lang,
    month,
    onOpenTaskModal,
    onOpenLongTaskModal
  } = myTasks;
  const tasks = snapshot?.tasks || [];
  const longTasks = snapshot?.longTasks || [];
  const employeeTasks = [
    ...tasks
      .filter((task) => Number(task.employee_id) === Number(employeeId))
      .map((task) => ({ ...task, taskType: 'daily' })),
    ...longTasks
      .filter((task) => Number(task.employee_id) === Number(employeeId))
      .map((task) => ({
        ...task,
        taskType: 'monthly',
        status:
          Number(task.completed_count || 0) >= Number(task.target_count || 0)
            ? 'delivered'
            : Number(task.completed_count || 0) > 0
              ? 'in_progress'
              : 'todo'
      }))
  ];
  const completedTasks = employeeTasks.filter(
    (task) =>
      task.status === 'delivered' ||
      (task.taskType === 'monthly' &&
        Number(task.completed_count || 0) >= Number(task.target_count || 0))
  );
  const incompleteTasks = employeeTasks.filter(
    (task) => !completedTasks.includes(task)
  );

  const openTask = (task) =>
    task.taskType === 'monthly'
      ? onOpenLongTaskModal(task)
      : onOpenTaskModal(task);

  return (
    <div className="mx-auto max-w-5xl space-y-5 pb-28">
      <header className="bento-card flex flex-wrap items-center justify-between gap-3 p-5 sm:p-6">
        <div>
          <h1 className="text-xl font-black">{t.myTasks}</h1>
          <p className="mt-1 text-xs opacity-60">{formatMonthLabel(month, lang)}</p>
        </div>
        <span className="rounded-full bg-[#EF0606] px-3 py-1.5 text-xs font-bold text-white">
          {employeeTasks.length} {t.tasksCount}
        </span>
      </header>

      <section className="grid gap-5 lg:grid-cols-2">
        <div className="bento-card p-5 sm:p-6">
          <h2 className="flex items-center gap-2 text-sm font-black text-[#096B3C] dark:text-emerald-400">
            <CheckCircle2 className="h-4 w-4" />
            {t.completedTasks}
            <span className="opacity-70">({completedTasks.length})</span>
          </h2>
          <div className="mt-4 max-h-[65vh] space-y-3 overflow-y-auto overscroll-y-auto pe-1">
            {completedTasks.length === 0 ? (
              <p className="rounded-xl border border-dashed border-[#D3CCC7]/20 px-4 py-8 text-center text-sm opacity-60">
                {t.noProfileTasks}
              </p>
            ) : completedTasks.map((task) => (
              <TaskCard
                key={`${task.taskType}-${task.id}`}
                task={task}
                t={t}
                lang={lang}
                onOpen={() => openTask(task)}
              />
            ))}
          </div>
        </div>

        <div className="bento-card p-5 sm:p-6">
          <h2 className="flex items-center gap-2 text-sm font-black text-[#B45309] dark:text-amber-400">
            <Clock3 className="h-4 w-4" />
            {t.incompleteTasks}
            <span className="opacity-70">({incompleteTasks.length})</span>
          </h2>
          <div className="mt-4 max-h-[65vh] space-y-3 overflow-y-auto overscroll-y-auto pe-1">
            {incompleteTasks.length === 0 ? (
              <p className="rounded-xl border border-dashed border-[#D3CCC7]/20 px-4 py-8 text-center text-sm opacity-60">
                {t.noProfileTasks}
              </p>
            ) : incompleteTasks.map((task) => (
              <TaskCard
                key={`${task.taskType}-${task.id}`}
                task={task}
                t={t}
                lang={lang}
                onOpen={() => openTask(task)}
              />
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
