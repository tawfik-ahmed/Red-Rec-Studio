import { Column, Entity, PrimaryGeneratedColumn } from 'typeorm';
import { decimalNumberTransformer } from '../../common/schemas/decimal-number.transformer';

@Entity('clients')
export class Client {
  @PrimaryGeneratedColumn('increment', { type: 'int', unsigned: true })
  id: number;

  @Column({ type: 'varchar', length: 255 })
  name_ar: string;

  @Column({ type: 'varchar', length: 255, default: '' })
  name_en: string;

  @Column({ type: 'varchar', length: 255, default: '' })
  category: string;

  @Column({ type: 'varchar', length: 255, default: '' })
  category_ar: string;

  @Column({ type: 'varchar', length: 255, default: '' })
  category_en: string;

  @Column({ type: 'varchar', length: 2048, default: '' })
  logo_url: string;

  @Column({ type: 'varchar', length: 32, default: '' })
  phone: string;

  @Column({
    type: 'decimal',
    precision: 12,
    scale: 2,
    default: 0,
    transformer: decimalNumberTransformer,
  })
  monthly_fee: number;

  @Column({ type: 'int', unsigned: true, default: 0 })
  pkg_videos: number;

  @Column({ type: 'int', unsigned: true, default: 0 })
  pkg_shooting: number;

  @Column({ type: 'int', unsigned: true, default: 0 })
  pkg_content: number;

  @Column({ type: 'int', unsigned: true, default: 0 })
  pkg_designs: number;

  @Column({ type: 'int', unsigned: true, default: 0 })
  pkg_stories: number;

  @Column({ type: 'int', unsigned: true, default: 0 })
  pkg_posts: number;

  @Column({ type: 'varchar', length: 32, default: 'active' })
  status: string;

  @Column({ type: 'text' })
  notes: string;

  @Column({ type: 'varchar', length: 32 })
  created_at: string;
}
