// Reads a Thai bank transfer slip. EasySlip reads the QR on the slip and checks it with
// the bank, so edited or made-up slips fail here. Without an API key every slip goes to
// staff for a manual check.

export interface SlipReading {
  ok: boolean;
  transRef?: string;
  amount?: number;
  receiverName?: string;
  message: string;
}

export interface ISlipVerifier {
  readonly enabled: boolean;
  verify(buffer: Buffer, mimetype: string): Promise<SlipReading>;
}

class EasySlipVerifier implements ISlipVerifier {
  get enabled() {
    return (process.env.SLIP_PROVIDER || 'none').toLowerCase() === 'easyslip' && !!process.env.SLIP_API_KEY;
  }

  async verify(buffer: Buffer, mimetype: string): Promise<SlipReading> {
    const form = new FormData();
    form.append('file', new Blob([new Uint8Array(buffer)], { type: mimetype }), 'slip');

    let body: any;
    try {
      const res = await fetch('https://developer.easyslip.com/api/v1/verify', {
        method: 'POST',
        headers: { Authorization: `Bearer ${process.env.SLIP_API_KEY}` },
        body: form,
        signal: AbortSignal.timeout(20000),
      });
      body = await res.json();
    } catch (err: any) {
      return { ok: false, message: `Slip service unavailable: ${err.message}` };
    }

    if (body?.status !== 200 || !body?.data) {
      return { ok: false, message: `Slip is not valid (${body?.message || 'unknown error'})` };
    }
    const data = body.data;
    return {
      ok: true,
      transRef: data.transRef,
      amount: Number(data.amount?.amount),
      receiverName: [data.receiver?.account?.name?.th, data.receiver?.account?.name?.en].filter(Boolean).join(' / '),
      message: 'Slip verified',
    };
  }
}

export default new EasySlipVerifier();
