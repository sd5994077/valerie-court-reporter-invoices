const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { test } = require('node:test');
const ts = require('typescript');

// Run the real send route and SMS provider with only the Twilio client replaced.
function load(file, dependencies) {
  const source = fs.readFileSync(path.join(__dirname, '..', file), 'utf8');
  const compiled = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, esModuleInterop: true }
  }).outputText;
  const loaded = { exports: {} };
  const requireStub = name => {
    assert.ok(name in dependencies, `Unexpected dependency: ${name}`);
    return dependencies[name];
  };
  const silent = { log() {}, info() {}, warn() {}, error() {} };
  const env = { TWILIO_ACCOUNT_SID: 'test-sid', TWILIO_AUTH_TOKEN: 'test-token', TWILIO_FROM: '+12025550100' };
  new Function('require', 'module', 'exports', 'console', 'process', compiled)(
    requireStub, loaded, loaded.exports, silent, { env }
  );
  return loaded.exports;
}

async function send(notifications, rejectedNumbers = []) {
  const sentTo = [];
  const twilio = () => ({
    messages: {
      create: async ({ to }) => {
        if (rejectedNumbers.includes(to)) throw new Error('Rejected by provider');
        sentTo.push(to);
        return { sid: 'test-message', status: 'queued' };
      }
    }
  });
  const providers = load('src/lib/notifications/providers.ts', { twilio });
  const { default: handler } = load('pages/api/notifications/send.ts', {
    '../../../src/lib/notifications/providers': providers
  });
  const result = {};
  const res = {
    status(code) { result.status = code; return this; },
    json(body) { result.body = body; return this; }
  };
  await handler({ method: 'POST', body: { notifications } }, res);
  return { ...result, sentTo };
}

const sms = (...recipients) => ({ appealId: 'test', channel: 'sms', daysLeft: 3, message: 'Test', recipients });
const counts = (processed, successCount, failureCount) => ({ success: true, processed, successCount, failureCount });

test('an SMS reminder with no valid recipient counts as failed', async () => {
  for (const notification of [sms('invalid'), sms('invalid', '2025550101'), sms()]) {
    const { status, body, sentTo } = await send([notification]);
    assert.equal(status, 200);
    assert.deepEqual(body, counts(1, 0, 1));
    assert.deepEqual(sentTo, []);
  }
});

test('a mixed batch counts each reminder and still sends the valid ones', async () => {
  const { body, sentTo } = await send([
    sms('+12025550101'),
    sms('invalid'),
    { ...sms('owner@example.com'), channel: 'email' }
  ]);
  assert.deepEqual(body, counts(3, 2, 1));
  assert.deepEqual(sentTo, ['+12025550101']);
});

test('an invalid number does not stop delivery to valid recipients of the same reminder', async () => {
  const { body, sentTo } = await send([sms('invalid', '+12025550101')]);
  assert.deepEqual(body, counts(1, 1, 0));
  assert.deepEqual(sentTo, ['+12025550101']);
});

test('a provider rejection still counts as failed', async () => {
  const { body, sentTo } = await send([sms('+12025550101'), sms('+12025550102')], ['+12025550102']);
  assert.deepEqual(body, counts(2, 1, 1));
  assert.deepEqual(sentTo, ['+12025550101']);
});
