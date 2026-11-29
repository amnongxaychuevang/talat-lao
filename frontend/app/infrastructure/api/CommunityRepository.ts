import { useApiClient } from './apiClient';
import { API_ENDPOINTS, path, withQuery } from './endpoints';
import type { ApiResponse } from './types';
import type { FollowState, FollowedShop, ProductQuestion, QuestionFilter, ShopQuestion } from '../../domain/models/Community';

// Following shops; questions on products (asked by customers, answered by the shop).
export const communityRepository = {
  async followState(shopId: number) {
    return (await useApiClient()<ApiResponse<FollowState>>(path(API_ENDPOINTS.community.follow, { id: shopId }))).data;
  },
  async follow(shopId: number) {
    return (await useApiClient()<ApiResponse<FollowState>>(path(API_ENDPOINTS.community.follow, { id: shopId }), { method: 'POST' })).data;
  },
  async unfollow(shopId: number) {
    return (await useApiClient()<ApiResponse<FollowState>>(path(API_ENDPOINTS.community.follow, { id: shopId }), { method: 'DELETE' })).data;
  },
  async myFollows() {
    return (await useApiClient()<ApiResponse<{ shops: FollowedShop[] }>>(API_ENDPOINTS.community.myFollows)).data.shops;
  },

  async productQuestions(productId: number) {
    return (await useApiClient()<ApiResponse<{ questions: ProductQuestion[] }>>(path(API_ENDPOINTS.community.productQuestions, { id: productId }))).data.questions;
  },
  async ask(productId: number, question: string) {
    return (await useApiClient()<ApiResponse<{ question: ProductQuestion }>>(path(API_ENDPOINTS.community.productQuestions, { id: productId }), { method: 'POST', body: { question } })).data.question;
  },

  async shopQuestions(q: { status?: QuestionFilter; page?: number; limit?: number } = {}) {
    return (await useApiClient()<ApiResponse<{ questions: ShopQuestion[]; total: number; page: number; limit: number; open: number }>>(
      withQuery(API_ENDPOINTS.community.questions, { status: q.status ?? 'open', page: q.page ?? 1, limit: q.limit ?? 20 }),
    )).data;
  },
  async answer(questionId: number, answer: string) {
    return (await useApiClient()<ApiResponse<{ question: ProductQuestion }>>(path(API_ENDPOINTS.community.answer, { id: questionId }), { method: 'PUT', body: { answer } })).data.question;
  },
  async setHidden(questionId: number, hidden: boolean) {
    await useApiClient()(path(API_ENDPOINTS.community.hidden, { id: questionId }), { method: 'PATCH', body: { hidden } });
  },
};
