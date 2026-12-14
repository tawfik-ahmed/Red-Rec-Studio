import {
  Column,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { Client } from '../../clients/schemas/client.schema';
import { Employee } from '../../employees/schemas/employee.schema';

@Entity('tasks')
export class Task {
  @PrimaryGeneratedColumn('increment', { type: 'int', unsigned: true })
  id: number;

  @Column({ type: 'varchar', length: 255 })
  title: string;

  @Column({ type: 'int', unsigned: true, nullable: true })
  client_id: number | null;

  @ManyToOne(() => Client, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'client_id' })
  client: Client | null;

  @Column({ type: 'int', unsigned: true, nullable: true })
  employee_id: number | null;

  @ManyToOne(() => Employee, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'employee_id' })
  employee: Employee | null;

  @Column({ type: 'varchar', length: 64, default: 'videos' })
  category: string;

  @Column({ type: 'varchar', length: 7 })
  month: string;

  @Column({ type: 'varchar', length: 32, default: 'todo' })
  status: string;

  @Column({ type: 'varchar', length: 32, default: 'medium' })
  priority: string;

  @Column({ type: 'varchar', length: 10, default: '' })
  due_date: string;

  @Column({ type: 'varchar', length: 16, default: 'weekly' })
  task_type: 'weekly' | 'single' | 'extra';

  @Column({ type: 'varchar', length: 10, default: '' })
  start_date: string;

  @Column({ type: 'varchar', length: 10, default: '' })
  end_date: string;

  @Column({ type: 'text' })
  notes: string;

  @Column({ type: 'tinyint', unsigned: true, default: 0 })
  counted_in_package: number;

  @Column({ type: 'tinyint', unsigned: true, default: 0 })
  is_additional: number;

  @Column({ type: 'varchar', length: 32 })
  created_at: string;
}
