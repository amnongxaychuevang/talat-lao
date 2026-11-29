import { scheduleJob } from './jobRunner';
import { COMMENT_POLL_EVERY_MS } from '../../domain/facebookComments';
import { pollPageComments } from '../../modules/facebook/application/FacebookCommentHandler';

/**
 * Reads new comments on connected Facebook Pages and answers them (CF orders, AI replies).
 * Production only by default: a developer's machine connected to the same real Page would answer
 * the same comments a second time (and make a second bill in its own database).
 * FB_COMMENT_POLL=on / off overrides it.
 */
export function commentPollEnabled(env: NodeJS.ProcessEnv = process.env) {
  const flag = env.FB_COMMENT_POLL?.trim().toLowerCase();
  if (flag === 'on') return true;
  if (flag === 'off') return false;
  return env.NODE_ENV === 'production';
}

export function startFacebookCommentJob() {
  if (!commentPollEnabled()) {
    console.log('Facebook comment poller off (not production; set FB_COMMENT_POLL=on to run it here)');
    return;
  }
  scheduleJob('facebook_comments', COMMENT_POLL_EVERY_MS, 30_000, () => pollPageComments());
}
