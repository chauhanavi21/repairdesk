/** Real Chrome + real Java server. Requires Node 22+ and Chrome/Edge; no npm install. */
import { spawn, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, writeFileSync, createWriteStream } from 'node:fs';
import { resolve, join } from 'node:path';
import { createServer } from 'node:net';
import assert from 'node:assert/strict';

const root = resolve(import.meta.dirname, '..');
const runId = Date.now().toString(36);
const output = join(root, 'test-results', runId);
mkdirSync(output, { recursive: true });
const jar = resolve(root, process.argv[2] || 'target/repairdesk-1.0.0.jar');
const chromePath = [
  process.env.CHROME_BIN,
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
]
  .filter(Boolean)
  .find(existsSync);
assert(existsSync(jar), 'Build the application with ./mvnw verify first.');
assert(chromePath, 'Chrome/Edge not found. Set CHROME_BIN to a browser executable.');
const pause = (ms) => new Promise((r) => setTimeout(r, ms));
async function until(check, label, timeout = 25000) {
  const end = Date.now() + timeout;
  while (Date.now() < end) {
    try {
      if (await check()) return;
    } catch {}
    await pause(100);
  }
  throw new Error('Timed out: ' + label);
}
async function freePort() {
  const server = createServer();
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const port = server.address().port;
  await new Promise((r) => server.close(r));
  return port;
}
const port = await freePort(),
  debugPort = await freePort(),
  base = `http://127.0.0.1:${port}`;
const log = createWriteStream(join(output, 'server.log'));
const server = spawn(
  'java',
  [
    '-jar',
    jar,
    `--server.port=${port}`,
    '--server.address=127.0.0.1',
    '--spring.profiles.active=demo',
    `--spring.datasource.url=jdbc:h2:file:${join(output, 'db').replaceAll('\\', '/')};MODE=PostgreSQL;DB_CLOSE_ON_EXIT=FALSE`,
    '--debug=false',
    '--logging.level.root=WARN',
  ],
  { cwd: root, windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] },
);
server.stdout.pipe(log);
server.stderr.pipe(log);
server.on('error', (error) => console.error('Java startup:', error.message));
let chrome,
  ws,
  send,
  checks = 0;
const problems = [];
const results = [];
async function check(label, fn) {
  await fn();
  checks++;
  results.push(label);
  console.log(`PASS ${label}`);
}
try {
  await until(
    async () => {
      const r = await fetch(base + '/actuator/health');
      return r.ok;
    },
    'Java startup',
    45000,
  );
  chrome = spawn(
    chromePath,
    [
      `--remote-debugging-port=${debugPort}`,
      '--remote-debugging-address=127.0.0.1',
      `--user-data-dir=${join(output, 'chrome-profile')}`,
      '--headless=new',
      '--no-first-run',
      '--disable-gpu',
      '--disable-background-networking',
      '--lang=en-US',
      '--window-size=1440,1000',
      ...(process.env.CI ? ['--no-sandbox'] : []),
      'about:blank',
    ],
    { windowsHide: true, stdio: 'ignore' },
  );
  chrome.on('error', (error) => console.error('Browser startup:', error.message));
  let target;
  await until(async () => {
    const list = await (await fetch(`http://127.0.0.1:${debugPort}/json`)).json();
    target = list.find((t) => t.type === 'page');
    return !!target;
  }, 'Chrome startup');
  ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((r, j) => {
    ws.onopen = r;
    ws.onerror = j;
  });
  let nextId = 0;
  const pending = new Map();
  ws.onclose = () => {
    for (const request of pending.values()) {
      clearTimeout(request.timeout);
      request.reject(new Error('Browser connection closed.'));
    }
    pending.clear();
  };
  ws.onmessage = (event) => {
    const msg = JSON.parse(event.data);
    if (msg.id) {
      const request = pending.get(msg.id);
      if (request) {
        clearTimeout(request.timeout);
        pending.delete(msg.id);
        msg.error ? request.reject(new Error(msg.error.message)) : request.resolve(msg.result);
      }
    } else if (msg.method === 'Runtime.exceptionThrown')
      problems.push(
        msg.params.exceptionDetails.exception?.description || msg.params.exceptionDetails.text,
      );
    else if (msg.method === 'Log.entryAdded' && msg.params.entry.source === 'security')
      problems.push(msg.params.entry.text);
  };
  send = (method, params = {}) =>
    new Promise((resolve, reject) => {
      const id = ++nextId;
      const timeout = setTimeout(() => {
        pending.delete(id);
        reject(new Error(`CDP timeout: ${method}`));
      }, 20000);
      pending.set(id, { resolve, reject, timeout });
      ws.send(JSON.stringify({ id, method, params }));
    });
  const evaluate = async (expression) => {
    const r = await send('Runtime.evaluate', {
      expression,
      awaitPromise: true,
      returnByValue: true,
    });
    if (r.exceptionDetails)
      throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
    return r.result?.value;
  };
  const click = async (selector) => {
    assert(
      await evaluate(
        `(()=>{const e=document.querySelector(${JSON.stringify(selector)});if(!e)return false;e.click();return true})()`,
      ),
      'Missing button ' + selector,
    );
  };
  const text = () => evaluate('document.body.innerText');
  const fill = (values) =>
    evaluate(
      `(()=>{for(const [name,value] of Object.entries(${JSON.stringify(values)})){const e=document.querySelector('form [name="'+name+'"]');if(!e)throw new Error('Missing input '+name);e.value=String(value);e.dispatchEvent(new Event('input',{bubbles:true}));e.dispatchEvent(new Event('change',{bubbles:true}));}})()`,
    );
  const page = async (name) => {
    await evaluate(`location.hash=${JSON.stringify(name)}`);
    await until(
      () =>
        evaluate(
          `document.querySelector('[data-page="${name}"]')?.getAttribute('aria-current')==='page'`,
        ),
      'navigate ' + name,
    );
  };
  const submit = async () => {
    assert(
      await evaluate(`document.querySelector('#operation-form').reportValidity()`),
      'Invalid test form: ' +
        (await evaluate(
          `JSON.stringify([...document.querySelectorAll('#operation-form :invalid')].map(e=>({name:e.name,value:e.value,message:e.validationMessage})))`,
        )),
    );
    await evaluate(`document.querySelector('#operation-form').requestSubmit()`);
    await until(
      () =>
        evaluate(
          `!document.querySelector('#dialog').open && !document.querySelector('[form="operation-form"]').disabled`,
        ),
      'form save and workspace refresh',
    );
  };
  const create = async (name, values) => {
    await click(`[data-action="${name}"]`);
    await fill(values);
    await submit();
  };
  const snapshot = () => evaluate(`fetch('/api/overview').then(r=>r.json())`);
  const browserApi = (path, method = 'GET', body) =>
    evaluate(
      `(async()=>{const s=await fetch('/api/session').then(r=>r.json());const r=await fetch(${JSON.stringify('/api' + path)},{method:${JSON.stringify(method)},headers:{'Content-Type':'application/json','X-CSRF-TOKEN':s.csrfToken},${body ? `body:${JSON.stringify(JSON.stringify(body))},` : ''}});return {status:r.status,body:await r.text()};})()`,
    );
  const screenshot = async (name) => {
    await evaluate("document.querySelector('#toasts').replaceChildren()");
    await pause(300); // Let responsive layout and navigation transitions finish.
    const image = await send('Page.captureScreenshot', {
      format: 'png',
      captureBeyondViewport: false,
    });
    writeFileSync(join(output, name + '.png'), Buffer.from(image.data, 'base64'));
  };
  await send('Page.enable');
  await send('Runtime.enable');
  await send('Log.enable');
  await send('Emulation.setDeviceMetricsOverride', {
    width: 1440,
    height: 1000,
    deviceScaleFactor: 1,
    mobile: false,
  });
  await send('Page.navigate', { url: base });
  await until(() => evaluate(`!!document.querySelector('#login-form')`), 'login screen');
  await screenshot('login');
  await check('invalid credentials show a useful error', async () => {
    await fill({ password: 'wrong' });
    await evaluate("document.querySelector('#login-form').requestSubmit()");
    await until(
      () => evaluate("document.querySelector('.form-error')?.textContent.includes('Invalid')"),
      'login feedback',
    );
  });
  await check('demo sign-in loads the workshop', async () => {
    await click('[data-action="demo-login"]');
    await until(() => evaluate("!!document.querySelector('.sidebar')"), 'demo sign-in');
    assert((await snapshot()).jobs.length >= 6);
  });
  await screenshot('overview');
  const pages = [
    'overview',
    'jobs',
    'board',
    'customers',
    'parts',
    'invoices',
    'activity',
    'settings',
  ];
  await check('all eight staff screens render', async () => {
    for (const name of pages) {
      await page(name);
      assert(await evaluate("!!document.querySelector('#main h1')"));
    }
  });
  const customerName = 'Browser Customer ' + runId,
    partName = 'Browser connector ' + runId,
    kitName = 'Browser adhesive kit ' + runId,
    model = 'Browser laptop ' + runId;
  await check('customer intake form saves contact details', async () => {
    await page('customers');
    await create('new-customer', {
      name: customerName,
      email: 'browser-' + runId + '@example.test',
      phone: '555-0188',
    });
    assert((await text()).includes(customerName));
  });
  await check('part catalog accepts exact dollar amounts', async () => {
    await page('parts');
    await create('new-part', {
      name: partName,
      sku: 'B-' + runId,
      priceCents: '24.99',
      quantity: 3,
      threshold: 1,
    });
    await create('new-part', {
      name: kitName,
      sku: 'KIT-' + runId,
      priceCents: '4.25',
      quantity: 1,
      threshold: 1,
    });
    assert((await text()).includes(partName));
    assert((await text()).includes(kitName));
  });
  let data = await snapshot();
  const customer = data.customers.find((c) => c.name === customerName),
    part = data.parts.find((p) => p.name === partName),
    kit = data.parts.find((p) => p.name === kitName),
    technician = data.technicians.find((t) => t.role === 'TECHNICIAN');
  let job;
  await check('new repair appears on the workbench', async () => {
    await page('jobs');
    await create('new-job', {
      customerId: customer.id,
      technicianId: technician.id,
      deviceType: 'LAPTOP',
      priority: 'URGENT',
      deviceModel: model,
      serialNumber: 'PRIVATE-SERIAL',
      issue: 'Does not charge. <script>window.injected=true</script>',
      dueDate: new Date().toISOString().slice(0, 10),
    });
    assert((await text()).includes(model));
    data = await snapshot();
    job = data.jobs.find((j) => j.deviceModel === model);
  });
  await check('internal notes are safely escaped', async () => {
    await click(`[data-action="job-detail"][data-id="${job.id}"]`);
    await click('[data-action="new-note"]');
    await fill({ body: 'Private bench note <script>window.injected=true</script>' });
    await submit();
    assert.equal(await evaluate('window.injected'), undefined);
  });
  await check('diagnosis transition is recorded', async () => {
    await click(`[data-action="job-detail"][data-id="${job.id}"]`);
    await click('[data-action="status"][data-status="DIAGNOSING"]');
    await submit();
    assert.equal((await snapshot()).jobs.find((j) => j.id === job.id).status, 'DIAGNOSING');
  });
  await check('multi-part estimate editor and exact total fit a phone', async () => {
    await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
    await click(`[data-action="job-detail"][data-id="${job.id}"]`);
    await click('[data-action="estimate"]');
    await click('[data-action="estimate-add-part"]');
    await click('[data-action="estimate-add-part"]');
    await fill({
      summary: 'Replace charging port and verify power delivery.',
      laborCents: '50.00',
      taxBasisPoints: '8.25',
      'estimate-part-0': part.id,
      'estimate-part-1': part.id,
      'estimate-quantity-1': 2,
    });
    assert(await evaluate("document.querySelector('[name=estimate-part-1]').validity.customError"));
    await fill({ 'estimate-part-1': kit.id });
    await click('[data-action="estimate-add-part"]');
    await click('[data-estimate-part]:last-child [data-action="estimate-remove-part"]');
    assert(await evaluate("document.querySelector('#quote-preview').textContent.includes('$90.38')"));
    assert(await evaluate("document.querySelector('#dialog').scrollWidth<=document.querySelector('#dialog').clientWidth+1"));
    await submit();
    job = (await snapshot()).jobs.find((j) => j.id === job.id);
    assert.equal(job.totalCents, 9038);
    assert.deepEqual(job.parts.map(({ partId, quantity, unitCents }) => [partId, quantity, unitCents]), [
      [part.id, 1, 2499], [kit.id, 2, 425],
    ]);
    await send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1000, deviceScaleFactor: 1, mobile: false });
  });
  await check('reopening an estimate restores its part choices and quantities', async () => {
    await click(`[data-action="job-detail"][data-id="${job.id}"]`);
    await click('[data-action="estimate"]');
    assert.deepEqual(await evaluate(`[...document.querySelectorAll('[data-estimate-part]')].map(row=>[Number(row.querySelector('select').value),row.querySelector('input').valueAsNumber])`),
      [[part.id, 1], [kit.id, 2]]);
    await click('[data-action="close-dialog"]');
  });
  const openAnonymousPortal = async () => {
    await click('.profile [data-action="logout"]');
    await until(() => evaluate("!!document.querySelector('#login-form')"), 'staff logout');
    await evaluate(`location.hash=${JSON.stringify('track/' + job.portalToken)}`);
    await until(() => evaluate("!!document.querySelector('.portal-content')"), 'public tracking');
  };
  const signIn = async (email, password) => {
    await evaluate("location.hash='overview'");
    await until(() => evaluate("!!document.querySelector('#login-form')"), 'staff login page');
    await fill({ email, password });
    await evaluate("document.querySelector('#login-form').requestSubmit()");
    await until(() => evaluate("!!document.querySelector('.sidebar')"), 'staff signed in');
  };
  await check('tracking link shows itemized prices and hides private fields', async () => {
    await openAnonymousPortal();
    const content = await text();
    assert(content.includes(model));
    assert(content.includes(partName + ' × 1'));
    assert(content.includes(kitName + ' × 2'));
    assert(content.includes('$4.25 each'));
    assert(!content.includes('PRIVATE-SERIAL'));
    assert(!content.includes('Private bench note'));
    assert(!content.includes('browser-' + runId + '@example.test'));
  });
  await screenshot('customer-portal');
  await check('customer sees which part is short and approval reserves nothing', async () => {
    await click('[data-action="decision"][data-decision="APPROVED"]');
    await evaluate("document.querySelector('#operation-form').requestSubmit()");
    await until(
      () => evaluate(`document.querySelector('.form-error')?.textContent.includes(${JSON.stringify(kitName)})`),
      'customer approval identifies the short part',
    );
    await signIn('owner@repairdesk.local', 'RepairDemo!2026');
    data = await snapshot();
    assert.equal(data.jobs.find((j) => j.id === job.id).status, 'AWAITING_APPROVAL');
    assert.equal(data.parts.find((p) => p.id === part.id).reserved, 0);
    assert.equal(data.parts.find((p) => p.id === kit.id).reserved, 0);
    await page('parts');
    await click(`[data-action="restock"][data-id="${kit.id}"]`);
    await fill({ quantity: 2, reason: 'Supplier kit delivery' });
    await submit();
    await openAnonymousPortal();
  });
  await check('customer can approve an estimate without staff credentials', async () => {
    await click('[data-action="decision"][data-decision="APPROVED"]');
    await submit();
    assert(
      await evaluate(
        "document.querySelector('.portal-card .badge').textContent.includes('Approved')",
      ),
    );
  });
  await check('approval reserves every quoted part', async () => {
    await signIn('owner@repairdesk.local', 'RepairDemo!2026');
    data = await snapshot();
    const p = data.parts.find((p) => p.id === part.id);
    const k = data.parts.find((p) => p.id === kit.id);
    assert.equal(p.quantity, 3);
    assert.equal(p.reserved, 1);
    assert.equal(k.quantity, 3);
    assert.equal(k.reserved, 2);
  });
  const changeStatus = async (status) => {
    await page('jobs');
    await click(`[data-action="job-detail"][data-id="${job.id}"]`);
    await click(`[data-action="status"][data-status="${status}"]`);
    await submit();
  };
  await check('starting repair consumes all reserved parts', async () => {
    await changeStatus('IN_REPAIR');
    data = await snapshot();
    const p = data.parts.find((p) => p.id === part.id);
    const k = data.parts.find((p) => p.id === kit.id);
    assert.equal(p.quantity, 2);
    assert.equal(p.reserved, 0);
    assert.equal(k.quantity, 1);
    assert.equal(k.reserved, 0);
  });
  await page('board');
  await screenshot('repair-board');
  let invoice;
  await check('ready-for-pickup issues an immutable invoice', async () => {
    await changeStatus('READY');
    data = await snapshot();
    invoice = data.invoices.find((i) => i.jobId === job.id);
    assert.equal(invoice.totalCents, 9038);
    assert.deepEqual(invoice.parts.map(({ name, quantity, unitCents }) => [name, quantity, unitCents]), [
      [partName, 1, 2499], [kitName, 2, 425],
    ]);
  });
  await check('unpaid device cannot be collected', async () => {
    await page('jobs');
    await click(`[data-action="job-detail"][data-id="${job.id}"]`);
    await click('[data-action="status"][data-status="COLLECTED"]');
    await evaluate("document.querySelector('#operation-form').requestSubmit()");
    await until(
      () => evaluate("document.querySelector('.form-error')?.textContent.includes('Settle')"),
      'unpaid collection error',
    );
    await click('[data-action="close-dialog"]');
  });
  await check('invoice view contains the full repair breakdown', async () => {
    await page('invoices');
    await click(`[data-action="invoice"][data-id="${invoice.id}"]`);
    assert((await text()).includes(customerName));
    assert((await text()).includes('$90.38'));
    assert((await text()).includes(partName));
    assert((await text()).includes(kitName + ' × 2'));
  });
  await screenshot('invoice');
  await check('invoice print layout produces a PDF', async () => {
    const pdf = await send('Page.printToPDF', { printBackground: true, preferCSSPageSize: true });
    const bytes = Buffer.from(pdf.data, 'base64');
    assert(bytes.length > 2000);
    assert(bytes.subarray(0, 5).toString() === '%PDF-');
    writeFileSync(join(output, 'invoice.pdf'), bytes);
  });
  await check('payment form records an external receipt', async () => {
    await click(`[data-action="payment"][data-id="${invoice.id}"]`);
    await fill({ amountCents: '90.38', method: 'CARD', reference: 'Terminal-BROWSER-1' });
    await submit();
    assert.equal((await snapshot()).invoices.find((i) => i.id === invoice.id).paidCents, 9038);
  });
  await check('settled repair can be collected', async () => {
    await changeStatus('COLLECTED');
    assert.equal((await snapshot()).jobs.find((j) => j.id === job.id).status, 'COLLECTED');
  });
  await check('received stock is reflected in the part ledger', async () => {
    await page('parts');
    await click(`[data-action="restock"][data-id="${part.id}"]`);
    await fill({ quantity: 4, reason: 'Supplier receipt B-100' });
    await submit();
    data = await snapshot();
    assert.equal(data.parts.find((p) => p.id === part.id).quantity, 6);
    await click(`[data-action="part-history"][data-id="${part.id}"]`);
    assert((await text()).includes('Supplier receipt B-100'));
    await click('[data-action="close-dialog"]');
  });
  await check('customer history includes the collected device', async () => {
    await evaluate(`location.hash=${JSON.stringify('jobs?customer=' + customer.id)}`);
    await until(
      () => evaluate("!!document.querySelector('[data-action=filter]')"),
      'customer history',
    );
    await click('[data-action="filter"][data-value="all"]');
    assert((await text()).includes(model));
  });
  await check('search filters work orders', async () => {
    await evaluate(
      `(()=>{const e=document.querySelector('#search');e.value=${JSON.stringify(model)};e.dispatchEvent(new Event('input',{bubbles:true}));})()`,
    );
    assert.equal(await evaluate("document.querySelectorAll('tbody tr').length"), 1);
  });
  await check('CSV export includes persisted repair', async () => {
    const r = await browserApi('/reports/jobs.csv');
    assert.equal(r.status, 200);
    assert(r.body.includes(model));
  });
  await check('activity records customer approval and payment', async () => {
    data = await snapshot();
    assert(
      data.activity.some(
        (a) => a.action === 'ESTIMATE_APPROVED' && a.detail.includes('WO-' + job.id),
      ),
    );
    assert(
      data.activity.some(
        (a) => a.action === 'PAYMENT_RECORDED' && a.detail.includes('INV-' + invoice.id),
      ),
    );
  });
  const staffEmail = 'browser-tech-' + runId + '@example.test';
  await check('owner can create technician access', async () => {
    await page('settings');
    await create('new-account', {
      name: 'Browser Technician',
      email: staffEmail,
      password: 'BrowserStaff!2026',
      role: 'TECHNICIAN',
    });
    await click('[data-action="staff-list"]');
    await until(() => evaluate("document.querySelector('#dialog').open"), 'staff list');
    assert((await text()).includes(staffEmail));
    await click('[data-action="close-dialog"]');
  });
  for (const width of [360, 390, 768, 1024, 1440, 1920])
    await check(`all staff screens fit ${width}px`, async () => {
      await send('Emulation.setDeviceMetricsOverride', {
        width,
        height: 1000,
        deviceScaleFactor: 1,
        mobile: width < 600,
      });
      for (const name of pages) {
        await page(name);
        assert(
          await evaluate('document.documentElement.scrollWidth<=window.innerWidth+1'),
          `Horizontal overflow: ${name} at ${width}`,
        );
      }
    });
  await check('mobile drawer navigation works', async () => {
    await send('Emulation.setDeviceMetricsOverride', {
      width: 390,
      height: 844,
      deviceScaleFactor: 1,
      mobile: true,
    });
    await page('overview');
    await click('.mobile-menu');
    assert(await evaluate("document.querySelector('.sidebar').classList.contains('open')"));
    await page('board');
    assert(!(await evaluate("document.querySelector('.sidebar').classList.contains('open')")));
  });
  await page('overview');
  await screenshot('mobile');
  await check('technician account cannot receive stock or record payments', async () => {
    await click('.profile [data-action="logout"]');
    await until(() => evaluate("!!document.querySelector('#login-form')"), 'logout');
    await signIn(staffEmail, 'BrowserStaff!2026');
    await page('parts');
    assert.equal(
      await evaluate(
        "document.querySelectorAll('[data-action=new-part],[data-action=restock]').length",
      ),
      0,
    );
    assert.equal(
      (
        await browserApi('/parts/' + part.id + '/restock', 'POST', {
          quantity: 1,
          reason: 'Forbidden',
        })
      ).status,
      403,
    );
    assert.equal(
      (
        await browserApi('/invoices/' + invoice.id + '/payments', 'POST', {
          amountCents: 1,
          method: 'CASH',
          reference: 'Forbidden',
          requestKey: 'forbidden-' + runId,
        })
      ).status,
      403,
    );
  });
  await check('session survives a browser reload', async () => {
    await send('Page.reload');
    await until(() => evaluate("!!document.querySelector('.sidebar')"), 'session restore');
    // textContent, not innerText: at phone widths the closed drawer is hidden from layout by design.
    assert(
      await evaluate(
        "document.querySelector('.profile-copy')?.textContent.includes('Browser Technician')",
      ),
    );
  });
  await check('portal reports collected status and settled balance', async () => {
    await evaluate(`location.hash=${JSON.stringify('track/' + job.portalToken)}`);
    await until(() => evaluate("!!document.querySelector('.portal-content')"), 'collected portal');
    assert((await text()).includes('Collected'));
    assert((await text()).includes('$0.00'));
    const invoiceContent = await evaluate(`[...document.querySelectorAll('.portal-card')].find(card=>card.querySelector('h2')?.textContent==='Your repair invoice')?.innerText`);
    assert(invoiceContent.includes(partName) && invoiceContent.includes(kitName));
    assert(await evaluate('document.documentElement.scrollWidth<=window.innerWidth+1'));
  });
  await check('no runtime exceptions or CSP violations', async () =>
    assert.deepEqual(problems, []),
  );
  writeFileSync(
    join(output, 'results.json'),
    JSON.stringify({ passed: checks, results, problems }, null, 2),
  );
  console.log(`\n${checks} browser checks passed. Artifacts: ${output}`);
} catch (error) {
  console.error(error);
  writeFileSync(
    join(output, 'failure.json'),
    JSON.stringify({ error: error.message, problems, passed: checks }, null, 2),
  );
  process.exitCode = 1;
} finally {
  if (ws?.readyState === WebSocket.OPEN) {
    try {
      await send('Browser.close');
    } catch {}
    ws.close();
  }
  chrome?.kill();
  if (process.platform === 'win32')
    spawnSync('taskkill.exe', ['/PID', String(server.pid), '/T', '/F'], {
      windowsHide: true,
      stdio: 'ignore',
    });
  else server.kill();
  log.end();
}
