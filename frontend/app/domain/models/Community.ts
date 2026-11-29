// Following shops and questions on products (rules on the server: backend/src/domain/community.ts).

export const QUESTION_MIN = 5;
export const QUESTION_MAX = 500;
export const ANSWER_MAX = 1000;

export interface FollowState {
  followers: number;
  following: boolean;
}

export interface FollowedShop {
  shopId: number;
  name: string;
  nameEn: string | null;
  slug: string;
  logoUrl: string | null;
  liveNow: boolean;
  since: string;
}

export interface ProductQuestion {
  questionId: number;
  productId: number;
  question: string;
  answer: string | null;
  answeredAt: string | null;
  createdAt: string;
  /** "ສົມໃຈ ສ.": never the full name. */
  asker: string;
  mine: boolean;
}

export interface ShopQuestion extends ProductQuestion {
  hidden: boolean;
  product: { productId: number; sku: string; name: string; nameEn: string | null; color: string | null; size: string | null; imageUrl: string | null };
}

export type QuestionFilter = 'open' | 'answered' | 'all';
