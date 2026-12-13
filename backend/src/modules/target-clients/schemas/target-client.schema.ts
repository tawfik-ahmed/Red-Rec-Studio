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

export enum TargetClientStatus {
  PENDING = 'pending',
  APPROVED = 'approved',
  DECLINED = 'declined',
}

@Entity('target_clients')
@Index('IDX_target_clients_employee_created', ['submitted_by_employee', 'created_at'])
@Index('IDX_target_clients_status_created', ['status', 'created_at'])
export class TargetClient {
  @PrimaryGeneratedColumn('increment', { type: 'int', unsigned: true })
  id: number;

  @Column({ type: 'varchar', length: 255 })
  name_ar: string;

  @Column({ type: 'varchar', length: 255, default: '' })
  name_en: string;

  @Column({ type: 'varchar', length: 255, default: '' })
  category: string;

  @Column({ type: 'varchar', length: 255, default: '' })
  category_ar: string;

  @Column({ type: 'varchar', length: 255, default: '' })
  category_en: string;

  @Column({ type: 'varchar', length: 32, default: '' })
  phone: string;

  @Column({ type: 'text' })
  notes: string;

  @Column({ type: 'text' })
  instagram_url: string;

  @Column({ type: 'text' })
  facebook_url: string;

  @Column({ type: 'enum', enum: TargetClientStatus, default: TargetClientStatus.PENDING })
  status: TargetClientStatus;

  @Column({ type: 'int', unsigned: true, nullable: true })
  submitted_by_employee: number | null;

  @ManyToOne(() => Employee, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'submitted_by_employee' })
  submitting_employee: Employee | null;

  @Column({ type: 'int', unsigned: true })
  submitted_by_employee_id: number;

  @Column({ type: 'varchar', length: 255 })
  submitted_by_employee_name: string;

  @Column({ type: 'varchar', length: 255, default: '' })
  submitted_by_employee_name_en: string;

  @Column({ type: 'int', unsigned: true, nullable: true })
  client_id: number | null;

  @ManyToOne(() => Client, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'client_id' })
  approved_client: Client | null;

  @Column({ type: 'varchar', length: 32 })
  created_at: string;

  @Column({ type: 'varchar', length: 32, default: '' })
  reviewed_at: string;
}
