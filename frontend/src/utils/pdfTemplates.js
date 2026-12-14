import { formatMoney, formatMonthLabel } from '../i18n';
import { getLocalizedField } from './localizedFields';

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function paymentMethodInArabic(method) {
  if (method === 'InstaPay') return 'إنستاباي';
  if (method === 'Vodafone Cash') return 'فودافون كاش';
  if (method === 'Cash' || method === 'Cash / كاش') return 'نقدًا';
  if (method === 'Bank Transfer' || method === 'Bank Transfer / تحويل بنكي') {
    return 'تحويل بنكي';
  }
  return method || '—';
}

const STATEMENT_STYLES = `
  #statement, #statement * { box-sizing: border-box; font-family: Tahoma, Arial, sans-serif; }
  #statement { width: 210mm; min-height: 297mm; margin: 0; padding: 14mm; background: #fff; color: #111; font-size: 11px; line-height: 1.65; }
  #statement .header { display: flex; align-items: center; justify-content: space-between; gap: 18px; direction: ltr; padding-bottom: 12px; border-bottom: 3px solid #EF0606; margin-bottom: 16px; }
  #statement .brand { display: flex; align-items: center; gap: 9px; direction: ltr; font-size: 13px; font-weight: 900; }
  #statement .brand-mark { width: 42px; height: 42px; display: grid; place-items: center; padding: 5px; background: #000; border-radius: 10px; }
  #statement .brand-mark img { width: 100%; height: 100%; object-fit: contain; }
  #statement .title { direction: rtl; text-align: right; }
  #statement .title h1 { margin: 0; font-size: 31px; line-height: 1.15; font-weight: 900; }
  #statement .title p { margin: 4px 0 0; color: #646464; font-size: 10px; }
  #statement .meta { display: grid; grid-template-columns: 1.5fr 1fr 1fr; gap: 12px; padding: 13px 15px; margin-bottom: 15px; background: #f3f3f3; border-radius: 12px; }
  #statement .meta-label { display: block; color: #686868; font-size: 9px; }
  #statement .meta-value { display: block; margin-top: 2px; font-size: 11px; font-weight: 800; }
  #statement .client { display: flex; align-items: center; justify-content: space-between; gap: 14px; padding: 12px 15px; margin-bottom: 14px; border: 1px solid #ddd; border-radius: 12px; }
  #statement .client-name { font-size: 16px; font-weight: 900; }
  #statement .client-detail { margin-top: 2px; color: #666; font-size: 10px; }
  #statement h2 { margin: 15px 0 7px; padding-right: 9px; border-right: 3px solid #EF0606; font-size: 12px; }
  #statement table { width: 100%; border-collapse: separate; border-spacing: 0; overflow: hidden; margin-bottom: 13px; font-size: 9px; }
  #statement th { padding: 8px; background: #EF0606; color: #EFEEE8; text-align: right; }
  #statement td { padding: 8px; border-bottom: 1px solid #444; color: #fff; vertical-align: middle; }
  #statement .dark-table { overflow: hidden; border-radius: 11px; background: #111; }
  #statement .dark-table table { margin: 0; }
  #statement .dark-table td { background: #111; }
  #statement .light-table th { background: #202020; color: #EFEEE8; }
  #statement .light-table td { color: #222; border-bottom-color: #e5e5e5; }
  #statement .light-table tr:last-child td { border-bottom: 0; }
  #statement .tasks-table { table-layout: fixed; }
  #statement .tasks-table th, #statement .tasks-table td { padding: 6px; overflow-wrap: anywhere; }
  #statement .task-secondary { display: block; margin-top: 2px; color: #686868; font-size: 8px; }
  #statement .task-date-line { display: block; }
  #statement .num { direction: ltr; unicode-bidi: isolate; text-align: center; white-space: nowrap; font-variant-numeric: tabular-nums; }
  #statement .empty-row { padding: 12px; color: #666 !important; text-align: center; }
  #statement .summary { display: grid; grid-template-columns: repeat(3, 1fr); gap: 9px; margin: 14px 0; }
  #statement .summary-card { padding: 11px 13px; background: #111; color: #fff; border-radius: 11px; }
  #statement .summary-card .label { color: #d3ccc7; font-size: 9px; }
  #statement .summary-card .value { margin-top: 4px; font-size: 15px; font-weight: 900; }
  #statement .summary-card.due { background: #EF0606; color: #EFEEE8; }
  #statement .summary-card.due .label { color: #EFEEE8; }
  #statement .bottom { display: flex; align-items: flex-end; justify-content: space-between; gap: 20px; margin-top: 16px; }
  #statement .payment-info { font-size: 10px; }
  #statement .payment-info strong { display: block; margin-bottom: 3px; font-size: 10px; }
  #statement .payment-info bdi { font-weight: 800; }
  #statement .approvals { display: flex; align-items: flex-end; gap: 12px; }
  #statement .approval { min-width: 100px; text-align: center; color: #555; font-size: 9px; }
  #statement .signature { width: 150px; height: 57px; object-fit: contain; }
  #statement .seal { width: 74px; height: 74px; object-fit: contain; }
  #statement .approval-label { padding-top: 3px; border-top: 1px solid #bbb; }
  #statement .footer { margin-top: 14px; padding-top: 7px; border-top: 1px solid #ddd; color: #666; font-size: 8px; }
  #statement tr { break-inside: avoid; page-break-inside: avoid; }
  #statement .client, #statement .meta, #statement .summary, #statement .bottom { break-inside: avoid; page-break-inside: avoid; }
  @media print { #statement { padding: 12mm; } }
`;

function renderStatementHtml({
  heading,
  monthText,
  brandAssets,
  metaHtml,
  contentHtml,
}) {
  const logo = brandAssets?.markWhite || '/assets/brand/mark-white.png';
  const seal = brandAssets?.seal || '/assets/brand/redrec-seal.png';
  const signature =
    brandAssets?.signature || '/assets/brand/redrec-signature.png';

  return `<!doctype html>
<html lang="ar" dir="rtl">
<head><meta charset="utf-8" /></head>
<body>
  <main id="statement" dir="rtl">
    <style>${STATEMENT_STYLES}</style>
    <header class="header">
      <div class="brand">
        <span class="brand-mark"><img src="${escapeHtml(logo)}" alt="RedRec" /></span>
        <span>REDREC STUDIOS</span>
      </div>
      <div class="title">
        <h1>${escapeHtml(heading)}</h1>
        <p>الفترة: ${escapeHtml(monthText)}</p>
      </div>
    </header>
    <section class="meta">${metaHtml}</section>
    ${contentHtml}
    <footer class="footer">RedRec Studios · ${escapeHtml(heading)} صادر للفترة ${escapeHtml(monthText)}</footer>
  </main>
</body>
</html>`;
}

export function buildClientStatementHtml({
  client,
  month,
  brandAssets,
  tasks = [],
  longTasks = [],
  additionalTasks = [],
}) {
  const statementTasks = tasks.length ? tasks : additionalTasks;
  const monthText = formatMonthLabel(month, 'ar');
  const clientName = client.name_ar || client.name_en || '—';
  const clientCategory = getLocalizedField(
    {
      arabic: client.category_ar,
      english: client.category_en,
      legacy: client.category,
    },
    'ar',
  );
  const issuedDate = new Intl.DateTimeFormat('ar-EG', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(new Date());
  const statementNumber = `RR-${String(month || '').replace(/\D/g, '')}-${client.id || '0000'}`;

  const packageRows = [
    { label: 'فيديوهات', target: client.pkg_videos, done: client.done_videos },
    { label: 'جلسات تصوير', target: client.pkg_shooting, done: client.done_shooting },
    { label: 'محتوى وأفكار', target: client.pkg_content, done: client.done_content },
    { label: 'تصميمات', target: client.pkg_designs, done: client.done_designs },
    { label: 'قصص', target: client.pkg_stories, done: client.done_stories },
    { label: 'منشورات', target: client.pkg_posts, done: client.done_posts },
  ].filter((row) => Number(row.target || 0) > 0 || Number(row.done || 0) > 0);

  const packageRowsHtml = packageRows.length
    ? packageRows
        .map((row) => {
          const target = Number(row.target || 0);
          const done = target > 0
            ? Math.min(target, Math.max(0, Number(row.done || 0)))
            : 0;
          const remaining = Math.max(0, target - done);
          const percentage =
            target > 0 ? Math.round((done / target) * 100) : 0;
          return `<tr>
            <td><strong>${row.label}</strong></td>
            <td class="num">${target}</td>
            <td class="num">${done}</td>
            <td class="num">${remaining}</td>
            <td class="num">${percentage}٪</td>
          </tr>`;
        })
        .join('')
    : '<tr><td colspan="5" class="empty-row">لا توجد بنود تنفيذ مسجلة لهذه الباقة.</td></tr>';

  const paymentsHtml = client.payments?.length
    ? client.payments
        .map(
          (payment) => `<tr>
            <td class="num">${escapeHtml(payment.payment_date)}</td>
            <td>${escapeHtml(paymentMethodInArabic(payment.method))}</td>
            <td>${escapeHtml(payment.notes || '—')}</td>
            <td class="num"><strong>${formatMoney(payment.amount)} ج.م</strong></td>
          </tr>`,
        )
        .join('')
    : '<tr><td colspan="4" class="empty-row">لا توجد دفعات مسجلة خلال هذه الفترة.</td></tr>';

  const taskCategories = {
    videos: 'فيديوهات',
    shooting: 'تصوير',
    content: 'محتوى',
    designs: 'تصميمات',
    stories: 'قصص',
    posts: 'منشورات',
    other: 'أخرى',
    website: 'تطوير مواقع',
  };
  const taskStatuses = {
    todo: 'مطلوب',
    in_progress: 'قيد التنفيذ',
    review: 'مراجعة',
    delivered: 'تم التسليم',
  };
  const taskPriorities = {
    low: 'منخفضة',
    medium: 'متوسطة',
    high: 'عالية',
  };
  const extraUnitCount =
    statementTasks.filter(isAdditionalTask).length +
    longTasks.reduce(
      (total, task) => total + Math.max(0, Number(task.extra_count || 0)),
      0,
    );
  const taskRowsHtml = [
    ...statementTasks.map((task) => {
      const additional = isAdditionalTask(task);
      return `<tr>
        <td><strong>${escapeHtml(task.title)}</strong><span class="task-secondary">${taskTypeLabel(task)}</span></td>
        <td>${escapeHtml(taskCategories[task.category] || task.category || '—')}<span class="task-secondary">${escapeHtml(task.employee_name_ar || task.employee_name_en || '—')}</span></td>
        <td>${formatTaskPeriod(task)}</td>
        <td>${additional ? 'خارج الباقة · 1' : 'ضمن الباقة · 1'}</td>
        <td>${escapeHtml(taskStatuses[task.status] || task.status || '—')}<span class="task-secondary">الأولوية: ${escapeHtml(taskPriorities[task.priority] || task.priority || '—')}</span></td>
        <td>${escapeHtml(formatTaskNote(task.notes))}</td>
      </tr>`;
    }),
    ...longTasks.map((task) => {
      const target = Math.max(0, Number(task.target_count || 0));
      const extraCount = Math.max(0, Number(task.extra_count || 0));
      const includedCount = Math.max(0, target - extraCount);
      const completed = Math.max(0, Number(task.completed_count || 0));
      return `<tr>
        <td><strong>${escapeHtml(task.title)}</strong><span class="task-secondary">مهمة شهرية</span></td>
        <td>${escapeHtml(taskCategories[task.category] || task.category || '—')}<span class="task-secondary">${escapeHtml(task.employee_name_ar || task.employee_name_en || '—')}</span></td>
        <td>${escapeHtml(monthText)}</td>
        <td>ضمن الباقة: ${includedCount}<span class="task-secondary">خارج الباقة: ${extraCount}</span></td>
        <td>${completed} / ${target} · ${escapeHtml(longTaskStatus(task))}</td>
        <td>${escapeHtml(formatTaskNote(task.notes))}</td>
      </tr>`;
    }),
  ].join('') || '<tr><td colspan="6" class="empty-row">لا توجد مهام مسجلة خلال هذه الفترة.</td></tr>';

  const metaHtml = `
    <div><span class="meta-label">مقدم إلى</span><span class="meta-value">${escapeHtml(clientName)}</span></div>
    <div><span class="meta-label">رقم الكشف</span><span class="meta-value"><bdi dir="ltr">${escapeHtml(statementNumber)}</bdi></span></div>
    <div><span class="meta-label">تاريخ الإصدار</span><span class="meta-value">${escapeHtml(issuedDate)}</span></div>`;
  const contentHtml = `
    <section class="client">
      <div>
        <div class="client-name">${escapeHtml(clientName)}</div>
        <div class="client-detail">
          ${escapeHtml(clientCategory)}
          ${client.phone ? ` · <bdi dir="ltr">${escapeHtml(client.phone)}</bdi>` : ''}
        </div>
      </div>
    </section>
    <h2>تفاصيل قيمة الباقة</h2>
    <div class="dark-table">
      <table>
        <thead><tr><th>بيان الخدمة</th><th>التصنيف</th><th class="num">الكمية</th><th class="num">السعر</th><th class="num">الإجمالي</th></tr></thead>
        <tbody><tr>
          <td>الباقة الشهرية</td>
          <td>${escapeHtml(clientCategory || 'خدمات شهرية')}</td>
          <td class="num">١</td>
          <td class="num">${formatMoney(client.effective_fee)} ج.م</td>
          <td class="num"><strong>${formatMoney(client.effective_fee)} ج.م</strong></td>
        </tr></tbody>
      </table>
    </div>
    <div class="summary">
      <div class="summary-card">
        <div class="label">قيمة الباقة</div>
        <div class="value">${formatMoney(client.effective_fee)} ج.م</div>
      </div>
      <div class="summary-card">
        <div class="label">إجمالي المدفوع</div>
        <div class="value">${formatMoney(client.paid_amount)} ج.م</div>
      </div>
      <div class="summary-card due">
        <div class="label">الرصيد المستحق</div>
        <div class="value">${formatMoney(client.remaining_amount)} ج.م</div>
      </div>
    </div>
    <h2>ملخص تنفيذ الباقة الشهرية</h2>
    <table class="light-table">
      <thead><tr><th>الخدمة</th><th class="num">المطلوب</th><th class="num">تم التنفيذ</th><th class="num">المتبقي</th><th class="num">الإنجاز</th></tr></thead>
      <tbody>${packageRowsHtml}</tbody>
    </table>
    <h2>سجل المهام خلال الشهر · وحدات خارج الباقة: ${extraUnitCount}</h2>
    <table class="tasks-table light-table">
      <colgroup>
        <col style="width: 21%" />
        <col style="width: 18%" />
        <col style="width: 14%" />
        <col style="width: 15%" />
        <col style="width: 16%" />
        <col style="width: 16%" />
      </colgroup>
      <thead><tr><th>المهمة / النوع</th><th>الخدمة / المسؤول</th><th>الفترة</th><th>الاحتساب</th><th>الحالة / الأولوية</th><th>ملاحظات</th></tr></thead>
      <tbody>${taskRowsHtml}</tbody>
    </table>
    <h2>سجل الدفعات</h2>
    <table class="light-table">
      <thead><tr><th>التاريخ</th><th>طريقة الدفع</th><th>ملاحظات</th><th class="num">المبلغ</th></tr></thead>
      <tbody>${paymentsHtml}</tbody>
    </table>
    <section class="bottom">
      <div class="payment-info">
        <strong>طرق الدفع والتواصل</strong>
        <div>إنستاباي / فودافون كاش</div>
        <bdi dir="ltr">+20 1020245104</bdi>
      </div>
      <div class="approvals">
        <div class="approval">
          <img class="signature" src="${escapeHtml(brandAssets?.signature || '/assets/brand/redrec-signature.png')}" alt="التوقيع المعتمد" />
          <div class="approval-label">التوقيع المعتمد</div>
        </div>
        <div class="approval">
          <img class="seal" src="${escapeHtml(brandAssets?.seal || '/assets/brand/redrec-seal.png')}" alt="ختم RedRec" />
          <div class="approval-label">ختم الشركة</div>
        </div>
      </div>
    </section>`;

  return renderStatementHtml({
    heading: 'كشف حساب',
    monthText,
    brandAssets,
    metaHtml,
    contentHtml,
  });
}

function formatArabicDate(value) {
  if (!value) return '—';
  const date = new Date(`${value}T00:00:00`);
  if (Number.isNaN(date.getTime())) return escapeHtml(value);
  return new Intl.DateTimeFormat('ar-EG', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(date);
}

function isAdditionalTask(task) {
  return Number(task.is_additional || 0) === 1 || task.task_type === 'extra';
}

function taskTypeLabel(task) {
  if (isAdditionalTask(task)) return 'إضافية خارج الباقة';
  return task.task_type === 'weekly' ? 'أسبوعية' : 'مفردة';
}

function formatTaskPeriod(task) {
  if (task.start_date && task.end_date) {
    return `<span class="task-date-line">${formatArabicDate(task.start_date)}</span><span class="task-date-line">${formatArabicDate(task.end_date)}</span>`;
  }
  return `<span class="task-date-line">${formatArabicDate(task.due_date || task.end_date || task.start_date)}</span>`;
}

function formatTaskNote(note) {
  const text = String(note || '').trim();
  const overflowNote = text.match(
    /^This exceeds the client package:\s*(\d+)\s+of\s+(\d+)\s+(.+?)\s+will be added as extra because the package includes\s+(\d+)\.?$/i,
  );
  if (!overflowNote) return text || '—';

  const categoryLabels = {
    videos: 'فيديوهات',
    video: 'فيديوهات',
    shooting: 'جلسات تصوير',
    content: 'محتوى وأفكار',
    designs: 'تصميمات',
    stories: 'قصص',
    posts: 'منشورات',
    other: 'أعمال أخرى',
    website: 'تطوير مواقع',
    'website development': 'تطوير مواقع',
  };
  const category =
    categoryLabels[overflowNote[3].trim().toLowerCase()] ||
    overflowNote[3].trim();

  return `سيتم إضافة ${overflowNote[1]} من أصل ${overflowNote[2]} ${category} كعمل إضافي، لأن الباقة تتضمن ${overflowNote[4]}.`;
}

function longTaskStatus(task) {
  const completed = Number(task.completed_count || 0);
  const target = Number(task.target_count || 0);
  if (completed >= target) return 'مكتملة';
  return completed > 0 ? 'قيد التنفيذ' : 'لم تبدأ';
}

export function buildEmployeeSalaryStatementHtml({
  employee,
  month,
  tasks = [],
  longTasks = [],
  brandAssets,
}) {
  const monthText = formatMonthLabel(month, 'ar');
  const employeeName = employee.name_ar || employee.name_en || '—';
  const issuedDate = new Intl.DateTimeFormat('ar-EG', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(new Date());
  const statementNumber = `RR-SAL-${String(month || '').replace(/\D/g, '')}-${employee.id || '0000'}`;
  const salaryPayments =
    Array.isArray(employee.month_payments) && employee.month_payments.length
      ? employee.month_payments
      : Number(employee.paid_amount || 0) > 0
        ? [{
            amount: Number(employee.paid_amount),
            date: employee.month_paid_date || '',
            notes: '',
          }]
        : [];
  const baseSalary = Number(employee.base_salary ?? employee.monthly_salary ?? 0);
  const bonus = Number(employee.bonus || 0);
  const deduction = Number(employee.deduction || 0);
  const netSalary = Number(
    employee.net_salary ?? Math.max(0, baseSalary + bonus - deduction),
  );
  const paidAmount = Number(
    employee.paid_amount ??
      salaryPayments.reduce((total, payment) => total + Number(payment.amount || 0), 0),
  );
  const remainingSalary = Number(
    employee.remaining_salary ?? Math.max(0, netSalary - paidAmount),
  );
  const metaHtml = `
    <div><span class="meta-label">الموظف</span><span class="meta-value">${escapeHtml(employeeName)}</span></div>
    <div><span class="meta-label">رقم الكشف</span><span class="meta-value"><bdi dir="ltr">${escapeHtml(statementNumber)}</bdi></span></div>
    <div><span class="meta-label">تاريخ الإصدار</span><span class="meta-value">${escapeHtml(issuedDate)}</span></div>`;
  const installmentRows = salaryPayments.length
    ? [...salaryPayments]
        .sort((left, right) => String(right.date || '').localeCompare(String(left.date || '')))
        .map((payment) => `
          <tr>
            <td class="num">${formatArabicDate(payment.date)}</td>
            <td>${escapeHtml(payment.notes || '—')}</td>
            <td class="num"><strong>${formatMoney(payment.amount)} ج.م</strong></td>
          </tr>`)
        .join('')
    : '<tr><td colspan="3" class="empty-row">لا توجد دفعات مسجلة لهذا الشهر.</td></tr>';
  const taskCategories = {
    videos: 'فيديوهات',
    shooting: 'تصوير',
    content: 'محتوى',
    designs: 'تصميمات',
    stories: 'قصص',
    posts: 'منشورات',
    other: 'أخرى',
    website: 'تطوير مواقع',
  };
  const taskStatusLabels = {
    todo: 'لم تبدأ',
    in_progress: 'قيد التنفيذ',
    review: 'قيد المراجعة',
    delivered: 'مكتملة',
  };
  const taskPriorities = {
    low: 'منخفضة',
    medium: 'متوسطة',
    high: 'عالية',
  };
  const extraUnitCount =
    tasks.filter(isAdditionalTask).length +
    longTasks.reduce(
      (total, task) => total + Math.max(0, Number(task.extra_count || 0)),
      0,
    );
  const taskRows = [
    ...tasks.map((task) => {
      const additional = isAdditionalTask(task);
      return {
        type: taskTypeLabel(task),
        title: task.title,
        client: task.client_name_ar || task.client_name_en || '—',
        category: taskCategories[task.category] || task.category || '—',
        period: formatTaskPeriod(task),
        allocation: additional ? 'خارج الباقة · 1' : 'ضمن الباقة · 1',
        progress: taskStatusLabels[task.status] || task.status || '—',
        priority: taskPriorities[task.priority] || task.priority || '—',
        notes: formatTaskNote(task.notes),
      };
    }),
    ...longTasks.map((task) => {
      const completed = Number(task.completed_count || 0);
      const target = Number(task.target_count || 0);
      const extraCount = Math.max(0, Number(task.extra_count || 0));
      const includedCount = Math.max(0, target - extraCount);
      return {
        type: 'شهرية',
        title: task.title,
        client: task.client_name_ar || task.client_name_en || '—',
        category: taskCategories[task.category] || task.category || '—',
        period: escapeHtml(monthText),
        allocation: `ضمن الباقة: ${includedCount}`,
        extraCount,
        progress: `${completed} / ${target} · ${longTaskStatus(task)}`,
        priority: '—',
        notes: formatTaskNote(task.notes),
      };
    }),
  ];
  const taskRowsHtml = taskRows.length
    ? taskRows.map((task) => `
        <tr>
          <td><strong>${escapeHtml(task.title)}</strong><span class="task-secondary">${escapeHtml(task.type)}</span></td>
          <td><strong>${escapeHtml(task.client)}</strong><span class="task-secondary">${escapeHtml(task.category)}</span></td>
          <td>${task.period}</td>
          <td>${escapeHtml(task.allocation)}${task.extraCount === undefined ? '' : `<span class="task-secondary">خارج الباقة: ${task.extraCount}</span>`}</td>
          <td>${escapeHtml(task.progress)}<span class="task-secondary">الأولوية: ${escapeHtml(task.priority)}</span></td>
          <td>${escapeHtml(task.notes)}</td>
        </tr>`).join('')
    : '<tr><td colspan="6" class="empty-row">لا توجد مهام مسندة لهذا الموظف خلال هذا الشهر.</td></tr>';
  const contentHtml = `
    <section class="client">
      <div>
        <div class="client-name">${escapeHtml(employeeName)}</div>
        <div class="client-detail">
          ${escapeHtml(employee.role || '—')}
          ${employee.phone ? ` · <bdi dir="ltr">${escapeHtml(employee.phone)}</bdi>` : ''}
        </div>
      </div>
    </section>
    <h2>تفاصيل الراتب الشهري</h2>
    <div class="dark-table">
      <table>
        <thead><tr><th>البيان</th><th class="num">المبلغ</th></tr></thead>
        <tbody>
          <tr><td>الراتب الأساسي</td><td class="num">${formatMoney(baseSalary)} ج.م</td></tr>
          <tr><td>مكافأة / بونص</td><td class="num">${formatMoney(bonus)} ج.م</td></tr>
          <tr><td>الخصومات</td><td class="num">−${formatMoney(deduction)} ج.م</td></tr>
          <tr><td><strong>صافي الراتب</strong></td><td class="num"><strong>${formatMoney(netSalary)} ج.م</strong></td></tr>
        </tbody>
      </table>
    </div>
    <div class="summary">
      <div class="summary-card">
        <div class="label">صافي الراتب</div>
        <div class="value">${formatMoney(netSalary)} ج.م</div>
      </div>
      <div class="summary-card">
        <div class="label">إجمالي المصروف</div>
        <div class="value">${formatMoney(paidAmount)} ج.م</div>
      </div>
      <div class="summary-card due">
        <div class="label">المتبقي من الراتب</div>
        <div class="value">${formatMoney(remainingSalary)} ج.م</div>
      </div>
    </div>
    <h2>سجل دفعات الراتب</h2>
    <table class="light-table">
      <thead><tr><th>تاريخ الدفعة</th><th>ملاحظات</th><th class="num">المبلغ</th></tr></thead>
      <tbody>${installmentRows}</tbody>
    </table>
    <h2>المهام المسندة خلال الشهر · وحدات خارج الباقة: ${extraUnitCount}</h2>
    <table class="light-table tasks-table">
      <colgroup>
        <col style="width: 21%" />
        <col style="width: 19%" />
        <col style="width: 13%" />
        <col style="width: 15%" />
        <col style="width: 16%" />
        <col style="width: 16%" />
      </colgroup>
      <thead><tr><th>المهمة / النوع</th><th>العميل / الخدمة</th><th>الفترة</th><th>الاحتساب</th><th>الحالة / الأولوية</th><th>ملاحظات</th></tr></thead>
      <tbody>${taskRowsHtml}</tbody>
    </table>
    ${employee.month_notes ? `
      <h2>ملاحظات</h2>
      <section class="client"><div>${escapeHtml(employee.month_notes)}</div></section>
    ` : ''}
    <section class="bottom">
      <div class="payment-info">
        <strong>للاستفسارات المالية</strong>
        <div>RedRec Studios</div>
        <bdi dir="ltr">+20 1020245104</bdi>
      </div>
      <div class="approvals">
        <div class="approval">
          <img class="signature" src="${escapeHtml(brandAssets?.signature || '/assets/brand/redrec-signature.png')}" alt="التوقيع المعتمد" />
          <div class="approval-label">التوقيع المعتمد</div>
        </div>
        <div class="approval">
          <img class="seal" src="${escapeHtml(brandAssets?.seal || '/assets/brand/redrec-seal.png')}" alt="ختم RedRec" />
          <div class="approval-label">ختم الشركة</div>
        </div>
      </div>
    </section>`;

  return renderStatementHtml({
    heading: 'كشف راتب',
    monthText,
    brandAssets,
    metaHtml,
    contentHtml,
  });
}
