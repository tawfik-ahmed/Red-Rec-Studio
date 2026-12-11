import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';

export type TaskNotificationHistoryDocument =
  HydratedDocument<TaskNotificationHistory>;

@Schema({
  collection: 'task_notification_history',
  timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' },
})
export class TaskNotificationHistory {
  @Prop({ type: Types.ObjectId, ref: 'User', required: true, index: true })
  user: Types.ObjectId;

  @Prop({ type: Number, required: true, index: true })
  task_id: number;

  @Prop({ type: String, required: true })
  task_title: string;

  @Prop({ type: String, required: true, index: true })
  task_month: string;

  @Prop({ type: String, required: true })
  assigned_at: string;

  created_at: Date;
  updated_at: Date;
}

export const TaskNotificationHistorySchema =
  SchemaFactory.createForClass(TaskNotificationHistory);
TaskNotificationHistorySchema.index(
  { user: 1, task_id: 1 },
  { unique: true },
);
