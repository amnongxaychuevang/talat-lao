import { fail } from '../../../domain/errors';
import type { IOrderRepository } from '../../../domain/interfaces/IOrderRepository';
import type { IReturnRepository } from '../../../domain/interfaces/IReturnRepository';
import { mayReturn, planReturn, refundForReturn, type ReturnLineInput } from '../../../domain/returns';

export interface CreateReturnInput {
  lines: ReturnLineInput[];
  /** Money given back; by default the value of the goods returned (never more than is left to refund). */
  refundAmount?: number;
  note?: string;
}

/**
 * The customer brings goods back after receiving them: sellable pieces go back on the shelf,
 * damaged ones are written off, and the refund (if any) is recorded for the cash book.
 */
class CreateReturnUseCase {
  constructor(private orderRepository: IOrderRepository, private returnRepository: IReturnRepository) {}

  execute(orderId: number, viewer: { userId: number }, input: CreateReturnInput) {
    return this.orderRepository.transaction(async (tx) => {
      const order = await this.orderRepository.getById(orderId, tx);
      if (!mayReturn(order)) throw fail('Goods can come back only after the customer received them', 409);

      const plan = planReturn(order, await this.returnRepository.returnedQtyByItem(orderId, tx), input.lines);
      const refundAmount = refundForReturn(
        plan.goodsValue, Number(order.totalAmount), await this.returnRepository.refundedSoFar(orderId, tx), input.refundAmount,
      );
      if (plan.restock.size) await this.orderRepository.moveStock(plan.restock, tx, { reason: 'return', docNo: order.orderNo, userId: viewer.userId });

      const ret = await this.returnRepository.create({
        returnNo: this.returnRepository.generateReturnNo(),
        orderId,
        refundAmount,
        goodsValue: plan.goodsValue,
        costValue: plan.costValue,
        damagedCost: plan.damagedCost,
        note: input.note?.trim() || null,
        createdBy: viewer.userId,
      }, plan.items, tx);
      return { ret, order: await this.orderRepository.getById(orderId, tx) };
    });
  }
}

export default CreateReturnUseCase;
