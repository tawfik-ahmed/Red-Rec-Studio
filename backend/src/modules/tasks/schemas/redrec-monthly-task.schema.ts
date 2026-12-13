import {
  Column,
  Entity,
  Index,
  PrimaryGeneratedColumn,
} from 'typeorm';

@Entity('redrec_monthly_tasks')
@Index('IDX_redrec_monthly_tasks_month_id', ['month', 'id'])
export class RedRecMonthlyTask {
  @PrimaryGeneratedColumn('increment', { type: 'int', unsigned: true })
  id: number;

  @Column({ type: 'varchar', length: 255 })
  title: string;

  @Column({ type: 'varchar', length: 64 })
  category: string;

  @Column({ type: 'varchar', length: 7 })
  month: string;

  @Column({ type: 'enum', enum: ['count', 'percentage'], default: 'count' })
  progress_mode: 'count' | 'percentage';

  @Column({ type: 'int', unsigned: true })
  target_count: number;

  @Column({ type: 'text' })
  description: string;
}
