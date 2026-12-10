import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

export type ClientDocument = HydratedDocument<Client>;

@Schema({ collection: 'clients' })
export class Client {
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
  logo_url: string;

  @Prop({ type: String, default: '' })
  phone: string;

  @Prop({ type: Number, default: 0 })
  monthly_fee: number;

  @Prop({ type: Number, default: 0 })
  pkg_videos: number;

  @Prop({ type: Number, default: 0 })
  pkg_shooting: number;

  @Prop({ type: Number, default: 0 })
  pkg_content: number;

  @Prop({ type: Number, default: 0 })
  pkg_designs: number;

  @Prop({ type: Number, default: 0 })
  pkg_stories: number;

  @Prop({ type: Number, default: 0 })
  pkg_posts: number;

  @Prop({ type: String, default: 'active' })
  status: string;

  @Prop({ type: String, default: '' })
  notes: string;

  @Prop({ type: String, default: () => new Date().toISOString() })
  created_at: string;
}

export const ClientSchema = SchemaFactory.createForClass(Client);
