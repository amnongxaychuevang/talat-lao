// Automatic slip checking. Lao banks (BCEL, LDB, JDB…) offer no public service that reads a transfer
// slip and confirms it with the bank, so every slip goes to staff, who accept or reject it on the bill.
// Duplicate slips are still refused automatically (same image, see SubmitSlipUseCase).
// A future provider implements ISlipVerifier (enabled = true, verify() reads the slip) and replaces this one.

import type { ISlipVerifier, SlipReading } from '../../domain/interfaces/ISlipVerifier';

class StaffCheckedSlips implements ISlipVerifier {
  readonly enabled = false;

  async verify(): Promise<SlipReading> {
    return { ok: false, message: 'Slips are checked by staff' };
  }
}

export default new StaffCheckedSlips();
