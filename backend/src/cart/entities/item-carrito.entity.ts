import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  JoinColumn,
  CreateDateColumn,
  UpdateDateColumn,
  Unique,
  Check,
  Index,
} from 'typeorm';
import { Carrito } from './carrito.entity';
import { Variante } from '../../variantes/entities/variante.entity';

@Entity('items_carrito')
@Unique('uq_items_carrito_carrito_variante', ['carrito_id', 'variante_id'])
@Index('idx_items_carrito_carrito_id', ['carrito_id'])
@Check('chk_items_carrito_cantidad_positive', '"cantidad" >= 1')
export class ItemCarrito {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ type: 'uuid', name: 'carrito_id' })
  carrito_id!: string;

  @ManyToOne(() => Carrito, (carrito) => carrito.items, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'carrito_id' })
  carrito?: Carrito;

  @Column({ type: 'uuid', name: 'variante_id' })
  variante_id!: string;

  @ManyToOne(() => Variante, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'variante_id' })
  variante?: Variante;

  @Column({ type: 'int' })
  cantidad!: number;

  @CreateDateColumn({ type: 'timestamptz', name: 'created_at' })
  created_at!: Date;

  @UpdateDateColumn({ type: 'timestamptz', name: 'updated_at' })
  updated_at!: Date;
}
