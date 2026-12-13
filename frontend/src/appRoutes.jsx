import {
  Briefcase,
  CheckCircle2,
  KanbanSquare,
  LayoutDashboard,
  ShieldCheck,
  Target,
  UserRound,
  Users
} from 'lucide-react';
import AccountsPage from './pages/accounts';
import ClientsPage from './pages/clients';
import DashboardPage from './pages/dashboard';
import MyTasksPage from './pages/my-tasks';
import ProfilePage from './pages/profile';
import TasksPage from './pages/tasks';
import TargetsPage from './pages/targets';
import TeamPage from './pages/team';

export const APP_ROUTES = [
  {
    id: 'dashboard',
    path: 'dashboard',
    labelKey: 'navDashboard',
    icon: LayoutDashboard,
    Component: DashboardPage
  },
  {
    id: 'clients',
    path: 'clients',
    labelKey: 'navClients',
    icon: Briefcase,
    Component: ClientsPage
  },
  {
    id: 'team',
    path: 'team',
    labelKey: 'navTeam',
    icon: Users,
    Component: TeamPage
  },
  {
    id: 'tasks',
    path: 'tasks',
    labelKey: 'navTasks',
    icon: KanbanSquare,
    Component: TasksPage
  },
  {
    id: 'myTasks',
    path: 'my-tasks',
    labelKey: 'navMyTasks',
    icon: CheckCircle2,
    Component: MyTasksPage
  },
  {
    id: 'targets',
    path: 'targets',
    labelKey: 'navTargets',
    icon: Target,
    Component: TargetsPage
  },
  {
    id: 'profile',
    path: 'profile',
    labelKey: 'navProfile',
    icon: UserRound,
    Component: ProfilePage
  },
  {
    id: 'accounts',
    path: 'accounts',
    labelKey: 'navAccounts',
    icon: ShieldCheck,
    Component: AccountsPage,
    adminOnly: true
  }
];
