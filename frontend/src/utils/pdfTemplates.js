import { formatMoney, formatMonthLabel } from '../i18n';
import { getLocalizedField } from './localizedFields';

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function buildClientStatementHtml({ client, month, brandAssets, lang }) {
  const isAr = lang === 'ar';
  const dir = isAr ? 'rtl' : 'ltr';
  const monthText = formatMonthLabel(month, lang);
  const clientName = isAr ? client.name_ar : (client.name_en || '—');
  const clientCategory = getLocalizedField({
    arabic: client.category_ar,
    english: client.category_en,
    legacy: client.category
  }, lang);
  const issuedDate = new Date().toISOString().slice(0, 10);

  const pkgRows = [
    { key: 'videos', label: isAr ? 'فيديوهات (Videos)' : 'Videos', target: client.pkg_videos, done: client.done_videos },
    { key: 'shooting', label: isAr ? 'أيام/جلسات تصوير (Shooting)' : 'Shooting', target: client.pkg_shooting, done: client.done_shooting },
    { key: 'content', label: isAr ? 'أفكار ومحتوى (Content)' : 'Content Ideas', target: client.pkg_content, done: client.done_content },
    { key: 'designs', label: isAr ? 'ديزاينات (Designs)' : 'Designs', target: client.pkg_designs, done: client.done_designs },
    { key: 'stories', label: isAr ? 'ستوريهات (Stories)' : 'Stories', target: client.pkg_stories, done: client.done_stories },
    { key: 'posts', label: isAr ? 'بوستات (Posts)' : 'Posts', target: client.pkg_posts, done: client.done_posts }
  ].filter((r) => r.target > 0 || r.done > 0);

  const paymentsHtml = (client.payments || []).length
    ? client.payments
        .map(
          (p) => `
      <tr>
        <td><bdi dir="ltr">${escapeHtml(p.payment_date)}</bdi></td>
        <td>${escapeHtml(p.method)}</td>
        <td>${escapeHtml(p.notes || '—')}</td>
        <td class="num"><strong>${formatMoney(p.amount)} EGP</strong></td>
      </tr>`
        )
        .join('')
    : `<tr><td colspan="4" style="text-align:center;color:#777;">${isAr ? 'لا توجد دفعات مسجلة هذا الشهر' : 'No payments recorded for this month'}</td></tr>`;

  return `<!doctype html>
<html lang="${lang}" dir="${dir}">
<head>
<meta charset="utf-8" />
<style>
  * { box-sizing: border-box; font-family: 'Segoe UI', Tahoma, Arial, sans-serif; }
  body { margin: 0; padding: 17mm; background: #fff; color: #20252b; font-size: 11px; line-height: 1.55; }
  .header { display: flex; justify-content: space-between; align-items: center; padding: 0 0 14px; background: #fff; color: #20252b; border-bottom: 3px solid #EF0606; margin-bottom: 18px; }
  .brand-box { display: flex; align-items: center; gap: 14px; }
  .brand-box img { width: 180px; height: 40px; object-fit: cover; object-position: center 80%; border-radius: 4px; }
  .brand-name { font-size: 20px; font-weight: 800; letter-spacing: .02em; }
  .doc-title { text-align: ${isAr ? 'left' : 'right'}; }
  .doc-title h1 { margin: 0; font-size: 19px; color: #171a1e; }
  .doc-title p { margin: 3px 0 0; font-size: 11px; color: #69727d; }
  .accent-bar { display: none; }
  .client-card { display: flex; justify-content: space-between; align-items: center; background: #f7f8fa; padding: 16px 18px; border-radius: 12px; border: 1px solid #e1e5ea; margin-bottom: 18px; }
  .client-info { display: flex; align-items: center; gap: 14px; }
  .client-logo { width: 58px; height: 58px; border-radius: 12px; background: #20252b; color: #fff; display: flex; align-items: center; justify-content: center; font-weight: 800; font-size: 20px; overflow: hidden; }
  .client-logo img { width: 100%; height: 100%; object-fit: cover; }
  .client-card, .summary-grid, .sum-box { break-inside: avoid; page-break-inside: avoid; }
  .summary-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; margin-bottom: 22px; }
  .sum-box { border: 1px solid #e1e5ea; border-radius: 11px; padding: 13px 15px; background: #fff; }
  .sum-box.dark { background: #20252b; color: #fff; border-color: #20252b; }
  .sum-box.red { border-color: #f2b7b7; background: #fff7f7; }
  .sum-label { font-size: 10px; color: #69727d; margin-bottom: 5px; }
  .sum-box.dark .sum-label { color: #c5cbd1; }
  .sum-val { font-size: 20px; font-weight: 800; }
  h2 { font-size: 13px; margin: 18px 0 9px; border-${isAr ? 'right' : 'left'}: 3px solid #EF0606; padding-${isAr ? 'right' : 'left'}: 9px; }
  table { width: 100%; border-collapse: collapse; margin-bottom: 16px; font-size: 10px; }
  thead { display: table-header-group; }
  tr { break-inside: avoid; page-break-inside: avoid; }
  th { background: #f1f3f5; color: #3a424b; text-align: ${isAr ? 'right' : 'left'}; padding: 9px 10px; border-bottom: 1px solid #dfe3e8; }
  td { padding: 9px 10px; border-bottom: 1px solid #edf0f2; vertical-align: top; }
  .num { font-variant-numeric: tabular-nums; direction: ltr; unicode-bidi: isolate; text-align: right; white-space: nowrap; }
  .status { display: inline-block; border-radius: 20px; padding: 3px 9px; background: #fff0f0; color: #c91d1d; font-weight: 700; }
  .footer { margin-top: 25px; padding-top: 11px; border-top: 1px solid #e1e5ea; display: flex; justify-content: space-between; gap: 12px; font-size: 9px; color: #69727d; }
  @media print { body { padding: 15mm; } }
</style>
</head>
<body>
  <div class="header">
    <div class="brand-box">
      ${brandAssets?.wordmarkDark ? `<img src="${escapeHtml(brandAssets.wordmarkDark)}" alt="RedRec Studios" />` : `<strong class="brand-name">RedRec Studios</strong>`}
    </div>
    <div class="doc-title">
      <h1>${isAr ? 'كشف حساب وباقة شهرية' : 'Monthly Client Statement'}</h1>
      <p>${isAr ? 'الفترة:' : 'Reporting period:'} ${escapeHtml(monthText)}</p>
    </div>
  </div>
  <div class="accent-bar"></div>

  <div class="client-card">
    <div class="client-info">
      <div class="client-logo">
        ${client.logo_url ? `<img src="${escapeHtml(client.logo_url)}" alt="${escapeHtml(clientName)}" />` : escapeHtml((clientName || 'C').slice(0, 2))}
      </div>
      <div>
        <div style="font-size:18px;font-weight:800;">${escapeHtml(clientName)}</div>
        <div style="font-size:11px;color:#69727d;margin-top:3px;">
          ${escapeHtml(clientCategory)}
          ${client.phone ? ` · <bdi dir="ltr" lang="en">${escapeHtml(client.phone)}</bdi>` : ''}
        </div>
      </div>
    </div>
    <div style="text-align:${isAr ? 'left' : 'right'};font-size:10px;color:#69727d;">
      <div>${isAr ? 'تاريخ الإصدار:' : 'Issued:'} <bdi dir="ltr">${issuedDate}</bdi></div>
      <div style="margin-top:5px;">${isAr ? 'حالة الحساب:' : 'Account status:'}
        <span class="status">${client.remaining_amount <= 0 ? (isAr ? 'مدفوع بالكامل' : 'Paid in full') : (isAr ? 'رصيد مستحق' : 'Balance due')}</span>
      </div>
    </div>
  </div>

  <div class="summary-grid">
    <div class="sum-box dark">
      <div class="sum-label">${isAr ? 'قيمة الباقة الشهرية' : 'Monthly Retainer'}</div>
      <div class="sum-val num">${formatMoney(client.effective_fee)} EGP</div>
    </div>
    <div class="sum-box">
      <div class="sum-label">${isAr ? 'إجمالي المدفوع' : 'Total Paid'}</div>
      <div class="sum-val num" style="color:#059669;">${formatMoney(client.paid_amount)} EGP</div>
    </div>
    <div class="sum-box red">
      <div class="sum-label">${isAr ? 'المتبقي المستحق' : 'Remaining Balance'}</div>
      <div class="sum-val num" style="color:#EF0606;">${formatMoney(client.remaining_amount)} EGP</div>
    </div>
  </div>

  <h2>${isAr ? 'تفاصيل تنفيذ الباقة الشهرية' : 'Monthly Package Deliverables'}</h2>
  <table>
    <thead>
      <tr>
        <th>${isAr ? 'البند' : 'Deliverable'}</th>
        <th>${isAr ? 'المطلوب في الباقة' : 'Package Target'}</th>
        <th>${isAr ? 'تم تنفيذه' : 'Delivered'}</th>
        <th>${isAr ? 'المتبقي' : 'Remaining'}</th>
        <th>${isAr ? 'نسبة الإنجاز' : 'Completion'}</th>
      </tr>
    </thead>
    <tbody>
      ${pkgRows
        .map((r) => {
          const pct = r.target > 0 ? Math.min(100, Math.round((r.done / r.target) * 100)) : 100;
          const rem = Math.max(0, r.target - r.done);
          return `<tr>
            <td><strong>${escapeHtml(r.label)}</strong></td>
            <td class="num">${r.target}</td>
            <td class="num">${r.done}</td>
            <td class="num">${rem}</td>
            <td class="num"><strong>${pct}%</strong></td>
          </tr>`;
        })
        .join('')}
    </tbody>
  </table>

  <h2>${isAr ? 'سجل الدفعات' : 'Payments History'}</h2>
  <table>
    <thead>
      <tr>
        <th>${isAr ? 'التاريخ' : 'Date'}</th>
        <th>${isAr ? 'طريقة الدفع' : 'Method'}</th>
        <th>${isAr ? 'ملاحظات' : 'Notes'}</th>
        <th>${isAr ? 'المبلغ' : 'Amount'}</th>
      </tr>
    </thead>
    <tbody>
      ${paymentsHtml}
    </tbody>
  </table>

  <div class="footer">
    <span>RedRec Studios — Agency Management System</span>
    <span>${isAr ? 'تاريخ الإنشاء' : 'Generated'}: <bdi dir="ltr">${issuedDate}</bdi> · ${escapeHtml(monthText)}</span>
  </div>
</body>
</html>`;
}

export function buildEmployeeSlipHtml({ employee, tasks, month, brandAssets, lang }) {
  const isAr = lang === 'ar';
  const dir = isAr ? 'rtl' : 'ltr';
  const monthText = formatMonthLabel(month, lang);
  const responsibilities = getLocalizedField({
    arabic: employee.responsibilities_ar,
    english: employee.responsibilities_en,
    legacy: employee.responsibilities
  }, lang);
  const empName = isAr ? employee.name_ar : (employee.name_en || '—');
  const issuedDate = new Date().toISOString().slice(0, 10);
  const statusLabels = isAr
    ? { todo: 'جديدة', in_progress: 'قيد التنفيذ', review: 'مراجعة', delivered: 'مكتملة' }
    : { todo: 'To do', in_progress: 'In progress', review: 'In review', delivered: 'Completed' };
  const categoryLabels = isAr
    ? { videos: 'فيديوهات', shooting: 'تصوير', content: 'محتوى', designs: 'تصميمات', stories: 'قصص', posts: 'منشورات', other: 'أخرى', website: 'موقع إلكتروني' }
    : { videos: 'Videos', shooting: 'Shooting', content: 'Content', designs: 'Designs', stories: 'Stories', posts: 'Posts', other: 'Other', website: 'Website' };

  const empTasks = (tasks || []).filter((t) => Number(t.employee_id) === Number(employee.id));
  const completedTasks = empTasks.filter((task) => task.status === 'delivered').length;
  const tasksRows = empTasks.length
    ? empTasks
        .map(
          (t) => `<tr>
            <td>${escapeHtml(t.title)}</td>
            <td>${escapeHtml(isAr ? t.client_name_ar : (t.client_name_en || '—'))}</td>
            <td>${escapeHtml(categoryLabels[t.category] || t.category)}</td>
            <td class="num">${escapeHtml(t.due_date || '—')}</td>
            <td>${escapeHtml(statusLabels[t.status] || t.status)}</td>
          </tr>`
        )
        .join('')
    : `<tr><td colspan="5" style="text-align:center;color:#777;">${isAr ? 'لا توجد مهام مسجلة لهذا الشهر' : 'No tasks assigned for this month'}</td></tr>`;

  return `<!doctype html>
<html lang="${lang}" dir="${dir}">
<head>
<meta charset="utf-8" />
<style>
  * { box-sizing: border-box; font-family: 'Segoe UI', Tahoma, Arial, sans-serif; }
  body { margin: 0; padding: 17mm; background: #fff; color: #20252b; font-size: 11px; line-height: 1.55; }
  .header { display: flex; justify-content: space-between; align-items: center; padding: 0 0 14px; background: #fff; color: #20252b; border-bottom: 3px solid #EF0606; margin-bottom: 18px; }
  .brand-box img { width: 180px; height: 40px; object-fit: cover; object-position: center 80%; border-radius: 4px; }
  .brand-name { font-size: 20px; font-weight: 800; letter-spacing: .02em; }
  .doc-title { text-align: ${isAr ? 'left' : 'right'}; }
  .doc-title h1 { margin: 0; font-size: 19px; color: #171a1e; }
  .doc-title p { margin: 3px 0 0; font-size: 11px; color: #69727d; }
  .accent-bar { display: none; }
  .emp-box { display: flex; align-items: center; gap: 16px; background: #f7f8fa; padding: 16px 18px; border-radius: 12px; border: 1px solid #e1e5ea; margin-bottom: 17px; }
  .emp-photo { width: 70px; height: 70px; border-radius: 12px; object-fit: cover; border: 1px solid #e1e5ea; }
  .grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; margin-bottom: 13px; }
  .card { border: 1px solid #e1e5ea; border-radius: 11px; padding: 12px 14px; background: #fff; }
  .card.dark { background: #20252b; color: #fff; border-color: #20252b; }
  .emp-box, .grid, .card { break-inside: avoid; page-break-inside: avoid; }
  .card.dark .card-label { color: #c5cbd1; }
  .card-label { font-size: 10px; color: #69727d; }
  .card-value { font-size: 18px; font-weight: 800; margin-top: 4px; }
  .net-value { color: #fff; font-size: 23px; }
  h2 { font-size: 13px; margin: 18px 0 9px; border-${isAr ? 'right' : 'left'}: 3px solid #EF0606; padding-${isAr ? 'right' : 'left'}: 9px; }
  table { width: 100%; border-collapse: collapse; font-size: 10px; margin-bottom: 16px; }
  thead { display: table-header-group; }
  tr { break-inside: avoid; page-break-inside: avoid; }
  th { background: #f1f3f5; color: #3a424b; text-align: ${isAr ? 'right' : 'left'}; padding: 9px 10px; border-bottom: 1px solid #dfe3e8; }
  td { padding: 9px 10px; border-bottom: 1px solid #edf0f2; vertical-align: top; }
  .num { font-variant-numeric: tabular-nums; direction: ltr; unicode-bidi: isolate; text-align: right; white-space: nowrap; }
  .footer { margin-top: 25px; padding-top: 11px; border-top: 1px solid #e1e5ea; display: flex; justify-content: space-between; gap: 12px; font-size: 9px; color: #69727d; }
  @media print { body { padding: 15mm; } }
</style>
</head>
<body>
  <div class="header">
    <div class="brand-box">
      ${brandAssets?.wordmarkDark ? `<img src="${escapeHtml(brandAssets.wordmarkDark)}" alt="RedRec Studios" />` : `<strong class="brand-name">RedRec Studios</strong>`}
    </div>
    <div class="doc-title">
      <h1>${isAr ? 'كشف راتب ومهام موظف' : 'Employee Salary Slip'}</h1>
      <p>${isAr ? 'الفترة:' : 'Reporting period:'} ${escapeHtml(monthText)}</p>
    </div>
  </div>
  <div class="accent-bar"></div>

  <div class="emp-box">
    ${employee.photo_url ? `<img class="emp-photo" src="${escapeHtml(employee.photo_url)}" alt="${escapeHtml(empName)}" />` : ''}
    <div>
      <div style="font-size:19px;font-weight:800;">${escapeHtml(empName)}</div>
      <div style="font-size:11px;color:#69727d;margin-top:3px;">${escapeHtml(employee.role)}</div>
      <div style="font-size:10px;color:#69727d;margin-top:5px;">${isAr ? 'المهام المكتملة:' : 'Completed tasks:'} ${completedTasks} / ${empTasks.length}</div>
      ${responsibilities ? `<div style="font-size:10px;color:#555;margin-top:7px;"><strong>${isAr ? 'المسؤوليات:' : 'Responsibilities:'}</strong> ${escapeHtml(responsibilities)}</div>` : ''}
    </div>
  </div>

  <div class="grid">
    <div class="card">
      <div class="card-label">${isAr ? 'الراتب الأساسي' : 'Base salary'}</div>
      <div class="card-value num">${formatMoney(employee.base_salary)} EGP</div>
    </div>
    <div class="card">
      <div class="card-label">${isAr ? 'مكافأة' : 'Bonus'}</div>
      <div class="card-value num" style="color:#059669;">+${formatMoney(employee.bonus)} EGP</div>
    </div>
    <div class="card dark">
      <div class="card-label">${isAr ? 'صافي المستحق' : 'Net salary'}</div>
      <div class="card-value net-value num">${formatMoney(employee.net_salary)} EGP</div>
    </div>
  </div>

  <div class="grid">
    <div class="card">
      <div class="card-label">${isAr ? 'تم صرفه' : 'Paid amount'}</div>
      <div class="card-value num" style="color:#059669;">${formatMoney(employee.paid_amount)} EGP</div>
    </div>
    <div class="card">
      <div class="card-label">${isAr ? 'الخصم' : 'Deduction'}</div>
      <div class="card-value num" style="color:#EF0606;">-${formatMoney(employee.deduction)} EGP</div>
    </div>
    <div class="card">
      <div class="card-label">${isAr ? 'المتبقي' : 'Remaining'}</div>
      <div class="card-value num" style="color:#EF0606;">${formatMoney(employee.remaining_salary)} EGP</div>
    </div>
  </div>

  <div class="grid">
    <div class="card">
      <div class="card-label">${isAr ? 'تاريخ الصرف' : 'Payment date'}</div>
      <div class="card-value num">${escapeHtml(employee.month_paid_date || '—')}</div>
    </div>
    <div class="card">
      <div class="card-label">${isAr ? 'عدد المهام' : 'Assigned tasks'}</div>
      <div class="card-value num">${empTasks.length}</div>
    </div>
    <div class="card">
      <div class="card-label">${isAr ? 'الفترة' : 'Period'}</div>
      <div class="card-value" style="font-size:14px;">${escapeHtml(monthText)}</div>
    </div>
  </div>

  <h2>${isAr ? 'المهام المسجلة خلال الشهر' : 'Monthly Tasks'}</h2>
  <table>
    <thead>
      <tr>
        <th>${isAr ? 'المهمة' : 'Task'}</th>
        <th>${isAr ? 'العميل' : 'Client'}</th>
        <th>${isAr ? 'النوع' : 'Category'}</th>
        <th>${isAr ? 'تاريخ الاستحقاق' : 'Due date'}</th>
        <th>${isAr ? 'الحالة' : 'Status'}</th>
      </tr>
    </thead>
    <tbody>${tasksRows}</tbody>
  </table>

  <div class="footer">
    <span>${isAr ? 'سري — للاستخدام الشخصي للموظف فقط' : 'Confidential — for the employee only'}</span>
    <span>RedRec Studios · <bdi dir="ltr">${issuedDate}</bdi></span>
  </div>
</body>
</html>`;
}
