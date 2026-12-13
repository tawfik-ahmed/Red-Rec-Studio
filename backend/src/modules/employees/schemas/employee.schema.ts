import {
  Column,
  Entity,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { decimalNumberTransformer } from '../../common/schemas/decimal-number.transformer';

@Entity('employees')
export class Employee {
  @PrimaryGeneratedColumn('increment', { type: 'int', unsigned: true })
  id: number;

  @Column({ type: 'varchar', length: 255 })
  name_ar: string;

  @Column({ type: 'varchar', length: 255, default: '' })
  name_en: string;

  @Column({ type: 'varchar', length: 255, default: '' })
  role: string;

  @Column({
    type: 'decimal',
    precision: 12,
    scale: 2,
    default: 0,
    transformer: decimalNumberTransformer,
  })
  monthly_salary: number;

  @Column({ type: 'varchar', length: 32, default: '' })
  phone: string;

  @Column({ type: 'text' })
  responsibilities: string;

  @Column({ type: 'text' })
  responsibilities_ar: string;

  @Column({ type: 'text' })
  responsibilities_en: string;

  @Column({ type: 'varchar', length: 32, default: '#EF0606' })
  avatar_color: string;

  @Column({ type: 'varchar', length: 2048, default: '' })
  photo_url: string;

  @Column({ type: 'varchar', length: 32, default: 'active' })
  status: string;

  @Column({ type: 'varchar', length: 32 })
  created_at: string;
}
