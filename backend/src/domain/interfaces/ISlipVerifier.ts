export interface SlipReading {
  ok: boolean;
  transRef?: string;
  amount?: number;
  receiverName?: string;
  /** false when the money went to an account that is not the shop's (the provider knows the shop's account). */
  toShopAccount?: boolean;
  message: string;
}

/** Reads a bank transfer slip and checks it with the bank. */
export interface ISlipVerifier {
  readonly enabled: boolean;
  verify(buffer: Buffer, mimetype: string): Promise<SlipReading>;
}

/** Where slip images are kept (private: only staff and the order's owner may see them). */
export interface ISlipStorage {
  saveSlip(buffer: Buffer, mimetype: string): Promise<string>;
  removeSlip(name?: string | null): Promise<void>;
  sha256(buffer: Buffer): string;
}
