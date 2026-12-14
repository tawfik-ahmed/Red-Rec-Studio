export const PACKAGE_FIELD_BY_CATEGORY = {
  videos: 'pkg_videos',
  shooting: 'pkg_shooting',
  content: 'pkg_content',
  designs: 'pkg_designs',
  stories: 'pkg_stories',
  posts: 'pkg_posts'
};

export function getAssignedPackageUnits({
  clientId,
  category,
  tasks,
  longTasks,
  excludeTaskId,
  excludeLongTaskId
}) {
  const taskUnits = tasks
    .filter((task) =>
      Number(task.client_id) === Number(clientId) &&
      task.category === category &&
      task.task_type !== 'extra' &&
      !Number(task.is_additional || 0) &&
      Number(task.id) !== Number(excludeTaskId)
    )
    .length;
  const longTaskUnits = longTasks
    .filter((task) =>
      Number(task.client_id) === Number(clientId) &&
      task.category === category &&
      Number(task.id) !== Number(excludeLongTaskId)
    )
    .reduce(
      (total, task) =>
        total + Math.max(
          0,
          Number(task.target_count || 0) - Number(task.extra_count || 0)
        ),
      0
    );

  return taskUnits + longTaskUnits;
}

export function formatPackageOverflowMessage(
  template,
  { extraCount, totalCount, packageCount, categoryLabel }
) {
  return template
    .replace('{extra}', String(extraCount))
    .replace('{total}', String(totalCount))
    .replace('{category}', categoryLabel)
    .replace('{package}', String(packageCount));
}
