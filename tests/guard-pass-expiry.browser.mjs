// Local frontend with intercepted APIs; no society data or messages are changed.
import assert from 'node:assert/strict';
const frontend = process.env.SOCIETYOS_TEST_FRONTEND_URL || 'http://localhost:3000';
const debugging = process.env.SOCIETYOS_TEST_CHROME_URL || 'http://127.0.0.1:9229';
const target = await fetch(`${debugging}/json/new?about:blank`, { method: 'PUT' }).then(response => response.json());
const socket = new WebSocket(target.webSocketDebuggerUrl);
await new Promise(resolve => socket.addEventListener('open', resolve, { once: true }));
let sequence = 0, scenario = 'queue', expiry = 0, walkinRequest = 0;
const pending = new Map(), requests = [], errors = [];
const org = '11111111-1111-4111-8111-111111111111', user = '22222222-2222-4222-8222-222222222222';
const passId = '33333333-3333-4333-8333-333333333333';
const bayId = '55555555-5555-4555-8555-555555555555';
let bay = { id: bayId, slot_number: 'VIS-A1', zone: 'A', slot_type: '4W', status: 'AVAILABLE', visitor_vehicle_plate: null };
const zoneBBays = [
  { ...bay, id: '66666666-6666-4666-8666-666666666666', slot_number: 'VIS-B1', zone: 'B' },
  { ...bay, id: '77777777-7777-4777-8777-777777777777', slot_number: 'VIS-B2', zone: 'Zone B', status: 'RESERVED' },
];
const token = `SOC-PASS-${passId}`;
const delay = ms => new Promise(resolve => setTimeout(resolve, ms));
function command(method, params = {}) {
  const id = ++sequence;
  return new Promise((resolve, reject) => { pending.set(id, { resolve, reject }); socket.send(JSON.stringify({ id, method, params })); });
}
const visitor = (id, name) => ({ id, name, mobile: '9000000000', organization_id: org, active: true });
function pass() {
  expiry ||= Date.now() + 6000;
  return { id: passId, organization_id: org, visitor_id: 'active-person', visitor_visit_id: 'active-visit',
    pass_status: 'ACTIVE', validity_start: new Date(Date.now() - 3600000).toISOString(), validity_end: new Date(expiry).toISOString() };
}
async function intercept(event) {
  const path = new URL(event.request.url).pathname.replace('/api/v1', ''), method = event.request.method;
  requests.push({ path, method });
  let body = [];
  if (method === 'OPTIONS') body = {};
  else if (path === '/auth/refresh-token') body = { accessToken: 'expiry-test-token' };
  else if (path === '/auth/me') body = { user: { id: user, mobileNumber: '9000000000', fullName: 'Test Guard' }, memberships: [{ role: 'GUARD', organizationId: org, permissions: ['visitor:read', 'visitor:manage', 'notice:read'] }] };
  else if (path === '/society-settings/public') body = { name: 'Test Society', emergencyContacts: [], branding: {}, profile: {} };
  else if (path === '/visitors') body = [visitor('active-person', 'Expiring Guest'), visitor('expired-person', 'Expired Guest'), visitor('walkin-person', 'Waiting Walk-in'), visitor('old-person', 'Yesterday Visitor'), visitor('entered-person', 'Today Entry'), visitor('left-person', 'Already Left'), visitor('unrecorded-person', 'Unrecorded Visit')];
  else if (path === '/visitor-visits') body = [
    { id: 'active-visit', organization_id: org, visitor_id: 'active-person', visit_status: 'CONFIRMED' },
    { id: 'expired-visit', organization_id: org, visitor_id: 'expired-person', visit_status: 'CONFIRMED' },
    { id: 'entered-visit', organization_id: org, visitor_id: 'entered-person', visit_status: 'CONFIRMED', actual_entry_time: new Date().toISOString(), visit_purpose: 'Guest', vehicle_plate: 'OD02AB1234' },
    { id: 'left-visit', organization_id: org, visitor_id: 'left-person', visit_status: 'COMPLETED', actual_entry_time: new Date().toISOString(), visit_purpose: 'Delivery' },
    { id: 'old-entered-visit', organization_id: org, visitor_id: 'old-person', visit_status: 'CONFIRMED', actual_entry_time: new Date(Date.now() - 86400000).toISOString() },
    { id: 'unrecorded-visit', organization_id: org, visitor_id: 'unrecorded-person', visit_status: 'COMPLETED', expected_entry_time: new Date().toISOString() },
    ...(scenario === 'queue' ? [
      { id: 'walkin-visit', organization_id: org, visitor_id: 'walkin-person', visit_status: 'PENDING', expected_entry_time: new Date().toISOString(), createdAt: new Date(walkinRequest ||= Date.now() - 590000).toISOString() },
      { id: 'old-visit', organization_id: org, visitor_id: 'old-person', visit_status: 'PENDING', createdAt: new Date(Date.now() - 86400000).toISOString() },
      { id: 'old-approved-visit', organization_id: org, visitor_id: 'old-person', visit_status: 'CONFIRMED', createdAt: new Date(Date.now() - 86400000).toISOString() },
    ] : []),
  ];
  else if (path === '/visitor-passes') body = [pass(), { ...pass(), id: '44444444-4444-4444-8444-444444444444', visitor_id: 'expired-person', visitor_visit_id: 'expired-visit', validity_end: new Date(Date.now() - 1000).toISOString() }];
  else if (path === '/parking-slots/visitor-bays') body = [bay, ...zoneBBays];
  else if (path === `/parking-slots/${bayId}/visitor-occupancy`) {
    assert.equal(method, 'POST');
    assert.equal(JSON.parse(event.request.postData).vehicle_plate, 'OD02AB1234');
    bay = { ...bay, status: 'OCCUPIED', visitor_vehicle_plate: 'OD02AB1234' };
    body = { id: bay.id, status: bay.status, visitor_vehicle_plate: bay.visitor_vehicle_plate };
  } else if (path === `/parking-slots/${bayId}/release-visitor`) {
    assert.equal(method, 'POST');
    assert.equal(JSON.parse(event.request.postData).vehicle_plate, 'OD02AB1234');
    bay = { ...bay, status: 'AVAILABLE', visitor_vehicle_plate: null };
    body = { id: bay.id, status: bay.status, visitor_vehicle_plate: null };
  }
  else if (path === '/visitor-visits/validate-pass') {
    assert.equal(JSON.parse(event.request.postData).token, token);
    const value = pass();
    body = { passId, passCode: passId.toUpperCase(), qrToken: token, visitId: 'active-visit', visitorName: 'Expiring Guest', visitorPhone: '9000000000', residentName: 'Test Host', flat: 'A-101', purpose: 'Guest', passStatus: 'ACTIVE', status: 'CONFIRMED', validityStart: value.validity_start, validityEnd: value.validity_end };
  } else if (path.endsWith('/page')) body = { items: [], total: 0, totalPages: 0, page: 1, limit: 10 };
  else if (path.includes('count')) body = { count: 0 };
  await command('Fetch.fulfillRequest', { requestId: event.requestId, responseCode: 200, responseHeaders: [
    { name: 'Content-Type', value: 'application/json' }, { name: 'Access-Control-Allow-Origin', value: frontend },
    { name: 'Access-Control-Allow-Credentials', value: 'true' },
    { name: 'Access-Control-Allow-Headers', value: 'authorization,content-type,x-organization-id,x-portal-role,x-session-mode' },
    { name: 'Access-Control-Allow-Methods', value: 'GET,POST,PATCH,OPTIONS' },
  ], body: Buffer.from(JSON.stringify(body)).toString('base64') });
}
socket.addEventListener('message', event => {
  const message = JSON.parse(event.data);
  if (message.id) { const task = pending.get(message.id); pending.delete(message.id); message.error ? task?.reject(Error(message.error.message)) : task?.resolve(message.result); }
  else if (message.method === 'Fetch.requestPaused') intercept(message.params).catch(error => errors.push(error.message));
  else if (message.method === 'Runtime.exceptionThrown') errors.push(message.params.exceptionDetails.exception?.description || message.params.exceptionDetails.text);
});
async function evaluate(expression) {
  const result = await command('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
  if (result.exceptionDetails) throw Error(result.exceptionDetails.exception?.description || result.exceptionDetails.text);
  return result.result.value;
}
async function wait(expression, label) {
  const deadline = Date.now() + 20000;
  while (Date.now() < deadline) { if (await evaluate(expression)) return; await delay(50); }
  throw Error(`${label}: ${await evaluate('document.body?.innerText')} ${errors.join(', ')}`);
}
async function navigate(mode) {
  scenario = mode; expiry = 0;
  await command('Page.navigate', { url: `${frontend}/guard` });
  await wait(`document.querySelector('.guard-card')?.textContent.includes('Expiring Guest')`, 'active guest shown');
}
const snapshotRequests = () => requests.filter(request => ['/visitors', '/visitor-visits', '/visitor-passes'].includes(request.path)).length;
try {
  await command('Page.enable'); await command('Runtime.enable');
  await command('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
  await command('Fetch.enable', { patterns: [{ urlPattern: '*/api/v1/*', requestStage: 'Request' }] });
  await command('Page.addScriptToEvaluateOnNewDocument', { source: `localStorage.clear(); sessionStorage.clear(); localStorage.setItem('societyos:guard:session', JSON.stringify({organizationId: '${org}'})); window.confirm = () => true; navigator.mediaDevices.getUserMedia = async () => { throw new Error('Camera disabled in expiry test'); };` });
  await navigate('queue');
  assert.equal(await evaluate(`document.querySelector('#guard-queue-list').textContent.includes('Expired Guest')`), false);
  assert.equal(await evaluate(`document.querySelector('#guard-queue-list').textContent.includes('Yesterday Visitor')`), false);
  assert.equal(await evaluate(`document.querySelector('.guard-queue-counter strong').textContent`), '2');
  await delay(200);
  const before = snapshotRequests();
  await wait(`!document.querySelector('#guard-queue-list').textContent.includes('Expiring Guest')`, 'expired guest disappears without refresh');
  assert.equal(await evaluate(`document.querySelector('.guard-queue-counter strong').textContent`), '1');
  assert.ok(await evaluate(`document.body.innerText.includes('Waiting Approval (1)') && document.body.innerText.includes('Ready to Check-in (0)')`));
  assert.ok(await evaluate(`document.querySelector('#guard-queue-list').textContent.includes('Waiting Walk-in')`));
  assert.equal(snapshotRequests(), before);
  await wait(`[...document.querySelectorAll('button')].some(button => button.textContent.includes('Call Flat / Verify'))`, 'ten-minute countdown completes');
  await evaluate(`[...document.querySelectorAll('button')].find(button => button.textContent.includes('Call Flat / Verify')).click()`);
  await wait(`document.body.innerText.includes('Confirm Verified Approval')`, 'manual verification opens');
  assert.equal(requests.filter(request => request.method === 'PATCH').length, 0, 'opening verification cannot approve a visit');
  console.log('PASS expired guest hidden on load; automatic expiry removes active guest and updates all counts without polling; walk-in remains');

  await wait(`[...document.querySelectorAll('.guard-filter-chip')].some(button => button.textContent.includes('Today Entered (2)'))`, 'today entry count is two');
  assert.ok(await evaluate(`(() => { const strip = document.querySelector('.guard-queue-filters'); const chips = [...strip.querySelectorAll('.guard-filter-chip')]; const firstTop = chips[0].getBoundingClientRect().top; const styles = getComputedStyle(strip); strip.scrollLeft = strip.scrollWidth; return chips.length === 4 && styles.display === 'flex' && styles.overflowX === 'auto' && styles.scrollbarWidth === 'none' && chips.every(chip => Math.abs(chip.getBoundingClientRect().top - firstTop) < 1) && strip.scrollLeft > 0; })()`), 'all four queue filters remain in one horizontally swipeable row');
  await evaluate(`[...document.querySelectorAll('.guard-filter-chip')].find(button => button.textContent.includes('Today Entered')).click()`);
  await wait(`document.querySelectorAll('#guard-queue-list .guard-entered-card').length === 2`, 'actual entered visitors displayed');
  assert.ok(await evaluate(`(() => { const text = document.querySelector('#guard-queue-list').textContent; return text.includes('Today Entry') && text.includes('Already Left') && text.includes('Checked in') && text.includes('Checked out') && text.includes('IST') && !text.includes('Yesterday Visitor') && !text.includes('Unrecorded Visit') && !text.includes('Waiting Walk-in'); })()`));
  assert.equal(await evaluate(`document.querySelectorAll('#guard-queue-list .guard-action-grid').length`), 0, 'entry history is read-only');
  assert.equal(await evaluate(`document.querySelector('.guard-queue-counter strong').textContent`), '1', 'active queue count remains separate');
  console.log('PASS Today Entered displays only actual current-day entries including visitors who checked out');

  await navigate('scanner');
  await evaluate(`document.querySelector('.fastpass-quick-scan-strip').click()`);
  await wait(`Boolean([...document.querySelectorAll('button')].find(button => button.textContent.includes('Expiring Guest')))`, 'scanner pass listed');
  await wait(`document.body.innerText.includes('No Pre-Approved Passes Available')`, 'scanner pass automatically disappears');
  assert.equal(await evaluate(`Boolean([...document.querySelectorAll('button')].find(button => button.textContent.includes('Expiring Guest')))`), false);
  console.log('PASS scanner available-pass list removes expired pass without refresh');

  await navigate('selected');
  await evaluate(`document.querySelector('.fastpass-quick-scan-strip').click()`);
  await wait(`Boolean([...document.querySelectorAll('button')].find(button => button.textContent.includes('Expiring Guest')))`, 'pass ready for validation');
  await evaluate(`[...document.querySelectorAll('button')].find(button => button.textContent.includes('Expiring Guest')).click()`);
  await wait(`document.body.innerText.includes('Test Host')`, 'validated pass selected');
  await wait(`document.body.innerText.includes('Guest pass has expired') && !document.body.innerText.includes('Test Host')`, 'expired selected pass removed');
  assert.equal(await evaluate(`Boolean([...document.querySelectorAll('button')].find(button => button.textContent.trim() === 'Confirm entry'))`), false);
  assert.ok(await evaluate(`Boolean(document.querySelector('.guard-mobile-alert--error'))`));
  assert.equal(requests.filter(request => request.method === 'PATCH').length, 0);
  assert.deepEqual(errors, []);
  console.log('PASS selected pass closes on expiry with error alert; no entry request sent');

  await command('Page.navigate', { url: `${frontend}/guard?tab=vehicle-entry` });
  await wait(`Boolean(document.querySelector('#screen-vehicle-entry .tactile-bay-tile.free'))`, 'real common visitor bay displayed');
  assert.equal(await evaluate(`document.querySelectorAll('.guard-bay-zones .bay-zone-btn').length`), 2, 'B and Zone B are one zone');
  assert.equal(await evaluate(`document.querySelector('.guard-bay-zones .bay-zone-btn.active .guard-zone-name').textContent`), 'Zone A');
  await evaluate(`document.querySelector('.guard-bay-zones .bay-zone-btn[aria-label="Zone B, 1 of 2 bays available"]').click()`);
  await wait(`document.querySelectorAll('#screen-vehicle-entry .tactile-bay-tile').length === 2`, 'both Zone B bays shown');
  assert.equal(await evaluate(`document.querySelector('.guard-bay-zones .bay-zone-btn.active .guard-zone-name').textContent`), 'Zone B');
  for (const width of [320, 390]) {
    await command('Emulation.setDeviceMetricsOverride', { width, height: 844, deviceScaleFactor: 1, mobile: true });
    await delay(150);
    assert.ok(await evaluate(`(() => { const zones = document.querySelector('.guard-bay-zones'), body = document.querySelector('.guard-parking-body'); return zones.scrollWidth <= zones.clientWidth + 1 && getComputedStyle(zones).overflowX !== 'auto' && getComputedStyle(body).scrollbarWidth === 'none' && getComputedStyle(body).overflowY === 'auto'; })()`), 'zones fit without horizontal scroll and vertical scroll is hidden but accessible');
  }
  await evaluate(`document.querySelector('.guard-bay-zones .bay-zone-btn[aria-label="Zone A, 1 of 1 bays available"]').click()`);
  await wait(`document.querySelectorAll('#screen-vehicle-entry .tactile-bay-tile').length === 1`, 'Zone A selected again');
  console.log('PASS responsive zone cards and hidden scrollbars; duplicate zone labels combined');
  assert.equal(await evaluate(`document.querySelectorAll('#screen-vehicle-entry .tactile-bay-tile').length`), 1);
  await evaluate(`document.querySelector('#screen-vehicle-entry .tactile-bay-tile.free').click()`);
  await evaluate(`(() => { const input = document.querySelector('#screen-vehicle-entry input[placeholder*="MH02"]'); Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(input, 'OD02AB1234'); input.dispatchEvent(new Event('input', { bubbles: true })); })()`);
  await wait(`[...document.querySelectorAll('button')].some(button => button.textContent.includes('Assign visitor parking') && !button.disabled)`, 'parking assignment becomes enabled');
  await evaluate(`[...document.querySelectorAll('button')].find(button => button.textContent.includes('Assign visitor parking')).click()`);
  await wait(`document.querySelector('#screen-vehicle-entry .visitor-occupied')?.textContent.includes('OD02AB1234')`, 'server-confirmed occupancy appears');
  await evaluate(`document.querySelector('#screen-vehicle-entry .visitor-occupied').click()`);
  await evaluate(`[...document.querySelectorAll('button')].find(button => button.textContent.includes('Release visitor bay')).click()`);
  await wait(`Boolean(document.querySelector('#screen-vehicle-entry .tactile-bay-tile.free'))`, 'released bay becomes available');
  assert.deepEqual(errors, []);
  console.log('PASS visitor parking uses real common bays and persists assignment and release through API');
} finally { await command('Page.close').catch(() => {}); socket.close(); }
