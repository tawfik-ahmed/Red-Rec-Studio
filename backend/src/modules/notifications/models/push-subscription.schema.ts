import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';

export type PushSubscriptionDocument = HydratedDocument<PushSubscription>;

@Schema({
  collection: 'push_subscriptions',
  timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' },
})
export class PushSubscription {
  @Prop({ type: Types.ObjectId, ref: 'User', required: true, index: true })
  user: Types.ObjectId;

  @Prop({ type: String, required: true, unique: true, index: true })
  endpoint: string;

  @Prop({ type: Number, default: null })
  expiration_time: number | null;

  @Prop({
    type: {
      p256dh: { type: String, required: true },
      auth: { type: String, required: true },
    },
    _id: false,
    required: true,
  })
  keys: {
    p256dh: string;
    auth: string;
  };

  @Prop({ type: String, default: '' })
  user_agent: string;

  created_at: Date;
  updated_at: Date;
}

export const PushSubscriptionSchema =
  SchemaFactory.createForClass(PushSubscription);
