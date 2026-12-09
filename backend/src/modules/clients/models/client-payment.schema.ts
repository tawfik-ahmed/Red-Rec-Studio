import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

export type ClientPaymentDocument = HydratedDocument<ClientPayment>;

@Schema({ collection: 'client_payments' })
export class ClientPayment {
  @Prop({ type: Number, required: true, unique: true, index: true })
  id: number;

  @Prop({ type: Number, required: true, index: true })
  client_id: number;

  @Prop({ type: String, required: true, index: true })
  month: string;

  @Prop({ type: Number, default: 0 })
  amount: number;

  @Prop({ type: String, required: true })
  payment_date: string;

  @Prop({ type: String, default: 'InstaPay' })
  method: string;

  @Prop({ type: String, default: '' })
  notes: string;

  @Prop({ type: String, default: () => new Date().toISOString() })
  created_at: string;
}

export const ClientPaymentSchema = SchemaFactory.createForClass(ClientPayment);
