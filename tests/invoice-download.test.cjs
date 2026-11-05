const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { test } = require('node:test');
const ts = require('typescript');
const React = require('react');

// Exercise the actual page's download handler with the PDF service isolated.
function loadDownloadHandler(generatePDF) {
  const invoice = { date: '2026-11-04', dueDate: '2026-12-04', lineItems: [] };
  let stateIndex = 0;
  const react = {
    ...React,
    useState: initial => [stateIndex++ === 0 ? invoice : initial, () => {}],
    useEffect: () => {}
  };
  const logs = [];
  const alerts = [];
  const consoleStub = { log: (...args) => logs.push(args), error: (...args) => logs.push(args) };
  const originalLog = consoleStub.log;
  const originalError = consoleStub.error;
  const dependencies = {
    react,
    'next/router': { useRouter: () => ({ push() {} }) },
    '../src/components/SignatureImage': { SignatureImage: () => null },
    '../src/components/VenmoQRCode': { VenmoQRCode: () => null },
    '../src/components/Toast': { Toast: () => null },
    '../src/utils/pdfGenerator': { generatePDF, isProbablyIOS: () => false },
    '../src/config/venmo': { VENMO_HANDLE: '@valerie-deleon-80669' },
    '../src/utils/storage': { safeGetFromStorage: () => invoice },
    '../src/utils/formatters': { formatDate: value => value }
  };
  const source = fs.readFileSync(path.join(__dirname, '../pages/view-invoice.tsx'), 'utf8');
  const compiled = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.React, esModuleInterop: true }
  }).outputText;
  const loaded = { exports: {} };
  const requireStub = name => {
    assert.ok(name in dependencies, `Unexpected dependency: ${name}`);
    return dependencies[name];
  };
  new Function('require', 'module', 'exports', 'console', 'setTimeout', 'navigator', 'alert', compiled)(
    requireStub, loaded, loaded.exports, consoleStub, () => 0,
    { userAgent: 'Regression test' }, message => alerts.push(message)
  );
  const text = node => typeof node === 'string' ? node : Array.isArray(node)
    ? node.map(text).join('') : text(node?.props?.children || []);
  const findButton = node => {
    if (!node) return null;
    if (Array.isArray(node)) return node.map(findButton).find(Boolean);
    if (node.type === 'button' && text(node) === 'Download PDF') return node;
    return findButton(node.props?.children);
  };
  const button = findButton(loaded.exports.default());
  assert.ok(button, 'Download PDF button must exist');
  return { download: button.props.onClick, consoleStub, originalLog, originalError, alerts, invoice };
}

test('saved invoice PDF downloads reach the generator and leave console logging intact', async () => {
  const calls = [];
  const page = loadDownloadHandler(async invoice => {
    calls.push(invoice);
    return { success: true, method: 'download' };
  });
  await assert.doesNotReject(page.download());
  await assert.doesNotReject(page.download());
  assert.deepEqual(calls, [page.invoice, page.invoice]);
  assert.equal(page.consoleStub.log, page.originalLog);
  assert.equal(page.consoleStub.error, page.originalError);
  assert.deepEqual(page.alerts, []);
});

test('a failed PDF download reports the service error and allows a successful retry', async () => {
  let calls = 0;
  const page = loadDownloadHandler(async () => {
    if (++calls === 1) throw new Error('PDF service unavailable');
    return { success: true, method: 'download' };
  });
  await assert.doesNotReject(page.download());
  assert.deepEqual(page.alerts, ['PDF Error: PDF service unavailable']);
  assert.equal(page.consoleStub.log, page.originalLog);
  assert.equal(page.consoleStub.error, page.originalError);
  await assert.doesNotReject(page.download());
  assert.equal(calls, 2);
});
