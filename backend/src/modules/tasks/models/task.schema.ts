import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

export type TaskDocument = HydratedDocument<Task>;

@Schema({ collection: 'tasks' })
export class Task {
  @Prop({ type: Number, required: true, unique: true, index: true })
  id: number;

  @Prop({ type: String, required: true })
  title: string;

  @Prop({ type: Number, default: null, index: true })
  client_id: number | null;

  @Prop({ type: Number, default: null, index: true })
  employee_id: number | null;

  @Prop({ type: String, default: 'videos' })
  category: string;

  @Prop({ type: String, required: true, index: true })
  month: string;

  @Prop({ type: String, default: 'todo' })
  status: string;

  @Prop({ type: String, default: 'medium' })
  priority: string;

  @Prop({ type: String, default: '' })
  due_date: string;

  @Prop({ type: String, default: '' })
  notes: string;

  @Prop({ type: Number, default: 0 })
  counted_in_package: number;

  @Prop({ type: String, default: () => new Date().toISOString() })
  created_at: string;
}

export const TaskSchema = SchemaFactory.createForClass(Task);
