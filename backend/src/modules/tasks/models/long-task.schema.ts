import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

export type LongTaskDocument = HydratedDocument<LongTask>;

@Schema({ collection: 'long_tasks' })
export class LongTask {
  @Prop({ type: Number, required: true, unique: true, index: true })
  id: number;

  @Prop({ type: String, required: true })
  title: string;

  @Prop({ type: Number, required: true, index: true })
  client_id: number;

  @Prop({ type: Number, required: true, index: true })
  employee_id: number;

  @Prop({ type: String, default: 'videos' })
  category: string;

  @Prop({ type: String, required: true, index: true })
  month: string;

  @Prop({ type: Number, required: true })
  target_count: number;

  @Prop({ type: Number, default: 0 })
  completed_count: number;

  @Prop({ type: Number, default: 0 })
  progress_synced_count: number;

  @Prop({ type: String, default: '' })
  notes: string;

  @Prop({ type: String, default: () => new Date().toISOString() })
  created_at: string;
}

export const LongTaskSchema = SchemaFactory.createForClass(LongTask);
LongTaskSchema.index({ month: 1, employee_id: 1, client_id: 1 });
