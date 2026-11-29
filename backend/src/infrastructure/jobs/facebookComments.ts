import { scheduleJob } from './jobRunner';
import { COMMENT_POLL_EVERY_MS } from '../../domain/facebookComments';
import { pollPageComments } from '../../modules/facebook/application/FacebookCommentHandler';

/** Reads new comments on connected Facebook Pages and answers them (CF orders, AI replies). */
export function startFacebookCommentJob() {
  scheduleJob('facebook_comments', COMMENT_POLL_EVERY_MS, 30_000, () => pollPageComments());
}
