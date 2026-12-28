import { Router } from 'express';

import { removeToken, saveToken, TOKEN_RE } from '../push.js';
import { requireParent } from './auth.js';

export const pushRouter = Router();
pushRouter.use(requireParent);

/** POST /api/push/register { token: "ExponentPushToken[...]", platform: "ios" | "android" } */
pushRouter.post('/register', async (req, res) => {
  const token = String(req.body.token ?? '');
  if (!TOKEN_RE.test(token)) return res.status(400).json({ message: 'Push token noto‘g‘ri.' });
  await saveToken({
    token,
    phone: req.parent.phone,
    studentIds: req.students.map((s) => String(s._id)),
    platform: ['ios', 'android'].includes(req.body.platform) ? req.body.platform : 'unknown',
  });
  res.json({ ok: true });
});

/** POST /api/push/unregister { token } — hisobdan chiqishda */
pushRouter.post('/unregister', async (req, res) => {
  await removeToken(String(req.body.token ?? ''), req.parent.phone);
  res.json({ ok: true });
});
