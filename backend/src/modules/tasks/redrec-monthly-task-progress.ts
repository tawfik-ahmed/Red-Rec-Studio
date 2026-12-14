import { Client } from '../clients/schemas/client.schema';
import { LongTask } from './schemas/long-task.schema';
import { RedRecMonthlyTask } from './schemas/redrec-monthly-task.schema';
import { Task } from './schemas/task.schema';

export const PACKAGE_FIELD_BY_CATEGORY: Record<string, keyof Client> = {
  videos: 'pkg_videos',
  shooting: 'pkg_shooting',
  content: 'pkg_content',
  designs: 'pkg_designs',
  stories: 'pkg_stories',
  posts: 'pkg_posts',
};

export function calculateRedRecMonthlyTaskProgress(
  goal: RedRecMonthlyTask,
  tasks: Task[],
  longTasks: Array<Omit<LongTask, 'progress_synced_count'>>,
  clients: Client[],
) {
  const activeClients = clients.filter((client) => client.status === 'active');
  const activeClientIds = new Set(activeClients.map((client) => client.id));
  const linkedTasks = tasks.filter(
    (task) =>
      task.client_id !== null &&
      task.employee_id !== null &&
      activeClientIds.has(Number(task.client_id)) &&
      !Number(task.is_additional || 0) &&
      task.category === goal.category &&
      task.month === goal.month,
  );
  const linkedLongTasks = longTasks.filter(
    (task) =>
      activeClientIds.has(Number(task.client_id)) &&
      task.category === goal.category &&
      task.month === goal.month,
  );
  const completedCount =
    linkedTasks.filter((task) => task.status === 'delivered').length +
    linkedLongTasks.reduce(
      (total, task) => total + Number(task.completed_count || 0),
      0,
    );
  const assignedCount =
    linkedTasks.length +
    linkedLongTasks.reduce(
      (total, task) => total + Number(task.target_count || 0),
      0,
    );
  const packageField = PACKAGE_FIELD_BY_CATEGORY[goal.category];
  const target = packageField
    ? activeClients.reduce(
        (total, client) => total + Number(client[packageField] || 0),
        0,
      )
    : Number(goal.target_count || 0);

  return {
    ...goal,
    target_count: target,
    completed_count: completedCount,
    assigned_count: assignedCount,
    progress_percent: target
      ? Math.min(100, Math.round((completedCount / target) * 100))
      : 0,
    linked_task_count: linkedTasks.length + linkedLongTasks.length,
  };
}
