import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

export type WorkCategoryDocument = HydratedDocument<WorkCategory>;

@Schema({ collection: 'work_categories' })
export class WorkCategory {
  @Prop({ type: String, required: true, trim: true })
  name: string;

  @Prop({ type: String, required: true, trim: true })
  name_key: string;

  @Prop({ type: String, required: true, trim: true })
  responsibilities: string;

  @Prop({ type: Number, required: true, index: true })
  order: number;
}

export const WorkCategorySchema = SchemaFactory.createForClass(WorkCategory);
WorkCategorySchema.index({ name_key: 1 }, { unique: true });
