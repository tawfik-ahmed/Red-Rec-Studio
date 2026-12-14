import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  Unique,
  UpdateDateColumn,
} from 'typeorm';
import { User } from '../../auth/schemas/user.schema';

@Entity('task_notification_history')
@Unique('UQ_task_notification_history_user_task_type', [
  'user_id',
  'task_type',
  'task_id',
])
@Index('IDX_task_notification_history_task_month', ['task_month'])
export class TaskNotificationHistory {
  @PrimaryGeneratedColumn('increment', { type: 'int', unsigned: true })
  id: number;

  @Column({ type: 'int', unsigned: true })
  user_id: number;

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'user_id' })
  user: User;

  @Column({ type: 'int', unsigned: true })
  task_id: number;

  @Column({ type: 'varchar', length: 16, default: 'weekly' })
  task_type: 'weekly' | 'single' | 'extra' | 'monthly' | 'redrec';

  @Column({ type: 'varchar', length: 255 })
  task_title: string;

  @Column({ type: 'varchar', length: 7 })
  task_month: string;

  @Column({ type: 'varchar', length: 32 })
  assigned_at: string;

  @Column({ type: 'tinyint', unsigned: true, default: 0 })
  is_read: number;

  @CreateDateColumn({ type: 'datetime' })
  created_at: Date;

  @UpdateDateColumn({ type: 'datetime' })
  updated_at: Date;
}
