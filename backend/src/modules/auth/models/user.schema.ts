import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, PopulatedDoc, Types } from 'mongoose';
import type { EmployeeDocument } from '../../employees/models/employee.schema';

export type UserDocument = HydratedDocument<User>;

export enum UserRole {
  ADMIN = 'admin',
  MEMBER = 'member',
  OWNER = 'owner',
}

export function hasAdminAccess(role: UserRole): boolean {
  return role === UserRole.ADMIN || role === UserRole.OWNER;
}

@Schema({ collection: 'users', timestamps: { createdAt: 'createdAt', updatedAt: false } })
export class User {
  @Prop({ type: String, required: true, unique: true, index: true, lowercase: true, trim: true })
  username: string;

  @Prop({ type: String, required: true, trim: true })
  displayName: string;

  @Prop({ type: String, required: true, enum: Object.values(UserRole) })
  role: UserRole;

  @Prop({ type: Boolean, required: true, default: true })
  isActive: boolean;

  @Prop({ type: Types.ObjectId, ref: 'Employee', required: true })
  employee: PopulatedDoc<EmployeeDocument>;

  @Prop({ type: String, required: true, select: false })
  passwordHash: string;

  @Prop({ type: String, required: true, select: false })
  passwordSalt: string;

  createdAt: Date;
}

export const UserSchema = SchemaFactory.createForClass(User);
UserSchema.index(
  { employee: 1 },
  { unique: true, partialFilterExpression: { employee: { $type: 'objectId' } } },
);
