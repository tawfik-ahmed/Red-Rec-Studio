import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

export type RedRecMonthlyTaskDocument = HydratedDocument<RedRecMonthlyTask>;

@Schema({ collection: 'redrec_monthly_tasks' })
export class RedRecMonthlyTask {
  @Prop({ type: Number, required: true, unique: true, index: true })
  id: number;

  @Prop({ type: String, required: true })
  title: string;

  @Prop({ type: String, required: true })
  category: string;

  @Prop({ type: String, required: true, index: true })
  month: string;

  @Prop({ type: String, enum: ['count', 'percentage'], default: 'count' })
  progress_mode: 'count' | 'percentage';

  @Prop({ type: Number, required: true })
  target_count: number;

  @Prop({ type: String, default: '' })
  description: string;
}

export const RedRecMonthlyTaskSchema =
  SchemaFactory.createForClass(RedRecMonthlyTask);
RedRecMonthlyTaskSchema.index({ month: 1, id: 1 });
