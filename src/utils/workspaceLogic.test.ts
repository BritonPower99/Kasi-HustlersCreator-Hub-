import test from 'node:test';
import assert from 'node:assert/strict';
import {
  base64UrlEncodeUtf8,
  buildRfc2822EmailRaw,
  CHAT_CONSOLE_SETUP_URL,
  classifyWorkspaceHttpError,
  sanitizeExternalResourceUrl,
  sanitizeHeaderValue,
  WorkspaceApiError,
  WorkspaceAuthError,
} from './workspaceApi.ts';
import {
  buildReleaseFolderNames,
  buildReleaseRolloutSchedule,
  classifyIndustryContactRole,
  CONTACT_GROUP_KIT,
  DOC_INDUSTRY_TEMPLATES,
  findOpenStudioSlots,
  FORM_TEMPLATES,
  planGmailAutoTriage,
  SA_RELEASE_CHECKLIST,
  SHEET_TEMPLATES,
  SLIDES_DECK_TEMPLATES,
} from './workspaceAutomations.ts';

test('sanitizeHeaderValue strips CRLF injection sequences', () => {
  assert.equal(sanitizeHeaderValue('Hello\r\nBcc: attacker@evil.com'), 'Hello Bcc: attacker@evil.com');
  assert.equal(sanitizeHeaderValue('  Studio Split Sheet \n '), 'Studio Split Sheet');
});

test('base64UrlEncodeUtf8 produces URL-safe unpadded base64 for UTF-8 text', () => {
  const encoded = base64UrlEncodeUtf8('Sawubona — Amapiano Stems 112 BPM');
  assert.equal(encoded.includes('+'), false);
  assert.equal(encoded.includes('/'), false);
  assert.equal(encoded.endsWith('='), false);

  const padded = encoded.replace(/-/g, '+').replace(/_/g, '/');
  const decoded = Buffer.from(padded, 'base64').toString('utf8');
  assert.equal(decoded, 'Sawubona — Amapiano Stems 112 BPM');
});

test('buildRfc2822EmailRaw encodes valid mail and rejects invalid recipient addresses', () => {
  const raw = buildRfc2822EmailRaw({
    to: 'producer@powerdev.co.za',
    subject: 'Master Stems\r\nBcc: bad@example.com',
    body: 'Attached stems link inside Drive.',
  });
  const padded = raw.replace(/-/g, '+').replace(/_/g, '/');
  const decoded = Buffer.from(padded, 'base64').toString('utf8');
  assert.match(decoded, /^To: producer@powerdev\.co\.za\r\n/);
  assert.match(decoded, /Subject: Master Stems Bcc: bad@example\.com\r\n/);
  assert.match(decoded, /Attached stems link inside Drive\.$/);

  assert.throws(() =>
    buildRfc2822EmailRaw({ to: 'not-an-email', subject: 'Hi', body: 'Body' }),
  );
});

test('sanitizeExternalResourceUrl allows only http/https URLs', () => {
  assert.equal(
    sanitizeExternalResourceUrl('https://docs.google.com/document/d/abc/edit'),
    'https://docs.google.com/document/d/abc/edit',
  );
  assert.equal(sanitizeExternalResourceUrl('javascript:alert(1)'), null);
  assert.equal(sanitizeExternalResourceUrl('data:text/html,hi'), null);
  assert.equal(sanitizeExternalResourceUrl(''), null);
});

test('classifyWorkspaceHttpError maps 401 to WorkspaceAuthError and Chat 404 to setup URL', () => {
  const authErr = classifyWorkspaceHttpError(
    401,
    JSON.stringify({ error: { message: 'Invalid Credentials' } }),
    'gmail',
  );
  assert.ok(authErr instanceof WorkspaceAuthError);

  const chatErr = classifyWorkspaceHttpError(
    404,
    JSON.stringify({ error: { message: 'Google Chat app not found.' } }),
    'chat',
  );
  assert.ok(chatErr instanceof WorkspaceApiError);
  assert.equal(chatErr.reason, 'chat_app_missing');
  assert.equal(chatErr.setupUrl, CHAT_CONSOLE_SETUP_URL);
});

test('planGmailAutoTriage matches bookings, royalties, sync, and newsletter archive rules', () => {
  const suggestions = planGmailAutoTriage([
    { id: '1', subject: 'Festival booking offer', from: 'promoter@example.com', snippet: 'Soweto show lineup' },
    { id: '2', subject: 'SAMRO quarterly statement', from: 'noreply@samro.org.za', snippet: 'Royalty payout' },
    { id: '3', subject: 'Weekly digest', from: 'news@example.com', snippet: 'Click to unsubscribe' },
    { id: '4', subject: 'Coffee tomorrow?', from: 'friend@example.com', snippet: 'Let us catch up' },
  ]);
  assert.equal(suggestions.length, 3);
  assert.equal(suggestions[0].suggestedLabel, 'Bookings');
  assert.equal(suggestions[1].suggestedLabel, 'Royalties');
  assert.equal(suggestions[2].archive, true);
});

test('buildReleaseFolderNames returns root kit folder and 4 standard subfolders', () => {
  const kit = buildReleaseFolderNames('Orlando Towers');
  assert.equal(kit.rootName, 'Orlando Towers — Release Kit');
  assert.equal(kit.subfolders.length, 4);
  assert.ok(kit.subfolders.some((f) => f.includes('Split Sheets')));
});

test('buildReleaseRolloutSchedule builds 4 sequential milestones ending on release date', () => {
  const plan = buildReleaseRolloutSchedule('Midnight Log Drum', '2027-03-20');
  assert.equal(plan.length, 4);
  assert.equal(plan[0].startIso.slice(0, 10), '2027-03-06');
  assert.equal(plan[3].startIso.slice(0, 10), '2027-03-20');
  assert.throws(() => buildReleaseRolloutSchedule('Bad Date', '20/03/2027'));
});

test('findOpenStudioSlots merges overlapping busy blocks and finds gaps >= minSlotMinutes', () => {
  const slots = findOpenStudioSlots(
    [
      { start: '2027-03-20T09:00:00.000Z', end: '2027-03-20T11:00:00.000Z' },
      { start: '2027-03-20T10:30:00.000Z', end: '2027-03-20T12:00:00.000Z' },
      { start: '2027-03-20T14:00:00.000Z', end: '2027-03-20T15:00:00.000Z' },
    ],
    '2027-03-20T08:00:00.000Z',
    '2027-03-20T16:30:00.000Z',
    60,
  );
  assert.equal(slots.length, 3);
  assert.equal(slots[0].durationMinutes, 60);
  assert.equal(slots[1].durationMinutes, 120);
  assert.equal(slots[2].durationMinutes, 90);
});

test('industry templates contain valid populated metadata for Docs, Slides, Sheets, Forms, and Tasks', () => {
  assert.ok(DOC_INDUSTRY_TEMPLATES.length >= 4);
  assert.ok(SLIDES_DECK_TEMPLATES.length >= 2);
  assert.ok(SHEET_TEMPLATES.length >= 3);
  assert.ok(FORM_TEMPLATES.length >= 3);
  assert.ok(SA_RELEASE_CHECKLIST.length >= 7);
});

test('CONTACT_GROUP_KIT and classifyIndustryContactRole categorize industry contacts accurately', () => {
  assert.equal(CONTACT_GROUP_KIT.length, 4);
  assert.equal(
    classifyIndustryContactRole({ displayName: 'SAMRO Desk', email: 'help@samro.org.za' }),
    'Sync & Publishing',
  );
  assert.equal(
    classifyIndustryContactRole({ displayName: 'Soweto Theatre', organization: 'Live Venue Booking' }),
    'Promoters & Venues',
  );
  assert.equal(
    classifyIndustryContactRole({ displayName: 'YFM Producer', organization: 'Radio Show' }),
    'Media & Radio',
  );
  assert.equal(
    classifyIndustryContactRole({ displayName: 'Kabelo', note: 'Amapiano vocal producer' }),
    'Artists & Collabs',
  );
});

