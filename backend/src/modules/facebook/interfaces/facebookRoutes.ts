import { Router } from 'express';
import { z } from 'zod';
import { ADMIN, validate, verifyToken } from '../../../shared/http/routeGuards';
import facebookController from './FacebookController';

const fbSettingsSchema = z.object({
  fbPageId: z.string().trim().max(64).optional().nullable(),
  fbPageName: z.string().trim().max(150).optional().nullable(),
  fbAccessToken: z.string().trim().max(1000).optional().nullable(),
  aiAutoReply: z.boolean().optional(),
  aiPromptNote: z.string().trim().max(2000).optional().nullable(),
});

const fbTestSchema = z.object({
  message: z.string().trim().min(1).max(1000),
  channel: z.enum(['messenger', 'comment']).optional(),
});

const fbOAuthPagesSchema = z.object({
  code: z.string().trim().min(1),
  redirectUri: z.string().trim().url(),
  state: z.string().trim().min(1),
});

const fbOAuthConnectSchema = z.object({
  connectSessionId: z.string().trim().min(1),
  pageId: z.string().trim().min(1).max(64),
});

const facebookRoutes = Router();

// Public Meta Webhook endpoints
facebookRoutes.get('/facebook/webhook', facebookController.verifyWebhook.bind(facebookController));
facebookRoutes.post('/facebook/webhook', facebookController.handleWebhook.bind(facebookController));

// Shop Admin settings, 1-click OAuth & AI simulator
facebookRoutes.get('/facebook/settings', verifyToken, ADMIN, facebookController.getSettings.bind(facebookController));
facebookRoutes.put('/facebook/settings', verifyToken, ADMIN, validate(fbSettingsSchema), facebookController.updateSettings.bind(facebookController));
facebookRoutes.get('/facebook/oauth/url', verifyToken, ADMIN, facebookController.getOAuthUrl.bind(facebookController));
facebookRoutes.post('/facebook/oauth/pages', verifyToken, ADMIN, validate(fbOAuthPagesSchema), facebookController.exchangeOAuthPages.bind(facebookController));
facebookRoutes.post('/facebook/oauth/connect', verifyToken, ADMIN, validate(fbOAuthConnectSchema), facebookController.connectOAuthPage.bind(facebookController));
facebookRoutes.post('/facebook/disconnect', verifyToken, ADMIN, facebookController.disconnectPage.bind(facebookController));
facebookRoutes.post('/facebook/test-reply', verifyToken, ADMIN, validate(fbTestSchema), facebookController.testReply.bind(facebookController));

export default facebookRoutes;
