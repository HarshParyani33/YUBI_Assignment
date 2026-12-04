import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import jwt from 'jsonwebtoken';
import { createApp } from '../../src/server/app';
import { connectDatabase, disconnectDatabase } from '../../src/server/db/connection';
import { RefreshTokenModel, UserModel, UserNoteModel } from '../../src/server/db/models';
import { getEnv } from '../../src/server/config/env';

const app = createApp();

describe('JWT Authentication, Cookie Session, Token Expiration & User Isolation', () => {
  beforeAll(async () => {
    await connectDatabase('mongodb://127.0.0.1:29995/unused', true);
  });

  afterAll(async () => {
    await disconnectDatabase();
  });

  beforeEach(async () => {
    await Promise.all([
      UserModel.deleteMany({}),
      RefreshTokenModel.deleteMany({}),
      UserNoteModel.deleteMany({}),
    ]);
  });

  it('Registers a new user, hashes password with bcrypt, and rejects duplicate email', async () => {
    const reg = await request(app).post('/api/auth/register').send({
      fullName: 'Priya Nair',
      email: 'priya@portfopilot.app',
      password: 'StrongPassword#2026',
      confirmPassword: 'StrongPassword#2026',
    });

    expect(reg.status).toBe(201);
    expect(reg.body.user.email).toBe('priya@portfopilot.app');
    expect(reg.body.user.passwordHash).toBeUndefined();
    expect(reg.body.accessToken).toBeTruthy();

    const stored = await UserModel.findOne({ email: 'priya@portfopilot.app' }).lean();
    expect(stored?.passwordHash).toBeTruthy();
    expect(stored?.passwordHash).not.toBe('StrongPassword#2026');
    expect(stored?.passwordHash.startsWith('$2')).toBe(true);

    const dup = await request(app).post('/api/auth/register').send({
      fullName: 'Priya Duplicate',
      email: 'priya@portfopilot.app',
      password: 'StrongPassword#2026',
      confirmPassword: 'StrongPassword#2026',
    });
    expect(dup.status).toBe(409);
  });

  it('Rejects invalid credentials and supports valid login + demo login + logout', async () => {
    await request(app).post('/api/auth/register').send({
      fullName: 'Rohan Sharma',
      email: 'rohan@portfopilot.app',
      password: 'Password#1234',
      confirmPassword: 'Password#1234',
    });

    const bad = await request(app).post('/api/auth/login').send({
      email: 'rohan@portfopilot.app',
      password: 'WrongPassword',
    });
    expect(bad.status).toBe(401);

    const agent = request.agent(app);
    const ok = await agent.post('/api/auth/login').send({
      email: 'rohan@portfopilot.app',
      password: 'Password#1234',
    });
    expect(ok.status).toBe(200);
    expect(ok.body.accessToken).toBeTruthy();
    expect(ok.headers['set-cookie']).toBeDefined();

    // Refresh works with HttpOnly cookie
    const refreshed = await agent.post('/api/auth/refresh').send({});
    expect(refreshed.status).toBe(200);
    expect(refreshed.body.accessToken).toBeTruthy();

    // GET /api/auth/session works with rotated HttpOnly cookie
    const sess = await agent.get('/api/auth/session');
    expect(sess.status).toBe(200);
    expect(sess.body.authenticated).toBe(true);
    expect(sess.body.user.email).toBe('rohan@portfopilot.app');

    // Logout revokes refresh token
    const out = await agent.post('/api/auth/logout').send({});
    expect(out.status).toBe(200);

    const afterLogout = await agent.post('/api/auth/refresh').send({});
    expect(afterLogout.status).toBe(401);

    // Demo login works
    const demo = await request(app).post('/api/auth/demo').send({});
    expect(demo.status).toBe(200);
    expect(demo.body.user.email).toBe('demo@portfopilot.app');
    expect(demo.body.user.role).toBe('DEMO');
  });

  it('Rejects unauthenticated requests and expired JWT tokens', async () => {
    const unauth = await request(app).get('/api/clients');
    expect(unauth.status).toBe(401);

    const env = getEnv();
    const expiredToken = jwt.sign(
      { sub: 'USR-EXP', email: 'exp@test.com', role: 'USER', fullName: 'Exp', type: 'access' },
      env.JWT_ACCESS_SECRET,
      { expiresIn: -10 }
    );

    const expRes = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${expiredToken}`);
    expect(expRes.status).toBe(401);
  });

  it('Enforces strict user data isolation across private workspace notes', async () => {
    const u1 = await request(app).post('/api/auth/register').send({
      fullName: 'User One',
      email: 'user1@portfopilot.app',
      password: 'Password#1111',
      confirmPassword: 'Password#1111',
    });
    const u2 = await request(app).post('/api/auth/register').send({
      fullName: 'User Two',
      email: 'user2@portfopilot.app',
      password: 'Password#2222',
      confirmPassword: 'Password#2222',
    });

    const token1 = u1.body.accessToken;
    const token2 = u2.body.accessToken;

    const noteRes = await request(app)
      .post('/api/user/notes')
      .set('Authorization', `Bearer ${token1}`)
      .send({
        clientId: 'CLI-001',
        title: 'Private Note User 1',
        content: 'Confidential allocation observation',
      });
    expect(noteRes.status).toBe(201);
    const noteId = noteRes.body.note.noteId;

    // User 2 cannot see User 1's notes in workspace
    const ws2 = await request(app)
      .get('/api/user/workspace')
      .set('Authorization', `Bearer ${token2}`);
    expect(ws2.status).toBe(200);
    expect(ws2.body.notes).toHaveLength(0);

    // User 2 gets 403 Forbidden trying to read or delete User 1's note directly
    const readOther = await request(app)
      .get(`/api/user/notes/${noteId}`)
      .set('Authorization', `Bearer ${token2}`);
    expect(readOther.status).toBe(403);

    const delOther = await request(app)
      .delete(`/api/user/notes/${noteId}`)
      .set('Authorization', `Bearer ${token2}`);
    expect(delOther.status).toBe(403);
  });
});
