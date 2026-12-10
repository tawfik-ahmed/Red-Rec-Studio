import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

export type EmployeeDocument = HydratedDocument<Employee>;

@Schema({ collection: 'employees' })
export class Employee {
  @Prop({ type: Number, required: true, unique: true, index: true })
  id: number;

  @Prop({ type: String, required: true })
  name_ar: string;

  @Prop({ type: String, default: '' })
  name_en: string;

  @Prop({ type: String, default: '' })
  role: string;

  @Prop({ type: Number, default: 0 })
  monthly_salary: number;

  @Prop({ type: String, default: '' })
  phone: string;

  @Prop({ type: String, default: '' })
  responsibilities: string;

  @Prop({ type: String, default: '' })
  responsibilities_ar: string;

  @Prop({ type: String, default: '' })
  responsibilities_en: string;

  @Prop({ type: String, default: '#EF0606' })
  avatar_color: string;

  @Prop({ type: String, default: '' })
  photo_url: string;

  @Prop({ type: String, default: 'active' })
  status: string;

  @Prop({ type: String, default: () => new Date().toISOString() })
  created_at: string;
}

export const EmployeeSchema = SchemaFactory.createForClass(Employee);
