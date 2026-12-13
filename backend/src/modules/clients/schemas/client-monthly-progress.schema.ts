import {
  Column,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  Unique,
} from 'typeorm';
import { decimalNumberTransformer } from '../../common/schemas/decimal-number.transformer';
import { Client } from './client.schema';

@Entity('client_monthly_progress')
@Unique('UQ_client_monthly_progress_client_month', ['client_id', 'month'])
export class ClientMonthlyProgress {
  @PrimaryGeneratedColumn('increment', { type: 'int', unsigned: true })
  id: number;

  @Column({ type: 'int', unsigned: true })
  client_id: number;

  @ManyToOne(() => Client, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'client_id' })
  client: Client;

  @Column({ type: 'varchar', length: 7 })
  month: string;

  @Column({ type: 'int', unsigned: true, default: 0 })
  done_videos: number;

  @Column({ type: 'int', unsigned: true, default: 0 })
  done_shooting: number;

  @Column({ type: 'int', unsigned: true, default: 0 })
  done_content: number;

  @Column({ type: 'int', unsigned: true, default: 0 })
  done_designs: number;

  @Column({ type: 'int', unsigned: true, default: 0 })
  done_stories: number;

  @Column({ type: 'int', unsigned: true, default: 0 })
  done_posts: number;

  @Column({
    type: 'decimal',
    precision: 12,
    scale: 2,
    nullable: true,
    transformer: decimalNumberTransformer,
  })
  custom_fee: number | null;
}
