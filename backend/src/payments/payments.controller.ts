import {
  Body,
  Controller,
  Get,
  Header,
  Headers,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Request,
} from '@nestjs/common';
import { Public } from '../auth/decorators/public.decorator';
import { CalculateShippingDto } from './dto/calculate-shipping.dto';
import { CreateCheckoutDto } from './dto/create-checkout.dto';
import { PaymentsService } from './payments.service';
import type { CheckoutUser, WebhookPayload } from './payments.service';

interface AuthenticatedRequest {
  user: CheckoutUser;
}

@Controller('payments')
export class PaymentsController {
  constructor(private readonly paymentsService: PaymentsService) {}

  @Public()
  @Post('shipping/quote')
  @HttpCode(HttpStatus.OK)
  calculateShipping(@Body() dto: CalculateShippingDto) {
    return this.paymentsService.calculateShipping(
      dto.codigoPostal,
      dto.subtotal,
    );
  }

  @Post('checkout')
  createCheckout(
    @Request() req: AuthenticatedRequest,
    @Body() dto: CreateCheckoutDto,
  ) {
    return this.paymentsService.createCheckout(req.user, dto);
  }

  @Get('orders')
  getMyOrders(@Request() req: AuthenticatedRequest) {
    return this.paymentsService.getMyOrders(req.user.id);
  }

  @Get('orders/:id')
  getOrder(
    @Request() req: AuthenticatedRequest,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.paymentsService.getOrderById(req.user.id, id);
  }

  @Post('orders/:id/confirm-return')
  @HttpCode(HttpStatus.OK)
  confirmReturn(
    @Request() req: AuthenticatedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body()
    body: { status: 'success' | 'failure' | 'pending'; paymentId?: string },
  ) {
    return this.paymentsService.confirmOrderReturn(
      req.user.id,
      id,
      body.status,
      body.paymentId,
    );
  }

  @Get('orders/:id/receipt')
  @Header('Content-Type', 'text/html; charset=utf-8')
  getReceipt(
    @Request() req: AuthenticatedRequest,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.paymentsService.getOrderReceiptHtml(req.user, id);
  }

  @Public()
  @Post('webhook')
  @HttpCode(HttpStatus.OK)
  handleWebhook(
    @Body() payload: WebhookPayload,
    @Headers('x-signature') xSignature?: string,
    @Headers('x-request-id') xRequestId?: string,
  ) {
    return this.paymentsService.processWebhook(payload, xSignature, xRequestId);
  }
}
