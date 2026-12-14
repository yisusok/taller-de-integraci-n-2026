import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  JoinColumn,
  Index,
} from 'typeorm';
import { Order } from './order.entity';

const numericTransformer = {
  to: (value: number): number => value,
  from: (value: string | number): number => Number(value),
};

@Entity('order_items')
@Index('idx_order_items_order_id', ['orderId'])
export class OrderItem {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ type: 'uuid', name: 'order_id' })
  orderId!: string;

  @ManyToOne(() => Order, (order) => order.items, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'order_id' })
  order?: Order;

  @Column({ type: 'uuid', name: 'producto_id' })
  productoId!: string;

  @Column({ type: 'uuid', name: 'variante_id' })
  varianteId!: string;

  @Column({ type: 'varchar', length: 180, name: 'nombre_producto' })
  nombreProducto!: string;

  @Column({ type: 'varchar', length: 100, nullable: true })
  marca?: string | null;

  @Column({ type: 'varchar', length: 40 })
  talle!: string;

  @Column({ type: 'varchar', length: 60 })
  color!: string;

  @Column({ type: 'varchar', length: 80, name: 'sku_variante', nullable: true })
  skuVariante?: string | null;

  @Column({
    type: 'decimal',
    precision: 10,
    scale: 2,
    name: 'precio_unitario',
    transformer: numericTransformer,
  })
  precioUnitario!: number;

  @Column({ type: 'int' })
  cantidad!: number;

  @Column({
    type: 'decimal',
    precision: 10,
    scale: 2,
    transformer: numericTransformer,
  })
  subtotal!: number;
}
