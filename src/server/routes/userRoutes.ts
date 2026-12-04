import { randomUUID } from 'crypto';
import { Router } from 'express';
import { z } from 'zod';
import { UserModel, UserNoteModel } from '../db/models';
import { AuthenticatedRequest, requireAuth } from '../middleware/authMiddleware';

export const userRouter = Router();

userRouter.use(requireAuth);

userRouter.get('/workspace', async (req: AuthenticatedRequest, res, next) => {
  try {
    const userId = req.user!.sub;
    const [user, notes] = await Promise.all([
      UserModel.findOne({ userId }).select('-passwordHash').lean(),
      UserNoteModel.find({ userId }).sort({ createdAt: -1 }).lean(),
    ]);
    if (!user) {
      res.status(404).json({ error: 'USER_NOT_FOUND', message: 'User not found' });
      return;
    }
    res.json({
      user,
      notes,
    });
  } catch (err) {
    next(err);
  }
});

const PreferencesSchema = z.object({
  themePreference: z.enum(['light', 'dark', 'system']).optional(),
  savedWatchlistClientIds: z.array(z.string().min(1)).max(50).optional(),
  fullName: z.string().trim().min(2).max(80).optional(),
});

userRouter.patch('/preferences', async (req: AuthenticatedRequest, res, next) => {
  try {
    const userId = req.user!.sub;
    const parsed = PreferencesSchema.parse(req.body);
    const update: Record<string, unknown> = {};
    if (parsed.themePreference) update.themePreference = parsed.themePreference;
    if (parsed.savedWatchlistClientIds) {
      update.savedWatchlistClientIds = Array.from(new Set(parsed.savedWatchlistClientIds));
    }
    if (parsed.fullName) update.fullName = parsed.fullName;

    const updated = await UserModel.findOneAndUpdate(
      { userId },
      { $set: update },
      { new: true }
    )
      .select('-passwordHash')
      .lean();

    res.json({ user: updated });
  } catch (err) {
    next(err);
  }
});

const CreateNoteSchema = z.object({
  clientId: z.string().optional(),
  title: z.string().trim().min(1).max(120),
  content: z.string().trim().min(1).max(2000),
});

userRouter.post('/notes', async (req: AuthenticatedRequest, res, next) => {
  try {
    const userId = req.user!.sub;
    const parsed = CreateNoteSchema.parse(req.body);
    const note = await UserNoteModel.create({
      noteId: `NOTE-${randomUUID().slice(0, 10).toUpperCase()}`,
      userId,
      clientId: parsed.clientId,
      title: parsed.title,
      content: parsed.content,
    });
    res.status(201).json({ note });
  } catch (err) {
    next(err);
  }
});

userRouter.get('/notes/:noteId', async (req: AuthenticatedRequest, res, next) => {
  try {
    const userId = req.user!.sub;
    const note = await UserNoteModel.findOne({ noteId: req.params.noteId }).lean();
    if (!note) {
      res.status(404).json({ error: 'NOT_FOUND', message: 'Note not found' });
      return;
    }
    if (note.userId !== userId) {
      res.status(403).json({
        error: 'FORBIDDEN',
        message: 'Access denied: cannot read another user’s private workspace record',
      });
      return;
    }
    res.json({ note });
  } catch (err) {
    next(err);
  }
});

userRouter.delete('/notes/:noteId', async (req: AuthenticatedRequest, res, next) => {
  try {
    const userId = req.user!.sub;
    const note = await UserNoteModel.findOne({ noteId: req.params.noteId }).lean();
    if (!note) {
      res.status(404).json({ error: 'NOT_FOUND', message: 'Note not found' });
      return;
    }
    if (note.userId !== userId) {
      res.status(403).json({
        error: 'FORBIDDEN',
        message: 'Access denied: cannot delete another user’s private workspace record',
      });
      return;
    }
    await UserNoteModel.deleteOne({ noteId: req.params.noteId, userId });
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});
