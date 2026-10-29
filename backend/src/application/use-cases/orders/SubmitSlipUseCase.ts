import { fail } from '../../../domain/errors';
import type { IOrderRepository } from '../../../domain/interfaces/IOrderRepository';
import type { ISlipStorage, ISlipVerifier } from '../../../domain/interfaces/ISlipVerifier';

/**
 * Customer (or staff) attaches a transfer slip to an unpaid order.
 * - Same picture already used on another order → refused.
 * - Verifier on: slip is read; wrong amount, wrong receiving account or a
 *   transaction already used elsewhere → rejected; otherwise the order becomes "paid".
 * - Verifier off: waits for staff to check it by hand.
 */
class SubmitSlipUseCase {
  orderRepository: IOrderRepository; slipVerifier: ISlipVerifier; storage: ISlipStorage;
  constructor(orderRepository: IOrderRepository, slipVerifier: ISlipVerifier, storage: ISlipStorage) {
    this.orderRepository = orderRepository;
    this.slipVerifier = slipVerifier;
    this.storage = storage;
  }

  async execute(order: any, file: { buffer: Buffer; mimetype: string }) {
    const updated = await this.attach(order, file);
    // A new slip replaces the old picture (e.g. after a rejection).
    if (order.slipUrl && order.slipUrl !== updated.slipUrl) await this.storage.removeSlip(order.slipUrl);
    return updated;
  }

  private async attach(order: any, file: { buffer: Buffer; mimetype: string }) {
    if (order.status !== 'pending_payment') throw fail('This order is not waiting for payment', 409);

    const slipHash = this.storage.sha256(file.buffer);
    if (await this.orderRepository.findOtherWithSlipHash(slipHash, order.orderId)) {
      throw fail('This slip has already been used for another order', 409);
    }

    const slipUrl = await this.storage.saveSlip(file.buffer, file.mimetype);
    const data: any = { slipUrl, slipHash, slipAmount: null, paymentRef: null, slipUploadedAt: new Date() };

    if (!this.slipVerifier.enabled) {
      // No stored message: the screens say "waiting for check" in the reader's language.
      Object.assign(data, { slipStatus: 'pending_review', slipMessage: null });
      return this.orderRepository.update(order.orderId, data);
    }

    const reading = await this.slipVerifier.verify(file.buffer, file.mimetype);
    const reject = (message: string) => this.orderRepository.update(order.orderId, { ...data, slipStatus: 'rejected', slipMessage: message });

    if (!reading.ok || !reading.transRef) return reject(reading.message);
    if (await this.orderRepository.findOtherWithPaymentRef(reading.transRef, order.orderId)) {
      return reject('This slip has already been used for another order');
    }
    if (!(Number(reading.amount) + 0.001 >= Number(order.totalAmount))) {
      return reject(`Slip amount ${reading.amount} is less than the order total ${Number(order.totalAmount)}`);
    }
    const receiver = (process.env.SLIP_RECEIVER_NAME || '').toLowerCase();
    if (receiver && !(reading.receiverName || '').toLowerCase().includes(receiver)) {
      return reject('Money was sent to a different account');
    }

    return this.orderRepository.update(order.orderId, {
      ...data,
      paymentRef: reading.transRef,
      slipAmount: reading.amount,
      slipStatus: 'verified',
      slipMessage: reading.message,
      status: 'paid',
      paidAt: new Date(),
    });
  }
}

export default SubmitSlipUseCase;
