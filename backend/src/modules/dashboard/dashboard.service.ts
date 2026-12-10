import { Injectable } from '@nestjs/common';
import * as fs from 'fs';
import * as path from 'path';
import { ClientsService } from '../clients/clients.service';
import { CounterService } from '../common/counter.service';
import { getCurrentMonthKey, stripMongoMeta } from '../common/date.utils';
import { EmployeesService } from '../employees/employees.service';
import { SettingsService } from '../settings/settings.service';
import { WorkCategoriesService } from '../settings/work-categories.service';
import { LongTasksService } from '../tasks/long-tasks.service';
import { TasksService } from '../tasks/tasks.service';
import { RedRecMonthlyTasksService } from '../tasks/redrec-monthly-tasks.service';
import { PublicUser } from '../auth/auth.service';
import { hasAdminAccess, UserRole } from '../auth/models/user.schema';

@Injectable()
export class DashboardService {
  constructor(
    private readonly clientsService: ClientsService,
    private readonly employeesService: EmployeesService,
    private readonly tasksService: TasksService,
    private readonly longTasksService: LongTasksService,
    private readonly redRecMonthlyTasksService: RedRecMonthlyTasksService,
    private readonly settingsService: SettingsService,
    private readonly workCategoriesService: WorkCategoriesService,
    private readonly counterService: CounterService,
  ) {}

  async getSnapshot(month: string | undefined, currentUser: PublicUser) {
    const targetMonth = month || getCurrentMonthKey();
    const [clientRecords, employeeRecords] = await Promise.all([
      this.clientsService.findAll(),
      this.employeesService.findAll(),
    ]);
    if (hasAdminAccess(currentUser.role)) {
      await Promise.all([
        ...clientRecords.map((client) =>
          this.clientsService.ensureClientMonth(client.id, targetMonth),
        ),
        ...employeeRecords.map((employee) =>
          this.employeesService.ensureEmployeeMonth(
            employee.id,
            targetMonth,
            employee.monthly_salary,
          ),
        ),
      ]);
    }

    const [
      clientsDocs,
      progressDocs,
      paymentsDocs,
      employeesDocs,
      salaryDocs,
      tasksDocs,
      longTasksDocs,
      settingsDocs,
      workCategories,
    ] = await Promise.all([
      this.clientsService.findAll(),
      this.clientsService.findProgressForMonth(targetMonth),
      this.clientsService.findPaymentsForMonth(targetMonth),
      this.employeesService.findAll(),
      this.employeesService.findSalaryForMonth(targetMonth),
      this.tasksService.findForMonth(targetMonth),
      this.longTasksService.findForMonth(targetMonth),
      this.settingsService.findAll(),
      this.workCategoriesService.findAll(),
    ]);

    const progressByClient = new Map<number, any>();
    for (const progress of progressDocs) {
      progressByClient.set(progress.client_id, progress);
    }

    const payments = paymentsDocs.map((payment) => stripMongoMeta(payment));
    const paymentsByClient: Record<number, any[]> = {};
    for (const payment of payments) {
      if (!paymentsByClient[payment.client_id]) {
        paymentsByClient[payment.client_id] = [];
      }
      paymentsByClient[payment.client_id].push(payment);
    }

    const clients = clientsDocs.map((raw) => {
      const client = stripMongoMeta(raw);
      const progress = progressByClient.get(client.id);
      const clientPayments = paymentsByClient[client.id] || [];
      const paid = clientPayments.reduce(
        (sum, payment) => sum + Number(payment.amount || 0),
        0,
      );
      const customFee = progress ? progress.custom_fee : null;
      const fee =
        customFee !== null && customFee !== undefined
          ? Number(customFee)
          : Number(client.monthly_fee || 0);
      return {
        ...client,
        done_videos: progress ? progress.done_videos : 0,
        done_shooting: progress ? progress.done_shooting : 0,
        done_content: progress ? progress.done_content : 0,
        done_designs: progress ? progress.done_designs : 0,
        done_stories: progress ? progress.done_stories : 0,
        done_posts: progress ? progress.done_posts : 0,
        custom_fee: customFee,
        effective_fee: fee,
        paid_amount: paid,
        remaining_amount: Math.max(0, fee - paid),
        payments: clientPayments,
        logo_url: client.logo_url || '',
      };
    });

    const salaryByEmployee = new Map<number, any>();
    for (const salary of salaryDocs) {
      salaryByEmployee.set(salary.employee_id, salary);
    }
    const employees = employeesDocs.map((raw) => {
      const employee = stripMongoMeta(raw);
      const salary = salaryByEmployee.get(employee.id);
      const monthBase = salary ? salary.base_salary : null;
      const base =
        monthBase !== null && monthBase !== undefined
          ? Number(monthBase)
          : Number(employee.monthly_salary || 0);
      const bonus = Number(salary ? salary.bonus || 0 : 0);
      const deduction = Number(salary ? salary.deduction || 0 : 0);
      const net = Math.max(0, base + bonus - deduction);
      const paid = Number(salary ? salary.paid_amount || 0 : 0);
      return {
        ...employee,
        mongoId: String(raw._id),
        month_base_salary: monthBase,
        month_bonus: bonus,
        month_deduction: deduction,
        month_paid_amount: paid,
        month_paid_date: salary ? salary.paid_date || '' : '',
        month_payments: salary ? salary.payments || [] : [],
        month_notes: salary ? salary.notes || '' : '',
        photo_url: employee.photo_url || '',
        base_salary: base,
        bonus,
        deduction,
        net_salary: net,
        paid_amount: paid,
        remaining_salary: Math.max(0, net - paid),
      };
    });

    const clientsById = new Map<number, any>(
      clientsDocs.map((client) => [client.id, client]),
    );
    const employeesById = new Map<number, any>(
      employeesDocs.map((employee) => [employee.id, employee]),
    );
    const statusOrder = (status: string) =>
      status === 'todo' ? 1 : status === 'in_progress' ? 2 : status === 'review' ? 3 : 4;
    const tasks = tasksDocs
      .map((raw) => {
        const task = stripMongoMeta(raw);
        const client = task.client_id ? clientsById.get(task.client_id) : null;
        const employee = task.employee_id
          ? employeesById.get(task.employee_id)
          : null;
        return {
          ...task,
          client_name_ar: client ? client.name_ar : null,
          client_name_en: client ? client.name_en : null,
          employee_name_ar: employee ? employee.name_ar : null,
          employee_name_en: employee ? employee.name_en : null,
          employee_color: employee ? employee.avatar_color : null,
        };
      })
      .sort(
        (a, b) => statusOrder(a.status) - statusOrder(b.status) || b.id - a.id,
      );
    const longTasks = longTasksDocs.map((raw) => {
      const longTask = stripMongoMeta(raw);
      const client = clientsById.get(longTask.client_id);
      const employee = employeesById.get(longTask.employee_id);
      return {
        ...longTask,
        client_name_ar: client ? client.name_ar : null,
        client_name_en: client ? client.name_en : null,
        employee_name_ar: employee ? employee.name_ar : null,
        employee_name_en: employee ? employee.name_en : null,
        employee_color: employee ? employee.avatar_color : null,
      };
    });
    const redRecMonthlyTasks = await this.redRecMonthlyTasksService.findForMonth(
      targetMonth,
      tasksDocs,
      longTasksDocs,
    );

    const trend = await this.getSixMonthTrend(targetMonth);
    const settings: Record<string, string> = {};
    for (const setting of settingsDocs) settings[setting.key] = setting.value;

    const isAdmin = hasAdminAccess(currentUser.role);
    const ownEmployeeId = currentUser.employee?.id;
    const visibleEmployees = isAdmin
      ? employees
      : employees.map((employee) => {
            if (Number(employee.id) === Number(ownEmployeeId)) return employee;
            const {
              monthly_salary,
              month_base_salary,
              month_bonus,
              month_deduction,
              month_paid_amount,
              month_paid_date,
              month_payments,
              month_notes,
              base_salary,
              bonus,
              deduction,
              net_salary,
              paid_amount,
              remaining_salary,
              ...publicEmployee
            } = employee;
            return publicEmployee;
          });
    const visibleClients = isAdmin
      ? clients
      : clients.map((client) => {
          const {
            monthly_fee,
            custom_fee,
            effective_fee,
            paid_amount,
            remaining_amount,
            payments: clientPayments,
            ...publicClient
          } = client;
          return publicClient;
        });
    const visibleTrend = isAdmin
      ? trend
      : trend.map((point) => ({
          month: point.month,
          expected: this.scaleTrendValue(point.expected, trend, 'expected'),
          collected: this.scaleTrendValue(point.collected, trend, 'collected'),
        }));

    return {
      month: targetMonth,
      clients: visibleClients,
      employees: visibleEmployees,
      tasks,
      longTasks,
      redRecMonthlyTasks,
      payments: isAdmin ? payments : [],
      trend: visibleTrend,
      settings,
      work_categories: workCategories,
    };
  }

  private scaleTrendValue(
    value: number,
    trend: Array<{ expected: number; collected: number }>,
    field: 'expected' | 'collected',
  ): number {
    const max = Math.max(0, ...trend.map((point) => Number(point[field] || 0)));
    return max > 0 ? Math.round((Number(value || 0) / max) * 100) : 0;
  }

  async getSixMonthTrend(anchorMonth: string) {
    const [year, month] = anchorMonth.split('-').map(Number);
    const baseDate = new Date(year, month - 1, 1);
    const months: string[] = [];
    for (let offset = 5; offset >= 0; offset--) {
      const date = new Date(baseDate.getFullYear(), baseDate.getMonth() - offset, 1);
      months.push(
        `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`,
      );
    }

    const [activeClients, allPayments, allProgress] = await Promise.all([
      this.clientsService.findActiveFees(),
      this.clientsService.findPaymentsForMonths(months),
      this.clientsService.findProgressForMonths(months),
    ]);
    const totalActiveExpected = activeClients.reduce(
      (sum, client) => sum + Number(client.monthly_fee || 0),
      0,
    );

    return months.map((monthKey) => {
      const collected = allPayments
        .filter((payment) => payment.month === monthKey)
        .reduce((sum, payment) => sum + Number(payment.amount || 0), 0);
      const delivered = allProgress
        .filter((progress) => progress.month === monthKey)
        .reduce(
          (sum, progress) =>
            sum +
            Number(progress.done_videos || 0) +
            Number(progress.done_shooting || 0) +
            Number(progress.done_content || 0) +
            Number(progress.done_designs || 0) +
            Number(progress.done_stories || 0) +
            Number(progress.done_posts || 0),
          0,
        );
      return {
        month: monthKey,
        expected: Number(totalActiveExpected),
        collected,
        delivered,
      };
    });
  }

  getBrandAssets(): Record<string, string> {
    const assetsDir = path.resolve(
      __dirname,
      '..',
      '..',
      '..',
      '..',
      'frontend',
      'public',
      'assets',
    );
    const readImage = (relativePath: string, mime: string) => {
      const image = fs.readFileSync(path.join(assetsDir, relativePath));
      return `data:${mime};base64,${image.toString('base64')}`;
    };

    return {
      icon: readImage('icon.png', 'image/png'),
      wordmarkDark: readImage('brand/wordmark-dark.jpg', 'image/jpeg'),
      markDark: readImage('brand/mark-dark.jpg', 'image/jpeg'),
      markLight: readImage('brand/mark-light.png', 'image/png'),
      markWhite: readImage('brand/mark-white.png', 'image/png'),
      seal: readImage('brand/redrec-seal.png', 'image/png'),
      signature: readImage('brand/redrec-signature.png', 'image/png'),
    };
  }

  async exportBackup() {
    const [
      clients,
      clientMonthlyProgress,
      clientPayments,
      employees,
      employeeSalaryRecords,
      tasks,
      redRecMonthlyTasks,
      settings,
      workCategories,
      counters,
    ] = await Promise.all([
      this.clientsService.findAll(),
      this.clientsService.findAllProgress(),
      this.clientsService.findAllPayments(),
      this.employeesService.findAll(),
      this.employeesService.findAllSalaryRecords(),
      this.tasksService.findAll(),
      this.redRecMonthlyTasksService.findAll(),
      this.settingsService.findAll(),
      this.workCategoriesService.findAll(),
      this.counterService.findAll(),
    ]);

    return {
      backup_version: 1,
      created_at: new Date().toISOString(),
      data: {
        clients: clients.map((doc) => stripMongoMeta(doc)),
        client_monthly_progress: clientMonthlyProgress.map((doc) =>
          stripMongoMeta(doc),
        ),
        client_payments: clientPayments.map((doc) => stripMongoMeta(doc)),
        employees: employees.map((doc) => stripMongoMeta(doc)),
        employee_salary_records: employeeSalaryRecords.map((doc) =>
          stripMongoMeta(doc),
        ),
        tasks: tasks.map((doc) => stripMongoMeta(doc)),
        redrec_monthly_tasks: redRecMonthlyTasks.map((doc) =>
          stripMongoMeta(doc),
        ),
        settings: settings.map((doc) => stripMongoMeta(doc)),
        work_categories: workCategories,
        counters,
      },
    };
  }
}
