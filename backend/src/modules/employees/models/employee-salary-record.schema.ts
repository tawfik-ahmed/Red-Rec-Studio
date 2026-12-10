import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

export type EmployeeSalaryRecordDocument = HydratedDocument<EmployeeSalaryRecord>;

@Schema({ _id: false })
export class EmployeeSalaryInstallment {
  @Prop({ type: Number, required: true })
  amount: number;

  @Prop({ type: String, required: true })
  date: string;

  @Prop({ type: String, default: '' })
  notes: string;
}

const EmployeeSalaryInstallmentSchema =
  SchemaFactory.createForClass(EmployeeSalaryInstallment);

@Schema({ collection: 'employee_salary_records' })
export class EmployeeSalaryRecord {
  @Prop({ type: Number, required: true, unique: true, index: true })
  id: number;

  @Prop({ type: Number, required: true, index: true })
  employee_id: number;

  @Prop({ type: String, required: true, index: true })
  month: string;

  @Prop({ type: Number, default: 0 })
  base_salary: number;

  @Prop({ type: Number, default: 0 })
  bonus: number;

  @Prop({ type: Number, default: 0 })
  deduction: number;

  @Prop({ type: Number, default: 0 })
  paid_amount: number;

  @Prop({ type: String, default: '' })
  paid_date: string;

  @Prop({ type: [EmployeeSalaryInstallmentSchema], default: [] })
  payments: EmployeeSalaryInstallment[];

  @Prop({ type: String, default: '' })
  notes: string;
}

export const EmployeeSalaryRecordSchema = SchemaFactory.createForClass(EmployeeSalaryRecord);
EmployeeSalaryRecordSchema.index({ employee_id: 1, month: 1 }, { unique: true });
