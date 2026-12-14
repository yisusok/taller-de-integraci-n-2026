import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  OneToMany,
  JoinColumn,
  CreateDateColumn,
  UpdateDateColumn,
  Index,
} from 'typeorm';
import { User } from '../../users/entities/user.entity';
import { OrderStatus } from '../enums/order-status.enum';
import { OrderItem } from './order-item.entity';

export interface ShippingAddressSnapshot {
  alias: string;
  calle: string;
  numero: string;
  pisoDepto?: string | null;
  ciudad: string;
  provincia: string;
  codigoPostal: string;
}

const numericTransformer = {
  to: (value: number): number => value,
  from: (value: string | number): number => Number(value),
};

@Entity('orders')
@Index('idx_orders_user_created', ['userId', 'createdAt'])
@Index('idx_orders_status', ['status'])
export class Order {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ type: 'varchar', length: 32, unique: true })
  codigo!: string;

  @Column({ type: 'uuid', name: 'user_id' })
  userId!: string;

  @ManyToOne(() => User, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'user_id' })
  user?: User;

  @Column({ type: 'uuid', name: 'address_id', nullable: true })
  addressId?: string | null;

  @Column({ type: 'jsonb', name: 'shipping_address_snapshot' })
  shippingAddressSnapshot!: ShippingAddressSnapshot;

  @Column({
    type: 'varchar',
    length: 80,
    name: 'shipping_method',
    default: 'Andreani Estándar',
  })
  shippingMethod!: string;

  @Column({
    type: 'decimal',
    precision: 10,
    scale: 2,
    name: 'shipping_cost',
    default: 0,
    transformer: numericTransformer,
  })
  shippingCost!: number;

  @Column({
    type: 'decimal',
    precision: 10,
    scale: 2,
    transformer: numericTransformer,
  })
  subtotal!: number;

  @Column({
    type: 'decimal',
    precision: 10,
    scale: 2,
    transformer: numericTransformer,
  })
  total!: number;

  @Column({
    type: 'varchar',
    length: 30,
    default: OrderStatus.PENDING_PAYMENT,
  })
  status!: OrderStatus;

  @Column({
    type: 'varchar',
    length: 120,
    name: 'mp_preference_id',
    nullable: true,
  })
  mpPreferenceId?: string | null;

  @Column({ type: 'text', name: 'mp_init_point', nullable: true })
  mpInitPoint?: string | null;

  @Column({
    type: 'varchar',
    length: 120,
    name: 'mp_payment_id',
    nullable: true,
  })
  mpPaymentId?: string | null;

  @Column({
    type: 'varchar',
    length: 60,
    name: 'mp_payment_status',
    nullable: true,
  })
  mpPaymentStatus?: string | null;

  @Column({ type: 'timestamptz', name: 'paid_at', nullable: true })
  paidAt?: Date | null;

  @Column({
    type: 'timestamptz',
    name: 'reservation_expires_at',
    nullable: true,
  })
  reservationExpiresAt?: Date | null;

  @OneToMany(() => OrderItem, (item) => item.order, {
    cascade: true,
    eager: true,
  })
  items!: OrderItem[];

  @CreateDateColumn({ name: 'created_at' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt!: Date;
}
