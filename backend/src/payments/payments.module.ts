import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Order } from './entities/order.entity';
import { OrderItem } from './entities/order-item.entity';
import { StockReservation } from './entities/stock-reservation.entity';
import { Address } from '../addresses/entities/address.entity';
import { Variante } from '../variantes/entities/variante.entity';
import { StockModule } from '../stock/stock.module';
import { ShippingService } from './shipping.service';
import { StockReservationService } from './stock-reservation.service';
import { MercadoPagoService } from './mercado-pago.service';
import { ReceiptService } from './receipt.service';
import { PaymentsService } from './payments.service';
import { PaymentsController } from './payments.controller';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      Order,
      OrderItem,
      StockReservation,
      Address,
      Variante,
    ]),
    StockModule,
  ],
  controllers: [PaymentsController],
  providers: [
    ShippingService,
    StockReservationService,
    MercadoPagoService,
    ReceiptService,
    PaymentsService,
  ],
  exports: [PaymentsService, ShippingService, StockReservationService],
})
export class PaymentsModule {}
