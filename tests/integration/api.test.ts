import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import { createApp } from '../../src/server/app';
import { connectDatabase, disconnectDatabase } from '../../src/server/db/connection';
import { simulationService } from '../../src/server/modules/simulation/simulationService';

const app = createApp();

describe('REST API Integration Tests (Supertest + JWT Auth)', () => {
  let token = '';

  beforeAll(async () => {
    await connectDatabase('mongodb://127.0.0.1:29999/unused', true);
  });

  afterAll(async () => {
    await disconnectDatabase();
  });

  beforeEach(async () => {
    await simulationService.initializeSimulation({ seed: 20260401, totalMonths: 24 });
    const demoRes = await request(app).post('/api/auth/demo').send({});
    token = demoRes.body.accessToken;
  });

  it('GET /api/health and /api/public/overview are publicly accessible, while protected routes reject 401', async () => {
    const health = await request(app).get('/api/health');
    expect(health.status).toBe(200);
    expect(health.body.status).toBe('ok');

    const pub = await request(app).get('/api/public/overview');
    expect(pub.status).toBe(200);
    expect(pub.body.clientsCount).toBe(50);

    const unauthDash = await request(app).get('/api/dashboard');
    expect(unauthDash.status).toBe(401);
  });

  it('GET /api/clients returns all 50 distinct clients and GET /api/clients/:id isolates client data', async () => {
    const listRes = await request(app)
      .get('/api/clients')
      .set('Authorization', `Bearer ${token}`);
    expect(listRes.status).toBe(200);
    expect(listRes.body.total).toBe(50);
    expect(listRes.body.clients).toHaveLength(50);

    const detailRes = await request(app)
      .get('/api/clients/CLI-001')
      .set('Authorization', `Bearer ${token}`);
    expect(detailRes.status).toBe(200);
    expect(detailRes.body.policy.clientId).toBe('CLI-001');
    expect(detailRes.body.portfolio.clientId).toBe('CLI-001');

    const missingRes = await request(app)
      .get('/api/clients/CLI-999')
      .set('Authorization', `Bearer ${token}`);
    expect(missingRes.status).toBe(404);
  });

  it('POST /api/compliance/probe blocks restricted asset and executes compliant asset', async () => {
    const blocked = await request(app)
      .post('/api/compliance/probe')
      .set('Authorization', `Bearer ${token}`)
      .send({
        clientId: 'CLI-001',
        assetId: 'LCE-TECH-LEAD',
        side: 'BUY',
        notionalUsd: 20000,
      });
    expect(blocked.status).toBe(200);
    expect(blocked.body.executed).toBe(false);
    expect(blocked.body.decision.approved).toBe(false);
    expect(blocked.body.decision.failedRules).toContain('RULE_01_RESTRICTED_CATEGORY');

    const approved = await request(app)
      .post('/api/compliance/probe')
      .set('Authorization', `Bearer ${token}`)
      .send({
        clientId: 'CLI-002',
        assetId: 'GOV-UST-5Y',
        side: 'BUY',
        notionalUsd: 40000,
      });
    expect(approved.status).toBe(201);
    expect(approved.body.executed).toBe(true);
    expect(approved.body.receipt.clientId).toBe('CLI-002');
    expect(approved.body.receipt.approvalId).toBeTruthy();

    const compRes = await request(app)
      .get('/api/compliance')
      .set('Authorization', `Bearer ${token}`);
    expect(compRes.status).toBe(200);
    expect(compRes.body.summary.executedComplianceBreaches).toBe(0);
    expect(compRes.body.summary.rejectedTrades).toBeGreaterThanOrEqual(1);
  });

  it('POST /api/simulation/step advances 1 month and records real agent activity + risk + transactions', async () => {
    const stepRes = await request(app)
      .post('/api/simulation/step')
      .set('Authorization', `Bearer ${token}`)
      .send({});
    expect(stepRes.status).toBe(200);
    expect(stepRes.body.summary.month).toBe(1);
    expect(stepRes.body.summary.executedComplianceBreaches).toBe(0);

    const [agentRes, riskRes, txRes] = await Promise.all([
      request(app).get('/api/agents/activity?month=1').set('Authorization', `Bearer ${token}`),
      request(app).get('/api/risk').set('Authorization', `Bearer ${token}`),
      request(app).get('/api/transactions').set('Authorization', `Bearer ${token}`),
    ]);
    expect(agentRes.status).toBe(200);
    const names = agentRes.body.activities.map((a: any) => a.agentName);
    expect(names).toContain('CLIENT_PROFILING');
    expect(names).toContain('MARKET_ANALYSIS');
    expect(names).toContain('PORTFOLIO_MANAGER');
    expect(names).toContain('RISK_MANAGEMENT');
    expect(names).toContain('COMPLIANCE');
    expect(names).toContain('EXECUTION');

    expect(riskRes.status).toBe(200);
    expect(riskRes.body.clientRisks).toHaveLength(50);

    expect(txRes.status).toBe(200);
    expect(txRes.body.total).toBeGreaterThan(0);
  });
});
