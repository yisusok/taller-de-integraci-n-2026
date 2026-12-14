import { BadRequestException, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import { StockReservation } from './entities/stock-reservation.entity';
import { ReservationStatus } from './enums/order-status.enum';
import { StockService } from '../stock/stock.service';

export const RESERVATION_TTL_MINUTES = 15;

export interface ReserveItemInput {
  varianteId: string;
  cantidad: number;
  label?: string;
}

@Injectable()
export class StockReservationService {
  constructor(
    @InjectRepository(StockReservation)
    private readonly reservationRepo: Repository<StockReservation>,
    private readonly stockService: StockService,
    private readonly dataSource: DataSource,
  ) {}

  async expireStaleReservations(): Promise<number> {
    const result = await this.reservationRepo
      .createQueryBuilder()
      .update(StockReservation)
      .set({ status: ReservationStatus.EXPIRED })
      .where('status = :status', { status: ReservationStatus.ACTIVE })
      .andWhere('expires_at <= :now', { now: new Date() })
      .execute();

    return result.affected ?? 0;
  }

  async getActiveReservedByVariants(
    varianteIds: string[],
  ): Promise<Map<string, number>> {
    const map = new Map<string, number>();
    if (varianteIds.length === 0) {
      return map;
    }

    const rows = await this.reservationRepo
      .createQueryBuilder('r')
      .select('r.variante_id', 'varianteId')
      .addSelect('COALESCE(SUM(r.cantidad), 0)', 'total')
      .where('r.variante_id IN (:...ids)', { ids: varianteIds })
      .andWhere('r.status = :status', { status: ReservationStatus.ACTIVE })
      .andWhere('r.expires_at > :now', { now: new Date() })
      .groupBy('r.variante_id')
      .getRawMany<{ varianteId: string; total: string | number }>();

    for (const row of rows) {
      map.set(row.varianteId, Number(row.total) || 0);
    }
    return map;
  }

  async reserveForOrder(
    orderId: string,
    items: ReserveItemInput[],
    ttlMinutes = RESERVATION_TTL_MINUTES,
  ): Promise<{ expiresAt: Date; reservations: StockReservation[] }> {
    await this.expireStaleReservations();

    const expiresAt = new Date(Date.now() + ttlMinutes * 60 * 1000);
    const sortedItems = [...items].sort((a, b) =>
      a.varianteId.localeCompare(b.varianteId),
    );

    const reservations = await this.dataSource.transaction(async (manager) => {
      const txRepo = manager.getRepository(StockReservation);
      const created: StockReservation[] = [];

      for (const item of sortedItems) {
        try {
          await manager.query(
            'SELECT pg_advisory_xact_lock(hashtextextended($1, 0))',
            [`reserve:${item.varianteId}`],
          );
        } catch {
          // Fallback silencioso si el entorno de test no es PostgreSQL
        }

        const stockSummary = await this.stockService.getStockSummary(
          item.varianteId,
        );
        const activeRow = await txRepo
          .createQueryBuilder('r')
          .select('COALESCE(SUM(r.cantidad), 0)', 'total')
          .where('r.variante_id = :varianteId', {
            varianteId: item.varianteId,
          })
          .andWhere('r.status = :status', { status: ReservationStatus.ACTIVE })
          .andWhere('r.expires_at > :now', { now: new Date() })
          .getRawOne<{ total: string | number }>();

        const reservedNow = Number(activeRow?.total ?? 0);
        const available = stockSummary.existencias_actuales - reservedNow;

        if (available < item.cantidad) {
          const itemLabel = item.label || item.varianteId;
          throw new BadRequestException(
            `Stock insuficiente para "${itemLabel}". Disponible para reserva: ${Math.max(0, available)}, solicitado: ${item.cantidad}.`,
          );
        }

        const entity = txRepo.create({
          orderId,
          varianteId: item.varianteId,
          cantidad: item.cantidad,
          status: ReservationStatus.ACTIVE,
          expiresAt,
        });
        created.push(await txRepo.save(entity));
      }

      return created;
    });

    return { expiresAt, reservations };
  }

  async consumeReservations(orderId: string): Promise<void> {
    await this.reservationRepo
      .createQueryBuilder()
      .update(StockReservation)
      .set({ status: ReservationStatus.CONSUMED })
      .where('order_id = :orderId', { orderId })
      .andWhere('status = :status', { status: ReservationStatus.ACTIVE })
      .execute();
  }

  async releaseReservations(orderId: string): Promise<void> {
    await this.reservationRepo
      .createQueryBuilder()
      .update(StockReservation)
      .set({ status: ReservationStatus.RELEASED })
      .where('order_id = :orderId', { orderId })
      .andWhere('status = :status', { status: ReservationStatus.ACTIVE })
      .execute();
  }
}
