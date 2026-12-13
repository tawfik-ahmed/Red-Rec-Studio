import {
  Column,
  Entity,
  JoinColumn,
  ManyToOne,
  OneToMany,
  PrimaryGeneratedColumn,
  Unique,
} from 'typeorm';
import { decimalNumberTransformer } from '../../common/schemas/decimal-number.transformer';
import { Employee } from './employee.schema';

@Entity('employee_salary_records')
@Unique('UQ_employee_salary_records_employee_month', ['employee_id', 'month'])
export class EmployeeSalaryRecord {
  @PrimaryGeneratedColumn('increment', { type: 'int', unsigned: true })
  id: number;

  @Column({ type: 'int', unsigned: true })
  employee_id: number;

  @ManyToOne(() => Employee, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'employee_id' })
  employee: Employee;

  @OneToMany(
    () => EmployeeSalaryInstallment,
    (installment) => installment.salary_record,
  )
  installments: EmployeeSalaryInstallment[];

  @Column({ type: 'varchar', length: 7 })
  month: string;

  @Column({
    type: 'decimal',
    precision: 12,
    scale: 2,
    default: 0,
    transformer: decimalNumberTransformer,
  })
  base_salary: number;

  @Column({
    type: 'decimal',
    precision: 12,
    scale: 2,
    default: 0,
    transformer: decimalNumberTransformer,
  })
  bonus: number;

  @Column({
    type: 'decimal',
    precision: 12,
    scale: 2,
    default: 0,
    transformer: decimalNumberTransformer,
  })
  deduction: number;

  @Column({
    type: 'decimal',
    precision: 12,
    scale: 2,
    default: 0,
    transformer: decimalNumberTransformer,
  })
  paid_amount: number;

  @Column({ type: 'varchar', length: 10, default: '' })
  paid_date: string;

  @Column({ type: 'text' })
  notes: string;
}

@Entity('employee_salary_installments')
export class EmployeeSalaryInstallment {
  @PrimaryGeneratedColumn('increment', { type: 'int', unsigned: true })
  id: number;

  @Column({ type: 'int', unsigned: true })
  salary_record_id: number;

  @ManyToOne(() => EmployeeSalaryRecord, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'salary_record_id' })
  salary_record: EmployeeSalaryRecord;

  @Column({
    type: 'decimal',
    precision: 12,
    scale: 2,
    transformer: decimalNumberTransformer,
  })
  amount: number;

  @Column({ type: 'varchar', length: 10 })
  date: string;

  @Column({ type: 'text' })
  notes: string;
}
