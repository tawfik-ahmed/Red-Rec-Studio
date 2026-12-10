import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';

export type TargetClientDocument = HydratedDocument<TargetClient>;

export enum TargetClientStatus {
  PENDING = 'pending',
  APPROVED = 'approved',
  DECLINED = 'declined',
}

@Schema({ collection: 'target_clients' })
export class TargetClient {
  @Prop({ type: Number, required: true, unique: true, index: true })
  id: number;

  @Prop({ type: String, required: true })
  name_ar: string;

  @Prop({ type: String, default: '' })
  name_en: string;

  @Prop({ type: String, default: '' })
  category: string;

  @Prop({ type: String, default: '' })
  category_ar: string;

  @Prop({ type: String, default: '' })
  category_en: string;

  @Prop({ type: String, default: '' })
  phone: string;

  @Prop({ type: String, default: '' })
  notes: string;

  @Prop({ type: String, default: '' })
  instagram_url: string;

  @Prop({ type: String, default: '' })
  facebook_url: string;

  @Prop({ type: String, enum: Object.values(TargetClientStatus), default: TargetClientStatus.PENDING })
  status: TargetClientStatus;

  @Prop({ type: Types.ObjectId, ref: 'Employee', required: true, index: true })
  submitted_by_employee: Types.ObjectId;

  @Prop({ type: Number, required: true })
  submitted_by_employee_id: number;

  @Prop({ type: String, required: true })
  submitted_by_employee_name: string;

  @Prop({ type: String, default: '' })
  submitted_by_employee_name_en: string;

  @Prop({ type: Number, default: null })
  client_id: number | null;

  @Prop({ type: String, default: () => new Date().toISOString() })
  created_at: string;

  @Prop({ type: String, default: '' })
  reviewed_at: string;
}

export const TargetClientSchema = SchemaFactory.createForClass(TargetClient);
TargetClientSchema.index({ submitted_by_employee: 1, created_at: -1 });
TargetClientSchema.index({ status: 1, created_at: -1 });
