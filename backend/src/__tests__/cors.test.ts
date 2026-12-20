import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { isOriginAllowed } from '../app.js';
import { env } from '../config/env.js';

describe('CORS Origin Policy', () => {
  it('allows requests with no Origin header (native mobile / curl)', () => {
    assert.equal(isOriginAllowed(undefined), true);
  });

  it('allows configured origins and strips trailing slashes', () => {
    const original = env.corsOrigins;
    try {
      env.corsOrigins = ['http://localhost:8081', 'https://happycrew.in'];
      assert.equal(isOriginAllowed('http://localhost:8081'), true);
      assert.equal(isOriginAllowed('http://localhost:8081/'), true);
      assert.equal(isOriginAllowed('https://happycrew.in'), true);
    } finally {
      env.corsOrigins = original;
    }
  });

  it('rejects unlisted origins in production without throwing', () => {
    const originalOrigins = env.corsOrigins;
    const originalEnv = env.NODE_ENV;
    try {
      env.corsOrigins = ['https://happycrew.in'];
      env.NODE_ENV = 'production';
      assert.equal(isOriginAllowed('https://evil.example.com'), false);
      assert.equal(isOriginAllowed('http://localhost:8081'), false);

      env.corsOrigins = [];
      assert.equal(isOriginAllowed('https://evil.example.com'), false);
    } finally {
      env.corsOrigins = originalOrigins;
      env.NODE_ENV = originalEnv;
    }
  });

  it('allows local development origins when NODE_ENV is development', () => {
    const originalOrigins = env.corsOrigins;
    const originalEnv = env.NODE_ENV;
    try {
      env.corsOrigins = ['https://happycrew.in'];
      env.NODE_ENV = 'development';
      assert.equal(isOriginAllowed('http://localhost:8081'), true);
      assert.equal(isOriginAllowed('http://127.0.0.1:19006'), true);
      assert.equal(isOriginAllowed('https://evil.example.com'), false);
    } finally {
      env.corsOrigins = originalOrigins;
      env.NODE_ENV = originalEnv;
    }
  });
});
