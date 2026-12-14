import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  JoinColumn,
  CreateDateColumn,
  UpdateDateColumn,
  Index,
} from 'typeorm';
import { Order } from './order.entity';
import { ReservationStatus } from '../enums/order-status.enum';

@Entity('stock_reservations')
@Index('idx_stock_reservations_variante_status', [
  'varianteId',
  'status',
  'expiresAt',
])
@Index('idx_stock_reservations_order_id', ['orderId'])
export class StockReservation {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ type: 'uuid', name: 'order_id' })
  orderId!: string;

  @ManyToOne(() => Order, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'order_id' })
  order?: Order;

  @Column({ type: 'uuid', name: 'variante_id' })
  varianteId!: string;

  @Column({ type: 'int' })
  cantidad!: number;

  @Column({
    type: 'varchar',
    length: 20,
    default: ReservationStatus.ACTIVE,
  })
  status!: ReservationStatus;

  @Column({ type: 'timestamptz', name: 'expires_at' })
  expiresAt!: Date;

  @CreateDateColumn({ name: 'created_at' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt!: Date;
}
