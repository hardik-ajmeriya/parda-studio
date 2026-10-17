import { Router } from 'express';
import { z } from 'zod';
import rateLimit from 'express-rate-limit';
import { validateBody } from '../../middleware/validate.js';
import { ok } from '../../lib/http.js';
import { ChatSession } from '../../models/ChatSession.js';
import { stylistReply } from './stylist.js';

const chatSchema = z.object({
  sessionId: z.string().regex(/^[a-f\d]{24}$/i).nullish(),
  message: z.string().trim().min(1, 'Type a message').max(500, 'Keep it under 500 characters'),
  language: z.enum(['en', 'gu', 'hi']).default('en'),
  context: z.object({
    room: z.string().max(40).optional(),
    facing: z.enum(['north', 'south', 'east', 'west', 'unknown']).optional(),
    fabricIds: z.array(z.string()).max(10).optional(),
    quoteId: z.string().optional(),
  }).default({}),
});

const limiter = rateLimit({ windowMs: 10 * 60 * 1000, limit: 30, standardHeaders: 'draft-7', legacyHeaders: false,
  message: { success: false, error: { code: 'TOO_MANY_REQUESTS', message: 'Please wait a few minutes before asking more.' } } });

export const aiPublicRouter = Router();

aiPublicRouter.post('/stylist/chat', limiter, validateBody(chatSchema), async (req, res) => {
  const { sessionId, message, language, context } = req.body as z.infer<typeof chatSchema>;
  let session = sessionId ? await ChatSession.findById(sessionId) : null;
  if (!session) session = await ChatSession.create({ language, context, messages: [] });
  const history = session.messages.map((m) => ({ role: m.role as 'user' | 'assistant', text: m.text ?? '' }));
  const out = await stylistReply(history, message, language, context);
  session.messages.push({ role: 'user', text: message }, { role: 'assistant', text: out.reply });
  if (session.messages.length > 40) session.messages.splice(0, session.messages.length - 40);
  await session.save();
  return ok(res, { sessionId: session._id, ...out });
});
