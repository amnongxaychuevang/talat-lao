import { Router } from 'express';
import { z } from 'zod';
import { ADMIN, SALES, guestOrderLimiter, optionalToken, validate, verifyToken } from '../../../shared/http/routeGuards';
import { ANSWER_MAX, QUESTION_MAX, QUESTION_MIN } from '../../../domain/community';
import communityController from './CommunityController';

const r = Router();

// Following a shop
r.get('/shops/:id/follow', optionalToken, communityController.followState);
r.post('/shops/:id/follow', verifyToken, communityController.follow);
r.delete('/shops/:id/follow', verifyToken, communityController.unfollow);
r.get('/me/follows', verifyToken, communityController.myFollows);

// Questions on a product (public read; asking needs an account; the shop answers)
r.get('/products/:id/questions', optionalToken, communityController.productQuestions);
r.post('/products/:id/questions', verifyToken, guestOrderLimiter, validate(z.object({ question: z.string().trim().min(QUESTION_MIN).max(QUESTION_MAX) })), communityController.ask);
r.get('/questions', verifyToken, SALES, communityController.shopQuestions);
r.put('/questions/:id/answer', verifyToken, SALES, validate(z.object({ answer: z.string().trim().min(1).max(ANSWER_MAX) })), communityController.answer);
r.patch('/questions/:id/hidden', verifyToken, ADMIN, validate(z.object({ hidden: z.boolean() })), communityController.setHidden);

export default r;
