import {
  Column,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { Client } from '../../clients/schemas/client.schema';
import { Employee } from '../../employees/schemas/employee.schema';

@Entity('long_tasks')
@Index('IDX_long_tasks_month_employee_client', ['month', 'employee_id', 'client_id'])
export class LongTask {
  @PrimaryGeneratedColumn('increment', { type: 'int', unsigned: true })
  id: number;

  @Column({ type: 'varchar', length: 255 })
  title: string;

  @Column({ type: 'int', unsigned: true })
  client_id: number;

  @ManyToOne(() => Client, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'client_id' })
  client: Client;

  @Column({ type: 'int', unsigned: true })
  employee_id: number;

  @ManyToOne(() => Employee, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'employee_id' })
  employee: Employee;

  @Column({ type: 'varchar', length: 64, default: 'videos' })
  category: string;

  @Column({ type: 'varchar', length: 7 })
  month: string;

  @Column({ type: 'int', unsigned: true })
  target_count: number;

  @Column({ type: 'int', unsigned: true, default: 0 })
  extra_count: number;

  @Column({ type: 'int', unsigned: true, default: 0 })
  completed_count: number;

  @Column({ type: 'int', unsigned: true, nullable: true, default: null })
  progress_synced_count: number | null;

  @Column({ type: 'text' })
  notes: string;

  @Column({ type: 'varchar', length: 32 })
  created_at: string;
}
