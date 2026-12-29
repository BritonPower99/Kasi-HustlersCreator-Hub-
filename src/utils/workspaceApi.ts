/**
 * Client-side Google Workspace REST helpers (Bearer token only — no client secrets, no server OAuth redirects).
 * Never returns mocked/seeded Workspace items; errors and empty results propagate directly to the UI.
 */

export const WORKSPACE_PROJECT_ID = 'rational-pixel-wpnh2';
export const CHAT_CONSOLE_SETUP_URL =
  `https://console.cloud.google.com/apis/api/chat.googleapis.com/hangouts-chat?project=${WORKSPACE_PROJECT_ID}`;

export class WorkspaceAuthError extends Error {
  readonly status: number;
  constructor(message = 'Your Google Workspace session expired. Please reconnect to continue.', status = 401) {
    super(message);
    this.name = 'WorkspaceAuthError';
    this.status = status;
  }
}

export class WorkspaceApiError extends Error {
  readonly status: number;
  readonly reason: string;
  readonly setupUrl?: string;
  constructor(message: string, status: number, reason = 'api_error', setupUrl?: string) {
    super(message);
    this.name = 'WorkspaceApiError';
    this.status = status;
    this.reason = reason;
    this.setupUrl = setupUrl;
  }
}

export interface GmailHeaderSummary {
  id: string;
  threadId: string;
  from: string;
  subject: string;
  date: string;
  snippet: string;
  labelIds: string[];
  isUnread: boolean;
  isStarred: boolean;
}

export interface GmailLabelItem {
  id: string;
  name: string;
  type: string;
}

export interface DriveFileItem {
  id: string;
  name: string;
  mimeType: string;
  modifiedTime?: string;
  webViewLink?: string;
  size?: string;
}

export interface CalendarEventItem {
  id: string;
  summary: string;
  description?: string;
  location?: string;
  startLabel: string;
  endLabel: string;
  htmlLink?: string;
  hangoutLink?: string;
}

export interface SheetSummary {
  spreadsheetId: string;
  title: string;
  sheetNames: string[];
  values: string[][];
  editUrl: string;
}

export interface TaskListItem {
  id: string;
  title: string;
}

export interface TaskItem {
  id: string;
  title: string;
  notes?: string;
  due?: string;
  status: 'needsAction' | 'completed';
}

export type MeetAccessType = 'OPEN' | 'TRUSTED' | 'RESTRICTED';

export interface MeetSpaceItem {
  name: string;
  meetingUri: string;
  meetingCode: string;
  accessType?: MeetAccessType;
}

export interface FormSummary {
  formId: string;
  title: string;
  responderUri?: string;
  editUrl: string;
  responseCount?: number;
}

export interface FormResponsePreview {
  responseId: string;
  submittedAt: string;
  summary: string;
}

export interface ChatSpaceItem {
  name: string;
  displayName: string;
  spaceType?: string;
}

export interface ChatMessageItem {
  name: string;
  text: string;
  senderName: string;
  createTime?: string;
}

export interface GoogleContactItem {
  resourceName: string;
  displayName: string;
  email: string;
  phone: string;
  organization: string;
  note: string;
}

export interface ContactGroupItem {
  resourceName: string;
  name: string;
  memberCount: number;
}

export function sanitizeHeaderValue(value: string): string {
  return value.replace(/[\r\n]+/g, ' ').trim();
}

export function base64UrlEncodeUtf8(input: string): string {
  const bytes = new TextEncoder().encode(input);
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

export function buildRfc2822EmailRaw(params: {
  to: string;
  subject: string;
  body: string;
}): string {
  const to = sanitizeHeaderValue(params.to);
  const subject = sanitizeHeaderValue(params.subject);
  if (!to || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to)) {
    throw new Error('Please enter a valid recipient email address.');
  }
  const message = [
    `To: ${to}`,
    `Subject: ${subject || '(No subject)'}`,
    'MIME-Version: 1.0',
    'Content-Type: text/plain; charset="UTF-8"',
    '',
    params.body,
  ].join('\r\n');
  return base64UrlEncodeUtf8(message);
}

export function sanitizeExternalResourceUrl(raw?: string): string | null {
  if (!raw) return null;
  try {
    const parsed = new URL(raw);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

export function classifyWorkspaceHttpError(
  status: number,
  bodyText: string,
  service: string,
): WorkspaceAuthError | WorkspaceApiError {
  let detail = '';
  try {
    const parsed = JSON.parse(bodyText) as { error?: { message?: string; status?: string } };
    detail = parsed?.error?.message ?? '';
  } catch {
    detail = bodyText.slice(0, 220);
  }

  if (status === 401) {
    return new WorkspaceAuthError(
      'Your Google access token expired or is missing. Reconnect with Google to refresh access.',
      401,
    );
  }

  if (service === 'chat' && (status === 404 || /chat app not found|not found/i.test(detail))) {
    return new WorkspaceApiError(
      'Google Chat requires a Business or Enterprise Google Workspace account and a one-time Chat app setup in Google Cloud Console.',
      status,
      'chat_app_missing',
      CHAT_CONSOLE_SETUP_URL,
    );
  }

  if (status === 403 && /has not been used|disabled|accessnotconfigured/i.test(detail)) {
    return new WorkspaceApiError(
      `The ${service} API is not enabled on this Google Cloud project yet.`,
      status,
      'api_disabled',
    );
  }

  if (status === 403) {
    return new WorkspaceApiError(
      detail || `Permission denied for ${service}. Reconnect with Google and grant the updated permissions.`,
      status,
      'forbidden',
    );
  }

  return new WorkspaceApiError(
    detail || `Request to Google ${service} failed (HTTP ${status}).`,
    status,
    'api_error',
  );
}

async function workspaceFetch<T>(
  url: string,
  accessToken: string,
  service: string,
  init: RequestInit = {},
): Promise<T> {
  if (!accessToken) {
    throw new WorkspaceAuthError();
  }
  const headers = new Headers(init.headers);
  headers.set('Authorization', `Bearer ${accessToken}`);
  if (init.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  const res = await fetch(url, { ...init, headers });
  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw classifyWorkspaceHttpError(res.status, errText, service);
  }
  if (res.status === 204) {
    return undefined as T;
  }
  const text = await res.text();
  return (text ? JSON.parse(text) : undefined) as T;
}

// ---------- Gmail ----------
export async function listGmailMessages(
  accessToken: string,
  maxResults = 15,
  query = '',
): Promise<GmailHeaderSummary[]> {
  const qParam = query.trim() ? `&q=${encodeURIComponent(query.trim())}` : '';
  const listRes = await workspaceFetch<{ messages?: Array<{ id: string; threadId: string }> }>(
    `https://gmail.googleapis.com/gmail/v1/users/me/messages?maxResults=${maxResults}${qParam}`,
    accessToken,
    'gmail',
  );
  const refs = listRes.messages ?? [];
  if (refs.length === 0) return [];

  const details = await Promise.all(
    refs.map(async (ref) => {
      const msg = await workspaceFetch<{
        id: string;
        threadId: string;
        snippet?: string;
        labelIds?: string[];
        payload?: { headers?: Array<{ name: string; value: string }> };
      }>(
        `https://gmail.googleapis.com/gmail/v1/users/me/messages/${encodeURIComponent(ref.id)}?format=metadata&metadataHeaders=From&metadataHeaders=Subject&metadataHeaders=Date`,
        accessToken,
        'gmail',
      );
      const getHeader = (name: string) =>
        msg.payload?.headers?.find((h) => h.name.toLowerCase() === name.toLowerCase())?.value ?? '';
      const labelIds = msg.labelIds ?? [];
      return {
        id: msg.id,
        threadId: msg.threadId,
        from: getHeader('From') || 'Unknown sender',
        subject: getHeader('Subject') || '(No subject)',
        date: getHeader('Date') || '',
        snippet: msg.snippet || '',
        labelIds,
        isUnread: labelIds.includes('UNREAD'),
        isStarred: labelIds.includes('STARRED'),
      };
    }),
  );
  return details;
}

export async function listGmailLabels(accessToken: string): Promise<GmailLabelItem[]> {
  const res = await workspaceFetch<{ labels?: GmailLabelItem[] }>(
    'https://gmail.googleapis.com/gmail/v1/users/me/labels',
    accessToken,
    'gmail',
  );
  return res.labels ?? [];
}

export async function createGmailLabel(accessToken: string, name: string): Promise<GmailLabelItem> {
  return workspaceFetch<GmailLabelItem>(
    'https://gmail.googleapis.com/gmail/v1/users/me/labels',
    accessToken,
    'gmail',
    {
      method: 'POST',
      body: JSON.stringify({
        name: name.trim(),
        labelListVisibility: 'labelShow',
        messageListVisibility: 'show',
      }),
    },
  );
}

export async function ensureGmailLabel(accessToken: string, name: string): Promise<GmailLabelItem> {
  const existing = await listGmailLabels(accessToken);
  const found = existing.find((l) => l.name.toLowerCase() === name.trim().toLowerCase());
  if (found) return found;
  return createGmailLabel(accessToken, name);
}

export async function modifyGmailMessageLabels(
  accessToken: string,
  messageId: string,
  addLabelIds: string[] = [],
  removeLabelIds: string[] = [],
): Promise<void> {
  await workspaceFetch<unknown>(
    `https://gmail.googleapis.com/gmail/v1/users/me/messages/${encodeURIComponent(messageId)}/modify`,
    accessToken,
    'gmail',
    {
      method: 'POST',
      body: JSON.stringify({ addLabelIds, removeLabelIds }),
    },
  );
}

export async function sendGmailMessage(
  accessToken: string,
  params: { to: string; subject: string; body: string },
): Promise<{ id: string }> {
  const raw = buildRfc2822EmailRaw(params);
  return workspaceFetch<{ id: string }>(
    'https://gmail.googleapis.com/gmail/v1/users/me/messages/send',
    accessToken,
    'gmail',
    {
      method: 'POST',
      body: JSON.stringify({ raw }),
    },
  );
}

export async function createGmailDraft(
  accessToken: string,
  params: { to: string; subject: string; body: string },
): Promise<{ id: string }> {
  const raw = buildRfc2822EmailRaw(params);
  return workspaceFetch<{ id: string }>(
    'https://gmail.googleapis.com/gmail/v1/users/me/drafts',
    accessToken,
    'gmail',
    {
      method: 'POST',
      body: JSON.stringify({ message: { raw } }),
    },
  );
}

// ---------- Drive ----------
export async function listDriveFiles(
  accessToken: string,
  opts?: { mimeType?: string; searchQuery?: string; pageSize?: number },
): Promise<DriveFileItem[]> {
  const pageSize = opts?.pageSize ?? 25;
  const qParts = ['trashed = false'];
  if (opts?.mimeType) {
    qParts.push(`mimeType = '${opts.mimeType.replace(/'/g, '')}'`);
  }
  if (opts?.searchQuery && opts.searchQuery.trim()) {
    const safeTerm = opts.searchQuery.trim().replace(/['\\]/g, '');
    qParts.push(`name contains '${safeTerm}'`);
  }
  const q = encodeURIComponent(qParts.join(' and '));
  const res = await workspaceFetch<{ files?: DriveFileItem[] }>(
    `https://www.googleapis.com/drive/v3/files?pageSize=${pageSize}&orderBy=modifiedTime%20desc&q=${q}&fields=files(id,name,mimeType,modifiedTime,webViewLink,size)`,
    accessToken,
    'drive',
  );
  return res.files ?? [];
}

export async function createDriveFolder(
  accessToken: string,
  name: string,
  parentId?: string,
): Promise<DriveFileItem> {
  const metadata: Record<string, unknown> = {
    name: name.trim() || 'Studio Folder',
    mimeType: 'application/vnd.google-apps.folder',
  };
  if (parentId) metadata.parents = [parentId];
  return workspaceFetch<DriveFileItem>(
    'https://www.googleapis.com/drive/v3/files?fields=id,name,mimeType,modifiedTime,webViewLink',
    accessToken,
    'drive',
    {
      method: 'POST',
      body: JSON.stringify(metadata),
    },
  );
}

export async function renameDriveFile(
  accessToken: string,
  fileId: string,
  newName: string,
): Promise<DriveFileItem> {
  return workspaceFetch<DriveFileItem>(
    `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}?fields=id,name,mimeType,modifiedTime,webViewLink`,
    accessToken,
    'drive',
    {
      method: 'PATCH',
      body: JSON.stringify({ name: newName.trim() }),
    },
  );
}

export async function createDriveTextFile(
  accessToken: string,
  params: { name: string; content: string },
): Promise<DriveFileItem> {
  const boundary = 'powerdev_drive_boundary';
  const safeName = params.name.trim() || 'studio-notes.txt';
  const metadata = { name: safeName, mimeType: 'text/plain' };
  const multipartBody = [
    `--${boundary}`,
    'Content-Type: application/json; charset=UTF-8',
    '',
    JSON.stringify(metadata),
    `--${boundary}`,
    'Content-Type: text/plain; charset=UTF-8',
    '',
    params.content,
    `--${boundary}--`,
  ].join('\r\n');

  return workspaceFetch<DriveFileItem>(
    'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,mimeType,modifiedTime,webViewLink',
    accessToken,
    'drive',
    {
      method: 'POST',
      headers: {
        'Content-Type': `multipart/related; boundary=${boundary}`,
      },
      body: multipartBody,
    },
  );
}

export async function deleteDriveFile(accessToken: string, fileId: string): Promise<void> {
  await workspaceFetch<void>(
    `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}`,
    accessToken,
    'drive',
    { method: 'DELETE' },
  );
}

// ---------- Calendar ----------
export async function listCalendarEvents(accessToken: string): Promise<CalendarEventItem[]> {
  const timeMin = encodeURIComponent(new Date().toISOString());
  const res = await workspaceFetch<{
    items?: Array<{
      id: string;
      summary?: string;
      description?: string;
      location?: string;
      htmlLink?: string;
      hangoutLink?: string;
      start?: { dateTime?: string; date?: string };
      end?: { dateTime?: string; date?: string };
    }>;
  }>(
    `https://www.googleapis.com/calendar/v3/calendars/primary/events?singleEvents=true&orderBy=startTime&maxResults=20&timeMin=${timeMin}`,
    accessToken,
    'calendar',
  );
  return (res.items ?? []).map((ev) => ({
    id: ev.id,
    summary: ev.summary || '(Untitled event)',
    description: ev.description,
    location: ev.location,
    startLabel: ev.start?.dateTime || ev.start?.date || '',
    endLabel: ev.end?.dateTime || ev.end?.date || '',
    htmlLink: ev.htmlLink,
    hangoutLink: ev.hangoutLink,
  }));
}

export async function queryCalendarFreeBusy(
  accessToken: string,
  timeMinIso: string,
  timeMaxIso: string,
): Promise<Array<{ start: string; end: string }>> {
  const res = await workspaceFetch<{
    calendars?: Record<string, { busy?: Array<{ start: string; end: string }> }>;
  }>(
    'https://www.googleapis.com/calendar/v3/freeBusy',
    accessToken,
    'calendar',
    {
      method: 'POST',
      body: JSON.stringify({
        timeMin: timeMinIso,
        timeMax: timeMaxIso,
        items: [{ id: 'primary' }],
      }),
    },
  );
  return res.calendars?.primary?.busy ?? [];
}

export async function createCalendarEvent(
  accessToken: string,
  params: {
    summary: string;
    description?: string;
    location?: string;
    startIso: string;
    endIso: string;
  },
): Promise<{ id: string; htmlLink?: string }> {
  return workspaceFetch<{ id: string; htmlLink?: string }>(
    'https://www.googleapis.com/calendar/v3/calendars/primary/events',
    accessToken,
    'calendar',
    {
      method: 'POST',
      body: JSON.stringify({
        summary: params.summary.trim(),
        description: params.description?.trim() || undefined,
        location: params.location?.trim() || undefined,
        start: { dateTime: params.startIso },
        end: { dateTime: params.endIso },
      }),
    },
  );
}

export async function deleteCalendarEvent(accessToken: string, eventId: string): Promise<void> {
  await workspaceFetch<void>(
    `https://www.googleapis.com/calendar/v3/calendars/primary/events/${encodeURIComponent(eventId)}`,
    accessToken,
    'calendar',
    { method: 'DELETE' },
  );
}

// ---------- Docs ----------
export async function createGoogleDoc(
  accessToken: string,
  params: { title: string; initialText?: string },
): Promise<{ documentId: string; title: string; editUrl: string }> {
  const created = await workspaceFetch<{ documentId: string; title: string }>(
    'https://docs.googleapis.com/v1/documents',
    accessToken,
    'docs',
    {
      method: 'POST',
      body: JSON.stringify({ title: params.title.trim() || 'Untitled Studio Doc' }),
    },
  );

  if (params.initialText && params.initialText.trim()) {
    await workspaceFetch<unknown>(
      `https://docs.googleapis.com/v1/documents/${encodeURIComponent(created.documentId)}:batchUpdate`,
      accessToken,
      'docs',
      {
        method: 'POST',
        body: JSON.stringify({
          requests: [
            {
              insertText: {
                location: { index: 1 },
                text: params.initialText,
              },
            },
          ],
        }),
      },
    );
  }

  return {
    documentId: created.documentId,
    title: created.title,
    editUrl: `https://docs.google.com/document/d/${encodeURIComponent(created.documentId)}/edit`,
  };
}

export async function appendTextToGoogleDoc(
  accessToken: string,
  documentId: string,
  textToAppend: string,
): Promise<void> {
  await workspaceFetch<unknown>(
    `https://docs.googleapis.com/v1/documents/${encodeURIComponent(documentId)}:batchUpdate`,
    accessToken,
    'docs',
    {
      method: 'POST',
      body: JSON.stringify({
        requests: [
          {
            insertText: {
              endOfSegmentLocation: {},
              text: `\n${textToAppend.trim()}\n`,
            },
          },
        ],
      }),
    },
  );
}

export async function readGoogleDocPreview(
  accessToken: string,
  documentId: string,
): Promise<{ documentId: string; title: string; text: string }> {
  const doc = await workspaceFetch<{
    title?: string;
    body?: {
      content?: Array<{
        paragraph?: { elements?: Array<{ textRun?: { content?: string } }> };
      }>;
    };
  }>(
    `https://docs.googleapis.com/v1/documents/${encodeURIComponent(documentId)}`,
    accessToken,
    'docs',
  );
  const parts: string[] = [];
  for (const el of doc.body?.content ?? []) {
    for (const run of el.paragraph?.elements ?? []) {
      if (run.textRun?.content) parts.push(run.textRun.content);
    }
  }
  return {
    documentId,
    title: doc.title || 'Untitled Document',
    text: parts.join('').trim().slice(0, 2400),
  };
}

// ---------- Slides ----------
export async function createGooglePresentation(
  accessToken: string,
  title: string,
  slidesPlan?: Array<{ heading: string; body: string }>,
): Promise<{ presentationId: string; title: string; slideCount: number; editUrl: string }> {
  const created = await workspaceFetch<{
    presentationId: string;
    title: string;
    slides?: Array<{ objectId: string }>;
  }>(
    'https://slides.googleapis.com/v1/presentations',
    accessToken,
    'slides',
    {
      method: 'POST',
      body: JSON.stringify({ title: title.trim() || 'Untitled EPK Deck' }),
    },
  );

  if (slidesPlan && slidesPlan.length > 0) {
    const requests: Array<Record<string, unknown>> = [];
    slidesPlan.forEach((sl, idx) => {
      const slideId = `pd_slide_${idx}_${Date.now()}`;
      const titleBoxId = `pd_title_${idx}_${Date.now()}`;
      const bodyBoxId = `pd_body_${idx}_${Date.now()}`;
      requests.push({
        createSlide: {
          objectId: slideId,
          slideLayoutReference: { predefinedLayout: 'TITLE_AND_BODY' },
          placeholderIdMappings: [
            { layoutPlaceholder: { type: 'TITLE', index: 0 }, objectId: titleBoxId },
            { layoutPlaceholder: { type: 'BODY', index: 0 }, objectId: bodyBoxId },
          ],
        },
      });
      requests.push({
        insertText: { objectId: titleBoxId, text: sl.heading },
      });
      requests.push({
        insertText: { objectId: bodyBoxId, text: sl.body },
      });
    });

    await workspaceFetch<unknown>(
      `https://slides.googleapis.com/v1/presentations/${encodeURIComponent(created.presentationId)}:batchUpdate`,
      accessToken,
      'slides',
      {
        method: 'POST',
        body: JSON.stringify({ requests }),
      },
    );
  }

  return {
    presentationId: created.presentationId,
    title: created.title,
    slideCount: (created.slides?.length ?? 1) + (slidesPlan?.length ?? 0),
    editUrl: `https://docs.google.com/presentation/d/${encodeURIComponent(created.presentationId)}/edit`,
  };
}

export async function addSlideToPresentation(
  accessToken: string,
  presentationId: string,
  heading: string,
  body: string,
): Promise<void> {
  const stamp = Date.now();
  const slideId = `pd_extra_${stamp}`;
  const titleBoxId = `pd_extra_t_${stamp}`;
  const bodyBoxId = `pd_extra_b_${stamp}`;
  await workspaceFetch<unknown>(
    `https://slides.googleapis.com/v1/presentations/${encodeURIComponent(presentationId)}:batchUpdate`,
    accessToken,
    'slides',
    {
      method: 'POST',
      body: JSON.stringify({
        requests: [
          {
            createSlide: {
              objectId: slideId,
              slideLayoutReference: { predefinedLayout: 'TITLE_AND_BODY' },
              placeholderIdMappings: [
                { layoutPlaceholder: { type: 'TITLE', index: 0 }, objectId: titleBoxId },
                { layoutPlaceholder: { type: 'BODY', index: 0 }, objectId: bodyBoxId },
              ],
            },
          },
          { insertText: { objectId: titleBoxId, text: heading.trim() || 'New Slide' } },
          { insertText: { objectId: bodyBoxId, text: body.trim() || ' ' } },
        ],
      }),
    },
  );
}

export async function readPresentationSummary(
  accessToken: string,
  presentationId: string,
): Promise<{ title: string; slideCount: number }> {
  const pres = await workspaceFetch<{ title?: string; slides?: unknown[] }>(
    `https://slides.googleapis.com/v1/presentations/${encodeURIComponent(presentationId)}?fields=title,slides.objectId`,
    accessToken,
    'slides',
  );
  return {
    title: pres.title || 'Untitled Presentation',
    slideCount: pres.slides?.length ?? 0,
  };
}

// ---------- Sheets ----------
export async function createGoogleSpreadsheet(
  accessToken: string,
  title: string,
  headers?: string[],
): Promise<{ spreadsheetId: string; title: string; editUrl: string }> {
  const created = await workspaceFetch<{
    spreadsheetId: string;
    properties?: { title?: string };
    spreadsheetUrl?: string;
  }>(
    'https://sheets.googleapis.com/v4/spreadsheets',
    accessToken,
    'sheets',
    {
      method: 'POST',
      body: JSON.stringify({
        properties: { title: title.trim() || 'SA Creator Tracker' },
      }),
    },
  );

  if (headers && headers.length > 0) {
    await workspaceFetch<unknown>(
      `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(created.spreadsheetId)}/values/A1:append?valueInputOption=USER_ENTERED`,
      accessToken,
      'sheets',
      {
        method: 'POST',
        body: JSON.stringify({ values: [headers] }),
      },
    );
  }

  return {
    spreadsheetId: created.spreadsheetId,
    title: created.properties?.title || title,
    editUrl:
      created.spreadsheetUrl ||
      `https://docs.google.com/spreadsheets/d/${encodeURIComponent(created.spreadsheetId)}/edit`,
  };
}

export async function readGoogleSpreadsheetPreview(
  accessToken: string,
  spreadsheetId: string,
): Promise<SheetSummary> {
  const meta = await workspaceFetch<{
    spreadsheetId: string;
    properties?: { title?: string };
    sheets?: Array<{ properties?: { title?: string } }>;
    spreadsheetUrl?: string;
  }>(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}?fields=spreadsheetId,properties.title,spreadsheetUrl,sheets.properties.title`,
    accessToken,
    'sheets',
  );
  const sheetNames = (meta.sheets ?? [])
    .map((s) => s.properties?.title || '')
    .filter(Boolean);
  const firstSheet = sheetNames[0] || 'Sheet1';
  const range = encodeURIComponent(`'${firstSheet.replace(/'/g, "''")}'!A1:G20`);
  const valsRes = await workspaceFetch<{ values?: string[][] }>(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}/values/${range}`,
    accessToken,
    'sheets',
  );
  return {
    spreadsheetId: meta.spreadsheetId,
    title: meta.properties?.title || 'Spreadsheet',
    sheetNames,
    values: valsRes.values ?? [],
    editUrl:
      meta.spreadsheetUrl ||
      `https://docs.google.com/spreadsheets/d/${encodeURIComponent(spreadsheetId)}/edit`,
  };
}

export async function appendSpreadsheetRow(
  accessToken: string,
  spreadsheetId: string,
  rowValues: string[],
): Promise<void> {
  await workspaceFetch<unknown>(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}/values/A1:append?valueInputOption=USER_ENTERED`,
    accessToken,
    'sheets',
    {
      method: 'POST',
      body: JSON.stringify({ values: [rowValues] }),
    },
  );
}

// ---------- Tasks ----------
export async function listTaskLists(accessToken: string): Promise<TaskListItem[]> {
  const res = await workspaceFetch<{ items?: TaskListItem[] }>(
    'https://tasks.googleapis.com/tasks/v1/users/@me/lists?maxResults=20',
    accessToken,
    'tasks',
  );
  return res.items ?? [];
}

export async function createTaskList(accessToken: string, title: string): Promise<TaskListItem> {
  return workspaceFetch<TaskListItem>(
    'https://tasks.googleapis.com/tasks/v1/users/@me/lists',
    accessToken,
    'tasks',
    {
      method: 'POST',
      body: JSON.stringify({ title: title.trim() }),
    },
  );
}

export async function listTasks(accessToken: string, listId: string): Promise<TaskItem[]> {
  const res = await workspaceFetch<{ items?: TaskItem[] }>(
    `https://tasks.googleapis.com/tasks/v1/lists/${encodeURIComponent(listId)}/tasks?showCompleted=true&maxResults=40`,
    accessToken,
    'tasks',
  );
  return res.items ?? [];
}

export async function createTask(
  accessToken: string,
  listId: string,
  params: { title: string; notes?: string; dueYmd?: string },
): Promise<TaskItem> {
  const body: Record<string, unknown> = {
    title: params.title.trim(),
    notes: params.notes?.trim() || undefined,
  };
  if (params.dueYmd && /^\d{4}-\d{2}-\d{2}$/.test(params.dueYmd)) {
    body.due = `${params.dueYmd}T00:00:00.000Z`;
  }
  return workspaceFetch<TaskItem>(
    `https://tasks.googleapis.com/tasks/v1/lists/${encodeURIComponent(listId)}/tasks`,
    accessToken,
    'tasks',
    {
      method: 'POST',
      body: JSON.stringify(body),
    },
  );
}

export async function toggleTaskStatus(
  accessToken: string,
  listId: string,
  taskId: string,
  nextStatus: 'needsAction' | 'completed',
): Promise<TaskItem> {
  return workspaceFetch<TaskItem>(
    `https://tasks.googleapis.com/tasks/v1/lists/${encodeURIComponent(listId)}/tasks/${encodeURIComponent(taskId)}`,
    accessToken,
    'tasks',
    {
      method: 'PATCH',
      body: JSON.stringify({ status: nextStatus }),
    },
  );
}

export async function deleteTask(accessToken: string, listId: string, taskId: string): Promise<void> {
  await workspaceFetch<void>(
    `https://tasks.googleapis.com/tasks/v1/lists/${encodeURIComponent(listId)}/tasks/${encodeURIComponent(taskId)}`,
    accessToken,
    'tasks',
    { method: 'DELETE' },
  );
}

// ---------- Meet ----------
export async function createMeetSpace(
  accessToken: string,
  accessType?: MeetAccessType,
): Promise<MeetSpaceItem> {
  const body = accessType ? { config: { accessType } } : {};
  const created = await workspaceFetch<{
    name: string;
    meetingUri: string;
    meetingCode: string;
    config?: { accessType?: MeetAccessType };
  }>(
    'https://meet.googleapis.com/v2/spaces',
    accessToken,
    'meet',
    {
      method: 'POST',
      body: JSON.stringify(body),
    },
  );
  return {
    name: created.name,
    meetingUri: created.meetingUri,
    meetingCode: created.meetingCode,
    accessType: created.config?.accessType || accessType,
  };
}

export async function updateMeetSpaceAccessType(
  accessToken: string,
  spaceName: string,
  accessType: MeetAccessType,
): Promise<MeetSpaceItem> {
  const updated = await workspaceFetch<{
    name: string;
    meetingUri: string;
    meetingCode: string;
    config?: { accessType?: MeetAccessType };
  }>(
    `https://meet.googleapis.com/v2/${spaceName}?updateMask=config.accessType`,
    accessToken,
    'meet',
    {
      method: 'PATCH',
      body: JSON.stringify({ config: { accessType } }),
    },
  );
  return {
    name: updated.name,
    meetingUri: updated.meetingUri,
    meetingCode: updated.meetingCode,
    accessType: updated.config?.accessType || accessType,
  };
}

// ---------- Forms ----------
export async function createGoogleForm(
  accessToken: string,
  title: string,
  questions?: Array<{ title: string; type: 'text' | 'paragraph' | 'choice'; options?: string[] }>,
): Promise<FormSummary> {
  const safeTitle = title.trim() || 'Artist Feedback Form';
  const created = await workspaceFetch<{
    formId: string;
    info?: { title?: string };
    responderUri?: string;
  }>(
    'https://forms.googleapis.com/v1/forms',
    accessToken,
    'forms',
    {
      method: 'POST',
      body: JSON.stringify({
        info: { title: safeTitle, documentTitle: safeTitle },
      }),
    },
  );

  if (questions && questions.length > 0) {
    const requests = questions.map((q, idx) => {
      const questionPayload: Record<string, unknown> =
        q.type === 'choice'
          ? {
              choiceQuestion: {
                type: 'RADIO',
                options: (q.options ?? ['Yes', 'No']).map((val) => ({ value: val })),
              },
            }
          : {
              textQuestion: { paragraph: q.type === 'paragraph' },
            };
      return {
        createItem: {
          item: {
            title: q.title,
            questionItem: {
              question: {
                required: idx === 0,
                ...questionPayload,
              },
            },
          },
          location: { index: idx },
        },
      };
    });
    await workspaceFetch<unknown>(
      `https://forms.googleapis.com/v1/forms/${encodeURIComponent(created.formId)}:batchUpdate`,
      accessToken,
      'forms',
      {
        method: 'POST',
        body: JSON.stringify({ requests }),
      },
    );
  }

  return {
    formId: created.formId,
    title: created.info?.title || safeTitle,
    responderUri: created.responderUri,
    editUrl: `https://docs.google.com/forms/d/${encodeURIComponent(created.formId)}/edit`,
  };
}

export async function addQuestionToGoogleForm(
  accessToken: string,
  formId: string,
  questionTitle: string,
  paragraph = false,
): Promise<void> {
  await workspaceFetch<unknown>(
    `https://forms.googleapis.com/v1/forms/${encodeURIComponent(formId)}:batchUpdate`,
    accessToken,
    'forms',
    {
      method: 'POST',
      body: JSON.stringify({
        requests: [
          {
            createItem: {
              item: {
                title: questionTitle.trim(),
                questionItem: {
                  question: {
                    textQuestion: { paragraph },
                  },
                },
              },
              location: { index: 0 },
            },
          },
        ],
      }),
    },
  );
}

export async function getGoogleFormResponses(
  accessToken: string,
  formId: string,
): Promise<{ responseCount: number; previews: FormResponsePreview[] }> {
  const res = await workspaceFetch<{
    responses?: Array<{
      responseId: string;
      lastSubmittedTime?: string;
      answers?: Record<string, { textAnswers?: { answers?: Array<{ value?: string }> } }>;
    }>;
  }>(
    `https://forms.googleapis.com/v1/forms/${encodeURIComponent(formId)}/responses`,
    accessToken,
    'forms',
  );
  const raw = res.responses ?? [];
  const previews: FormResponsePreview[] = raw.slice(0, 8).map((r) => {
    const vals = Object.values(r.answers ?? {})
      .flatMap((a) => a.textAnswers?.answers?.map((x) => x.value || '') ?? [])
      .filter(Boolean)
      .slice(0, 3);
    return {
      responseId: r.responseId,
      submittedAt: r.lastSubmittedTime || '',
      summary: vals.join(' · ') || '(Submitted response)',
    };
  });
  return { responseCount: raw.length, previews };
}

// ---------- Chat ----------
export async function listChatSpaces(accessToken: string): Promise<ChatSpaceItem[]> {
  const res = await workspaceFetch<{ spaces?: ChatSpaceItem[] }>(
    'https://chat.googleapis.com/v1/spaces?pageSize=20',
    accessToken,
    'chat',
  );
  return (res.spaces ?? []).map((s) => ({
    name: s.name,
    displayName: s.displayName || s.name,
    spaceType: s.spaceType,
  }));
}

export async function createChatSpace(
  accessToken: string,
  displayName: string,
): Promise<ChatSpaceItem> {
  const created = await workspaceFetch<ChatSpaceItem>(
    'https://chat.googleapis.com/v1/spaces',
    accessToken,
    'chat',
    {
      method: 'POST',
      body: JSON.stringify({
        spaceType: 'SPACE',
        displayName: displayName.trim() || 'Studio Team',
      }),
    },
  );
  return {
    name: created.name,
    displayName: created.displayName || displayName.trim(),
    spaceType: created.spaceType,
  };
}

export async function listChatMessages(
  accessToken: string,
  spaceName: string,
): Promise<ChatMessageItem[]> {
  const safeSpace = spaceName.startsWith('spaces/')
    ? `spaces/${encodeURIComponent(spaceName.slice('spaces/'.length))}`
    : `spaces/${encodeURIComponent(spaceName)}`;
  const res = await workspaceFetch<{
    messages?: Array<{
      name: string;
      text?: string;
      createTime?: string;
      sender?: { displayName?: string; name?: string };
    }>;
  }>(
    `https://chat.googleapis.com/v1/${safeSpace}/messages?pageSize=20&orderBy=createTime%20desc`,
    accessToken,
    'chat',
  );
  return (res.messages ?? []).map((m) => ({
    name: m.name,
    text: m.text || '',
    senderName: m.sender?.displayName || m.sender?.name || 'Member',
    createTime: m.createTime,
  }));
}

export async function sendChatMessage(
  accessToken: string,
  spaceName: string,
  text: string,
): Promise<ChatMessageItem> {
  const safeSpace = spaceName.startsWith('spaces/')
    ? `spaces/${encodeURIComponent(spaceName.slice('spaces/'.length))}`
    : `spaces/${encodeURIComponent(spaceName)}`;
  const created = await workspaceFetch<{
    name: string;
    text?: string;
    createTime?: string;
    sender?: { displayName?: string };
  }>(
    `https://chat.googleapis.com/v1/${safeSpace}/messages`,
    accessToken,
    'chat',
    {
      method: 'POST',
      body: JSON.stringify({ text: text.trim() }),
    },
  );
  return {
    name: created.name,
    text: created.text || text.trim(),
    senderName: created.sender?.displayName || 'You',
    createTime: created.createTime,
  };
}

// ---------- Contacts (People API) ----------
interface RawPerson {
  resourceName?: string;
  names?: Array<{ displayName?: string }>;
  emailAddresses?: Array<{ value?: string }>;
  phoneNumbers?: Array<{ value?: string }>;
  organizations?: Array<{ name?: string; title?: string }>;
  biographies?: Array<{ value?: string }>;
}

function mapRawPerson(p: RawPerson): GoogleContactItem {
  const orgName = p.organizations?.[0]?.name || '';
  const orgTitle = p.organizations?.[0]?.title || '';
  const organization = [orgTitle, orgName].filter(Boolean).join(' @ ');
  return {
    resourceName: p.resourceName || '',
    displayName: p.names?.[0]?.displayName || p.emailAddresses?.[0]?.value || 'Unnamed Contact',
    email: p.emailAddresses?.[0]?.value || '',
    phone: p.phoneNumbers?.[0]?.value || '',
    organization,
    note: p.biographies?.[0]?.value || '',
  };
}

export async function listGoogleContacts(
  accessToken: string,
  pageSize = 50,
): Promise<GoogleContactItem[]> {
  const res = await workspaceFetch<{ connections?: RawPerson[] }>(
    `https://people.googleapis.com/v1/people/me/connections?personFields=names,emailAddresses,phoneNumbers,organizations,biographies&pageSize=${pageSize}&sortOrder=FIRST_NAME_ASCENDING`,
    accessToken,
    'contacts',
  );
  return (res.connections ?? []).map(mapRawPerson);
}

export async function searchGoogleContacts(
  accessToken: string,
  query: string,
): Promise<GoogleContactItem[]> {
  const res = await workspaceFetch<{ results?: Array<{ person?: RawPerson }> }>(
    `https://people.googleapis.com/v1/people:searchContacts?query=${encodeURIComponent(query.trim())}&readMask=names,emailAddresses,phoneNumbers,organizations,biographies&pageSize=25`,
    accessToken,
    'contacts',
  );
  return (res.results ?? [])
    .map((r) => (r.person ? mapRawPerson(r.person) : null))
    .filter((item): item is GoogleContactItem => Boolean(item));
}

export async function listOtherContacts(
  accessToken: string,
  pageSize = 30,
): Promise<GoogleContactItem[]> {
  const res = await workspaceFetch<{ otherContacts?: RawPerson[] }>(
    `https://people.googleapis.com/v1/otherContacts?readMask=names,emailAddresses,phoneNumbers&pageSize=${pageSize}`,
    accessToken,
    'contacts',
  );
  return (res.otherContacts ?? []).map(mapRawPerson);
}

export async function createGoogleContact(
  accessToken: string,
  params: { givenName: string; familyName?: string; email?: string; phone?: string; organization?: string; note?: string },
): Promise<GoogleContactItem> {
  const payload: Record<string, unknown> = {
    names: [{ givenName: params.givenName.trim(), familyName: params.familyName?.trim() || undefined }],
  };
  if (params.email?.trim()) payload.emailAddresses = [{ value: params.email.trim() }];
  if (params.phone?.trim()) payload.phoneNumbers = [{ value: params.phone.trim() }];
  if (params.organization?.trim()) payload.organizations = [{ name: params.organization.trim() }];
  if (params.note?.trim()) payload.biographies = [{ value: params.note.trim() }];

  const created = await workspaceFetch<RawPerson>(
    'https://people.googleapis.com/v1/people:createContact',
    accessToken,
    'contacts',
    {
      method: 'POST',
      body: JSON.stringify(payload),
    },
  );
  return mapRawPerson(created);
}

export async function deleteGoogleContact(
  accessToken: string,
  resourceName: string,
): Promise<void> {
  if (!resourceName.startsWith('people/')) {
    throw new Error('Invalid Google Contact resource identifier.');
  }
  const safeId = encodeURIComponent(resourceName.slice('people/'.length));
  await workspaceFetch<void>(
    `https://people.googleapis.com/v1/people/${safeId}:deleteContact`,
    accessToken,
    'contacts',
    { method: 'DELETE' },
  );
}

export async function listContactGroups(accessToken: string): Promise<ContactGroupItem[]> {
  const res = await workspaceFetch<{
    contactGroups?: Array<{
      resourceName?: string;
      name?: string;
      formattedName?: string;
      memberCount?: number;
    }>;
  }>(
    'https://people.googleapis.com/v1/contactGroups?pageSize=40',
    accessToken,
    'contacts',
  );
  return (res.contactGroups ?? []).map((g) => ({
    resourceName: g.resourceName || '',
    name: g.formattedName || g.name || 'Group',
    memberCount: Number(g.memberCount || 0),
  }));
}

export async function createContactGroup(
  accessToken: string,
  name: string,
): Promise<ContactGroupItem> {
  const created = await workspaceFetch<{
    resourceName?: string;
    name?: string;
    formattedName?: string;
    memberCount?: number;
  }>(
    'https://people.googleapis.com/v1/contactGroups',
    accessToken,
    'contacts',
    {
      method: 'POST',
      body: JSON.stringify({ contactGroup: { name: name.trim() } }),
    },
  );
  return {
    resourceName: created.resourceName || '',
    name: created.formattedName || created.name || name.trim(),
    memberCount: Number(created.memberCount || 0),
  };
}

