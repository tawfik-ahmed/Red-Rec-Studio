import {
  Column,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { decimalNumberTransformer } from '../../common/schemas/decimal-number.transformer';
import { Client } from './client.schema';

@Entity('client_payments')
export class ClientPayment {
  @PrimaryGeneratedColumn('increment', { type: 'int', unsigned: true })
  id: number;

  @Column({ type: 'int', unsigned: true })
  client_id: number;

  @ManyToOne(() => Client, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'client_id' })
  client: Client;

  @Column({ type: 'varchar', length: 7 })
  month: string;

  @Column({
    type: 'decimal',
    precision: 12,
    scale: 2,
    default: 0,
    transformer: decimalNumberTransformer,
  })
  amount: number;

  @Column({ type: 'varchar', length: 10 })
  payment_date: string;

  @Column({ type: 'varchar', length: 64, default: 'InstaPay' })
  method: string;

  @Column({ type: 'text' })
  notes: string;

  @Column({ type: 'varchar', length: 32 })
  created_at: string;
}
