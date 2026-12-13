import {
  Column,
  Entity,
  Index,
  PrimaryGeneratedColumn,
} from 'typeorm';

@Entity('work_categories')
@Index('UQ_work_categories_name_key', ['name_key'], { unique: true })
export class WorkCategory {
  @PrimaryGeneratedColumn('increment', { type: 'int', unsigned: true })
  id: number;

  @Column({ type: 'varchar', length: 255 })
  name: string;

  @Column({ type: 'varchar', length: 255 })
  name_key: string;

  @Column({ type: 'text' })
  responsibilities: string;

  @Column({ type: 'int', unsigned: true })
  order: number;
}
