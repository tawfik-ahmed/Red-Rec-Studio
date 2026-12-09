import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

export type ClientMonthlyProgressDocument = HydratedDocument<ClientMonthlyProgress>;

@Schema({ collection: 'client_monthly_progress' })
export class ClientMonthlyProgress {
  @Prop({ type: Number, required: true, unique: true, index: true })
  id: number;

  @Prop({ type: Number, required: true, index: true })
  client_id: number;

  @Prop({ type: String, required: true, index: true })
  month: string;

  @Prop({ type: Number, default: 0 })
  done_videos: number;

  @Prop({ type: Number, default: 0 })
  done_shooting: number;

  @Prop({ type: Number, default: 0 })
  done_content: number;

  @Prop({ type: Number, default: 0 })
  done_designs: number;

  @Prop({ type: Number, default: 0 })
  done_stories: number;

  @Prop({ type: Number, default: 0 })
  done_posts: number;

  @Prop({ type: Number, default: null })
  custom_fee: number | null;
}

export const ClientMonthlyProgressSchema = SchemaFactory.createForClass(ClientMonthlyProgress);
ClientMonthlyProgressSchema.index({ client_id: 1, month: 1 }, { unique: true });
