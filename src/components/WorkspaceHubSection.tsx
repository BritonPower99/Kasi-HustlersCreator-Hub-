import React, { useCallback, useEffect, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  AlertTriangle,
  Archive,
  Calendar,
  Check,
  CheckSquare,
  ClipboardList,
  Copy,
  ExternalLink,
  FileText,
  FolderOpen,
  FolderPlus,
  HardDrive,
  Mail,
  MessageSquare,
  Plus,
  Presentation,
  RefreshCw,
  Search,
  Send,
  Sparkles,
  Star,
  StickyNote,
  Table2,
  Trash2,
  Users,
  Video,
  X,
  Zap,
} from 'lucide-react';
import {
  addQuestionToGoogleForm,
  addSlideToPresentation,
  appendTextToGoogleDoc,
  CHAT_CONSOLE_SETUP_URL,
  createCalendarEvent,
  createChatSpace,
  createDriveFolder,
  createDriveTextFile,
  createGmailDraft,
  createGmailLabel,
  createGoogleDoc,
  createGoogleForm,
  createGooglePresentation,
  createMeetSpace,
  createTask,
  createTaskList,
  deleteCalendarEvent,
  deleteDriveFile,
  deleteTask,
  ensureGmailLabel,
  getGoogleFormResponses,
  listCalendarEvents,
  listChatMessages,
  listChatSpaces,
  listContactGroups,
  listDriveFiles,
  listGmailLabels,
  listGmailMessages,
  listGoogleContacts,
  listOtherContacts,
  listTaskLists,
  listTasks,
  modifyGmailMessageLabels,
  queryCalendarFreeBusy,
  readGoogleDocPreview,
  readPresentationSummary,
  renameDriveFile,
  sanitizeExternalResourceUrl,
  sendChatMessage,
  sendGmailMessage,
  toggleTaskStatus,
  updateMeetSpaceAccessType,
  WorkspaceApiError,
  WorkspaceAuthError,
  type CalendarEventItem,
  type ChatMessageItem,
  type ChatSpaceItem,
  type ContactGroupItem,
  type DriveFileItem,
  type FormResponsePreview,
  type GmailHeaderSummary,
  type GmailLabelItem,
  type GoogleContactItem,
  type MeetAccessType,
  type MeetSpaceItem,
  type TaskItem,
  type TaskListItem,
} from '../utils/workspaceApi';
import {
  buildReleaseFolderNames,
  buildReleaseRolloutSchedule,
  DOC_INDUSTRY_TEMPLATES,
  findOpenStudioSlots,
  FORM_TEMPLATES,
  GMAIL_OUTREACH_TEMPLATES,
  planGmailAutoTriage,
  SA_RELEASE_CHECKLIST,
  SLIDES_DECK_TEMPLATES,
  type FreeSlot,
  type GmailTriageSuggestion,
} from '../utils/workspaceAutomations';
import { WorkspaceSheetsPanel } from './WorkspaceSheetsPanel';
import { WorkspaceContactsPanel } from './WorkspaceContactsPanel';
import { WorkspaceKeepPanel } from './WorkspaceKeepPanel';
import {
  WorkspaceAutomationsPanel,
  type AutomationLogEntry,
} from './WorkspaceAutomationsPanel';

type WorkspaceTabId =
  | 'automations'
  | 'gmail'
  | 'drive'
  | 'calendar'
  | 'docs'
  | 'slides'
  | 'sheets'
  | 'tasks'
  | 'meet'
  | 'forms'
  | 'contacts'
  | 'chat'
  | 'keep';

interface PendingConfirmation {
  title: string;
  description: string;
  confirmLabel: string;
  destructive?: boolean;
  onConfirm: () => Promise<void>;
}

interface WorkspaceHubSectionProps {
  user: User | null;
  accessToken: string | null;
  isAuthBusy: boolean;
  authNotice: string;
  onConnectGoogle: (forceConsent?: boolean) => Promise<void>;
  onTokenExpired: () => void;
}

const SERVICE_TABS: Array<{
  id: WorkspaceTabId;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'automations', label: 'Automations', icon: Zap },
  { id: 'gmail', label: 'Gmail', icon: Mail },
  { id: 'drive', label: 'Drive', icon: HardDrive },
  { id: 'calendar', label: 'Calendar', icon: Calendar },
  { id: 'docs', label: 'Docs', icon: FileText },
  { id: 'slides', label: 'Slides', icon: Presentation },
  { id: 'sheets', label: 'Sheets', icon: Table2 },
  { id: 'tasks', label: 'Tasks', icon: CheckSquare },
  { id: 'meet', label: 'Meet', icon: Video },
  { id: 'forms', label: 'Forms', icon: ClipboardList },
  { id: 'contacts', label: 'Contacts', icon: Users },
  { id: 'chat', label: 'Chat', icon: MessageSquare },
  { id: 'keep', label: 'Keep', icon: StickyNote },
];

const CONNECT_CAPABILITIES: Array<{ name: string; detail: string; icon: React.ComponentType<{ className?: string }> }> = [
  { name: 'Gmail + Auto-Triage', detail: 'Search, star, archive, label rules, outreach templates, and email-to-task.', icon: Mail },
  { name: 'Drive + Release Kits', detail: 'Search, rename, create folders, and scaffold 4-folder release hierarchies.', icon: HardDrive },
  { name: 'Calendar + Free/Busy', detail: 'Find open studio windows, attach Meet links, and auto-build rollout plans.', icon: Calendar },
  { name: 'Docs, Slides & Sheets', detail: 'Split-sheet templates, multi-slide EPK decks, and SA royalty tracker sheets.', icon: Table2 },
  { name: 'Tasks, Meet & Forms', detail: '7-step release checklists, Meet room access controls, and auto-built forms.', icon: Video },
  { name: 'Contacts, Chat & Bundles', detail: 'Industry contacts, Sheets export, Chat spaces, and release bundles (Keep is enterprise-only).', icon: Users },
];

function GoogleSignInButton({
  onClick,
  disabled,
  label = 'Sign in with Google',
}: {
  onClick: () => void;
  disabled: boolean;
  label?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className="inline-flex items-center justify-center gap-3 h-11 px-5 rounded-md bg-white text-[#1F1F1F] border border-[#747775]/40 hover:bg-[#F8F9FA] active:bg-[#E8EAED] disabled:opacity-60 disabled:cursor-not-allowed transition-colors text-sm font-medium shadow-sm cursor-pointer"
    >
      <svg version="1.1" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" className="w-5 h-5 shrink-0" aria-hidden="true">
        <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
        <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
        <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
        <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
      </svg>
      <span>{disabled ? 'Connecting...' : label}</span>
    </button>
  );
}

function ListSkeleton({ rows = 4 }: { rows?: number }) {
  return (
    <div className="space-y-3" aria-label="Loading Google Workspace data">
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="h-16 rounded-lg bg-[#161922] border border-[#242834] animate-pulse" />
      ))}
    </div>
  );
}

function formatDateLabel(raw?: string): string {
  if (!raw) return '—';
  const parsed = new Date(raw);
  if (Number.isNaN(parsed.getTime())) return raw;
  return parsed.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function formatMimeShort(mimeType: string): string {
  if (mimeType.includes('document')) return 'Doc';
  if (mimeType.includes('presentation')) return 'Slides';
  if (mimeType.includes('spreadsheet')) return 'Sheet';
  if (mimeType.includes('form')) return 'Form';
  if (mimeType.includes('folder')) return 'Folder';
  if (mimeType.startsWith('audio/')) return 'Audio';
  if (mimeType.startsWith('video/')) return 'Video';
  if (mimeType.startsWith('image/')) return 'Image';
  if (mimeType === 'text/plain') return 'Text';
  return 'File';
}

export function WorkspaceHubSection({
  user,
  accessToken,
  isAuthBusy,
  authNotice,
  onConnectGoogle,
  onTokenExpired,
}: WorkspaceHubSectionProps) {
  const [activeTab, setActiveTab] = useState<WorkspaceTabId>('gmail');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [errorSetupUrl, setErrorSetupUrl] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState('');
  const [confirmState, setConfirmState] = useState<PendingConfirmation | null>(null);
  const [confirmBusy, setConfirmBusy] = useState(false);
  const [automationLogs, setAutomationLogs] = useState<AutomationLogEntry[]>([]);

  // Gmail
  const [gmailMessages, setGmailMessages] = useState<GmailHeaderSummary[]>([]);
  const [gmailLabels, setGmailLabels] = useState<GmailLabelItem[]>([]);
  const [gmailSearch, setGmailSearch] = useState('');
  const [newGmailLabel, setNewGmailLabel] = useState('');
  const [triageSuggestions, setTriageSuggestions] = useState<GmailTriageSuggestion[]>([]);
  const [emailTo, setEmailTo] = useState('');
  const [emailSubject, setEmailSubject] = useState('');
  const [emailBody, setEmailBody] = useState('');

  // Drive
  const [driveFiles, setDriveFiles] = useState<DriveFileItem[]>([]);
  const [driveSearch, setDriveSearch] = useState('');
  const [driveTypeFilter, setDriveTypeFilter] = useState('');
  const [newFileName, setNewFileName] = useState('');
  const [newFileContent, setNewFileContent] = useState('');
  const [newFolderName, setNewFolderName] = useState('');
  const [releaseKitName, setReleaseKitName] = useState('');
  const [renamingFileId, setRenamingFileId] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState('');

  // Calendar
  const [events, setEvents] = useState<CalendarEventItem[]>([]);
  const [evSummary, setEvSummary] = useState('');
  const [evLocation, setEvLocation] = useState('');
  const [evStart, setEvStart] = useState('');
  const [evEnd, setEvEnd] = useState('');
  const [evAttachMeet, setEvAttachMeet] = useState(true);
  const [freeSlots, setFreeSlots] = useState<FreeSlot[]>([]);
  const [rolloutTitle, setRolloutTitle] = useState('');
  const [rolloutDate, setRolloutDate] = useState('');

  // Docs
  const [docsFiles, setDocsFiles] = useState<DriveFileItem[]>([]);
  const [newDocTitle, setNewDocTitle] = useState('');
  const [newDocBody, setNewDocBody] = useState('');
  const [docPreview, setDocPreview] = useState<{ documentId: string; title: string; text: string } | null>(null);
  const [docAppendText, setDocAppendText] = useState('');

  // Slides
  const [slidesFiles, setSlidesFiles] = useState<DriveFileItem[]>([]);
  const [newDeckTitle, setNewDeckTitle] = useState('');
  const [selectedDeckTpl, setSelectedDeckTpl] = useState('epk-deck');
  const [deckSummary, setDeckSummary] = useState<{ id: string; title: string; slideCount: number } | null>(null);
  const [newSlideHeading, setNewSlideHeading] = useState('');
  const [newSlideBody, setNewSlideBody] = useState('');

  // Sheets
  const [sheetsFiles, setSheetsFiles] = useState<DriveFileItem[]>([]);

  // Tasks
  const [taskLists, setTaskLists] = useState<TaskListItem[]>([]);
  const [activeTaskListId, setActiveTaskListId] = useState('');
  const [newTaskListTitle, setNewTaskListTitle] = useState('');
  const [tasks, setTasks] = useState<TaskItem[]>([]);
  const [taskFilter, setTaskFilter] = useState<'all' | 'open' | 'done'>('all');
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [newTaskNotes, setNewTaskNotes] = useState('');
  const [newTaskDue, setNewTaskDue] = useState('');

  // Meet
  const [meetSpaces, setMeetSpaces] = useState<MeetSpaceItem[]>([]);
  const [meetAccessType, setMeetAccessType] = useState<MeetAccessType>('TRUSTED');
  const [copiedMeetCode, setCopiedMeetCode] = useState('');

  // Forms
  const [formsFiles, setFormsFiles] = useState<DriveFileItem[]>([]);
  const [newFormTitle, setNewFormTitle] = useState('');
  const [selectedFormTpl, setSelectedFormTpl] = useState('booking-inquiry');
  const [formResponsesMap, setFormResponsesMap] = useState<Record<string, { count: number; previews: FormResponsePreview[] }>>({});
  const [addQuestionFormId, setAddQuestionFormId] = useState('');
  const [addQuestionText, setAddQuestionText] = useState('');

  // Chat
  const [chatSpaces, setChatSpaces] = useState<ChatSpaceItem[]>([]);
  const [activeChatSpace, setActiveChatSpace] = useState('');
  const [chatMessages, setChatMessages] = useState<ChatMessageItem[]>([]);
  const [chatDraft, setChatDraft] = useState('');
  const [newSpaceName, setNewSpaceName] = useState('');
  const [alertTrackTitle, setAlertTrackTitle] = useState('');
  const [alertReleaseDate, setAlertReleaseDate] = useState('');

  // Contacts
  const [contacts, setContacts] = useState<GoogleContactItem[]>([]);
  const [otherContacts, setOtherContacts] = useState<GoogleContactItem[]>([]);
  const [contactGroups, setContactGroups] = useState<ContactGroupItem[]>([]);

  const logAutomation = useCallback((source: string, action: string) => {
    setAutomationLogs((prev) => [
      {
        id: `auto-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        source,
        action,
        timeLabel: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      },
      ...prev.slice(0, 29),
    ]);
  }, []);

  const handleApiError = useCallback(
    (err: unknown) => {
      if (err instanceof WorkspaceAuthError) {
        setErrorMsg(err.message);
        setErrorSetupUrl(null);
        onTokenExpired();
        return;
      }
      if (err instanceof WorkspaceApiError) {
        setErrorMsg(err.message);
        setErrorSetupUrl(err.setupUrl ?? null);
        return;
      }
      setErrorMsg(err instanceof Error ? err.message : 'Unable to reach Google Workspace.');
      setErrorSetupUrl(null);
    },
    [onTokenExpired],
  );

  const loadTabData = useCallback(
    async (
      tab: WorkspaceTabId,
      token: string,
      opts?: { listId?: string; space?: string; gmailQ?: string; driveQ?: string; driveMime?: string },
    ) => {
      if (tab === 'keep' || tab === 'meet' || tab === 'automations') {
        setErrorMsg('');
        setErrorSetupUrl(null);
        return;
      }

      setLoading(true);
      setErrorMsg('');
      setErrorSetupUrl(null);
      try {
        if (tab === 'gmail') {
          const [msgs, labels] = await Promise.all([
            listGmailMessages(token, 15, opts?.gmailQ ?? gmailSearch),
            listGmailLabels(token),
          ]);
          setGmailMessages(msgs);
          setGmailLabels(labels);
        } else if (tab === 'drive') {
          setDriveFiles(
            await listDriveFiles(token, {
              pageSize: 25,
              searchQuery: opts?.driveQ ?? driveSearch,
              mimeType: opts?.driveMime ?? (driveTypeFilter || undefined),
            }),
          );
        } else if (tab === 'calendar') {
          setEvents(await listCalendarEvents(token));
        } else if (tab === 'docs') {
          setDocsFiles(
            await listDriveFiles(token, {
              mimeType: 'application/vnd.google-apps.document',
              pageSize: 20,
            }),
          );
        } else if (tab === 'slides') {
          setSlidesFiles(
            await listDriveFiles(token, {
              mimeType: 'application/vnd.google-apps.presentation',
              pageSize: 20,
            }),
          );
        } else if (tab === 'sheets') {
          setSheetsFiles(
            await listDriveFiles(token, {
              mimeType: 'application/vnd.google-apps.spreadsheet',
              pageSize: 20,
            }),
          );
        } else if (tab === 'forms') {
          setFormsFiles(
            await listDriveFiles(token, {
              mimeType: 'application/vnd.google-apps.form',
              pageSize: 20,
            }),
          );
        } else if (tab === 'tasks') {
          const lists = await listTaskLists(token);
          setTaskLists(lists);
          const targetId = opts?.listId || activeTaskListId || lists[0]?.id || '';
          setActiveTaskListId(targetId);
          setTasks(targetId ? await listTasks(token, targetId) : []);
        } else if (tab === 'contacts') {
          const [savedList, otherList, groupList] = await Promise.all([
            listGoogleContacts(token, 50),
            listOtherContacts(token, 30).catch(() => []),
            listContactGroups(token).catch(() => []),
          ]);
          setContacts(savedList);
          setOtherContacts(otherList);
          setContactGroups(groupList);
        } else if (tab === 'chat') {
          const spaces = await listChatSpaces(token);
          setChatSpaces(spaces);
          const targetSpace = opts?.space || activeChatSpace || spaces[0]?.name || '';
          setActiveChatSpace(targetSpace);
          setChatMessages(targetSpace ? await listChatMessages(token, targetSpace) : []);
        }
      } catch (err) {
        handleApiError(err);
      } finally {
        setLoading(false);
      }
    },
    [activeChatSpace, activeTaskListId, driveSearch, driveTypeFilter, gmailSearch, handleApiError],
  );

  useEffect(() => {
    if (!accessToken) return;
    void loadTabData(activeTab, accessToken);
    // Intentionally fetch when changing tabs or reconnecting
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTab, accessToken]);

  const executeConfirmation = async () => {
    if (!confirmState) return;
    setConfirmBusy(true);
    setErrorMsg('');
    setStatusMsg('');
    try {
      await confirmState.onConfirm();
      setConfirmState(null);
    } catch (err) {
      setConfirmState(null);
      handleApiError(err);
    } finally {
      setConfirmBusy(false);
    }
  };

  useEffect(() => {
    if (!accessToken) {
      setGmailMessages([]);
      setGmailLabels([]);
      setTriageSuggestions([]);
      setDriveFiles([]);
      setEvents([]);
      setFreeSlots([]);
      setDocsFiles([]);
      setSlidesFiles([]);
      setSheetsFiles([]);
      setTasks([]);
      setTaskLists([]);
      setFormsFiles([]);
      setContacts([]);
      setOtherContacts([]);
      setContactGroups([]);
      setChatSpaces([]);
      setChatMessages([]);
      setDocPreview(null);
      setDeckSummary(null);
      setMeetSpaces([]);
    }
  }, [accessToken]);

  if (!user || !accessToken) {
    return (
      <section className="max-w-4xl mx-auto space-y-6">
        <div className="bg-[#12141A] border border-[#242834] rounded-xl p-6 sm:p-8 space-y-6">
          <div className="space-y-2">
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#F4F3EE] tracking-tight">
              Connect Google Workspace
            </h1>
            <p className="text-sm text-[#9CA3AF] max-w-2xl leading-relaxed">
              {user
                ? 'Your profile is signed in, but this browser tab needs a fresh Google permission check to unlock live Gmail, Drive, Calendar, Docs, Slides, Sheets, Tasks, Forms, Meet, and Chat automations. Tokens stay in memory only.'
                : 'Sign in with Google to run live studio workflows and automations across Gmail, Drive, Calendar, Docs, Slides, Sheets, Tasks, Forms, Meet, and Chat—with your explicit confirmation on every change.'}
            </p>
          </div>

          {authNotice && (
            <div role="alert" className="bg-[#E11D48]/10 border border-[#E11D48]/40 rounded-lg px-4 py-3 text-xs text-[#FDA4AF]">
              {authNotice}
            </div>
          )}

          <div className="flex flex-wrap items-center gap-4">
            <GoogleSignInButton
              onClick={() => void onConnectGoogle(Boolean(user))}
              disabled={isAuthBusy}
              label={user ? 'Reconnect Google Workspace' : 'Sign in with Google'}
            />
            <span className="text-xs text-[#6B7280]">
              Every email, file change, batch automation, or deletion asks for confirmation first.
            </span>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3 pt-1">
            {CONNECT_CAPABILITIES.map((cap) => {
              const Icon = cap.icon;
              return (
                <div key={cap.name} className="bg-[#0A0B0E] border border-[#1E222D] rounded-lg p-4 space-y-1.5">
                  <div className="flex items-center gap-2 text-[#F4F3EE] text-sm font-semibold">
                    <Icon className="w-4 h-4 text-[#F2B705] shrink-0" />
                    <span>{cap.name}</span>
                  </div>
                  <p className="text-xs text-[#9CA3AF] leading-relaxed">{cap.detail}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>
    );
  }

  const visibleTasks = tasks.filter((t) => {
    if (taskFilter === 'open') return t.status !== 'completed';
    if (taskFilter === 'done') return t.status === 'completed';
    return true;
  });

  return (
    <section className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1">
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#F4F3EE] tracking-tight">
            Google Workspace Hub
          </h1>
          <p className="text-xs sm:text-sm text-[#9CA3AF]">
            Connected as <span className="text-[#F4F3EE] font-medium">{user.email || user.displayName}</span> · Features &amp; automations active across all sources.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {activeTab !== 'keep' && activeTab !== 'meet' && activeTab !== 'automations' && (
            <button
              type="button"
              onClick={() => void loadTabData(activeTab, accessToken)}
              disabled={loading}
              className="px-3.5 py-2 text-xs font-medium bg-[#12141A] border border-[#242834] text-[#F4F3EE] hover:border-[#F2B705]/60 rounded-lg inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              Refresh
            </button>
          )}
          <button
            type="button"
            onClick={() => void onConnectGoogle(true)}
            disabled={isAuthBusy}
            className="px-3.5 py-2 text-xs font-medium bg-[#12141A] border border-[#242834] text-[#A5A9B6] hover:text-[#F4F3EE] hover:border-[#F2B705]/60 rounded-lg cursor-pointer"
          >
            Permissions
          </button>
        </div>
      </div>

      {/* Horizontal Service Tabs */}
      <div
        role="tablist"
        aria-label="Google Workspace services"
        className="flex items-center gap-1.5 overflow-x-auto pb-2 border-b border-[#1E222D]"
      >
        {SERVICE_TABS.map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => {
                setStatusMsg('');
                setErrorMsg('');
                setErrorSetupUrl(null);
                setActiveTab(tab.id);
              }}
              className={`px-3 py-2 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                active
                  ? 'bg-[#F2B705] text-[#0A0B0E] font-semibold'
                  : 'text-[#A5A9B6] hover:text-[#F4F3EE] hover:bg-[#161922]'
              }`}
            >
              <Icon className="w-3.5 h-3.5 shrink-0" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {statusMsg && (
        <div className="bg-[#10B981]/10 border border-[#10B981]/40 rounded-lg px-4 py-2.5 text-xs text-[#6EE7B7] flex items-center justify-between gap-3">
          <span>{statusMsg}</span>
          <button type="button" onClick={() => setStatusMsg('')} aria-label="Dismiss message" className="cursor-pointer">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {errorMsg && (
        <div role="alert" className="bg-[#E11D48]/10 border border-[#E11D48]/40 rounded-lg p-4 text-xs text-[#FDA4AF] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-[#FB7185]" />
            <div className="space-y-1">
              <p>{errorMsg}</p>
              {errorSetupUrl && (
                <a
                  href={errorSetupUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-[#F2B705] hover:underline font-medium"
                >
                  Open Google Cloud Chat Setup
                  <ExternalLink className="w-3 h-3" />
                </a>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={() => void loadTabData(activeTab, accessToken)}
            className="px-3 py-1.5 rounded bg-[#161922] border border-[#242834] text-[#F4F3EE] hover:border-[#F2B705]/60 cursor-pointer shrink-0"
          >
            Retry
          </button>
        </div>
      )}

      {/* ---------------- CROSS-SOURCE AUTOMATIONS ---------------- */}
      {activeTab === 'automations' && (
        <WorkspaceAutomationsPanel
          accessToken={accessToken}
          logs={automationLogs}
          onConfirm={setConfirmState}
          onStatus={setStatusMsg}
          onLogAutomation={logAutomation}
        />
      )}

      {/* ---------------- GMAIL ---------------- */}
      {activeTab === 'gmail' && (
        <div className="grid lg:grid-cols-5 gap-6">
          <div className="lg:col-span-3 space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <form
                className="flex-1 flex gap-2 min-w-[200px]"
                onSubmit={(e) => {
                  e.preventDefault();
                  void loadTabData('gmail', accessToken, { gmailQ: gmailSearch });
                }}
              >
                <div className="relative flex-1">
                  <Search className="w-3.5 h-3.5 text-[#6B7280] absolute left-3 top-2.5" />
                  <input
                    type="text"
                    value={gmailSearch}
                    onChange={(e) => setGmailSearch(e.target.value)}
                    placeholder="Search Gmail (e.g. is:unread, booking, SAMRO)"
                    className="w-full pl-8 pr-3 py-2 text-xs bg-[#12141A] border border-[#242834] rounded-lg text-[#F4F3EE] focus:outline-none focus:border-[#F2B705]"
                  />
                </div>
                <button type="submit" className="px-3 py-2 bg-[#161922] border border-[#242834] rounded-lg text-xs text-[#F4F3EE] hover:border-[#F2B705]/60 cursor-pointer">
                  Filter
                </button>
              </form>
              <button
                type="button"
                onClick={() => {
                  const plan = planGmailAutoTriage(gmailMessages);
                  setTriageSuggestions(plan);
                  if (plan.length === 0) setStatusMsg('No auto-triage rules matched the currently loaded emails.');
                }}
                className="px-3 py-2 bg-[#F2B705]/15 border border-[#F2B705]/50 text-[#F2B705] text-xs font-semibold rounded-lg inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5" /> Auto-Triage
              </button>
            </div>

            {triageSuggestions.length > 0 && (
              <div className="bg-[#0A0B0E] border border-[#F2B705]/40 rounded-xl p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-semibold text-[#F2B705]">
                    {triageSuggestions.length} triage suggestion(s) ready
                  </p>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        setConfirmState({
                          title: `Apply ${triageSuggestions.length} Gmail triage rule(s)?`,
                          description: `Creates any missing labels (${[...new Set(triageSuggestions.map((s) => s.suggestedLabel))].join(', ')}), applies them, and archives newsletter matches.`,
                          confirmLabel: 'Apply Triage',
                          onConfirm: async () => {
                            const labelCache = new Map<string, string>();
                            for (const item of triageSuggestions) {
                              let lid = labelCache.get(item.suggestedLabel);
                              if (!lid) {
                                const created = await ensureGmailLabel(accessToken, item.suggestedLabel);
                                lid = created.id;
                                labelCache.set(item.suggestedLabel, lid);
                              }
                              await modifyGmailMessageLabels(
                                accessToken,
                                item.messageId,
                                [lid],
                                item.archive ? ['INBOX'] : [],
                              );
                            }
                            logAutomation('Gmail', `Auto-triaged ${triageSuggestions.length} email(s)`);
                            setStatusMsg(`Applied labels/archiving to ${triageSuggestions.length} email(s).`);
                            setTriageSuggestions([]);
                            await loadTabData('gmail', accessToken);
                          },
                        })
                      }
                      className="px-3 py-1.5 bg-[#F2B705] text-[#0A0B0E] text-xs font-semibold rounded-lg cursor-pointer"
                    >
                      Apply All
                    </button>
                    <button type="button" onClick={() => setTriageSuggestions([])} className="text-xs text-[#9CA3AF] hover:text-[#F4F3EE] cursor-pointer">
                      Dismiss
                    </button>
                  </div>
                </div>
                <ul className="space-y-1.5 text-xs text-[#D1D5DB]">
                  {triageSuggestions.map((s) => (
                    <li key={s.messageId} className="flex items-center justify-between gap-2">
                      <span className="truncate">{s.subject}</span>
                      <span className="font-mono text-[11px] text-[#F2B705] shrink-0">
                        → {s.suggestedLabel}{s.archive ? ' + Archive' : ''}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <div className="flex items-baseline justify-between">
              <h2 className="text-sm font-semibold text-[#F4F3EE]">Inbox Threads</h2>
              <span className="text-xs font-mono text-[#6B7280] tabular-nums">
                {gmailMessages.length} shown · {gmailLabels.length} labels
              </span>
            </div>

            {loading ? (
              <ListSkeleton rows={4} />
            ) : gmailMessages.length === 0 ? (
              <div className="bg-[#12141A] border border-[#242834] rounded-lg p-6 text-center text-xs text-[#9CA3AF]">
                No messages matched this query.
              </div>
            ) : (
              <div className="divide-y divide-[#1E222D] bg-[#12141A] border border-[#242834] rounded-xl overflow-hidden">
                {gmailMessages.map((msg) => (
                  <div key={msg.id} className="p-4 space-y-2 hover:bg-[#161922]/60 transition-colors">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0 space-y-0.5">
                        <p className={`text-sm truncate ${msg.isUnread ? 'font-bold text-[#F4F3EE]' : 'font-medium text-[#D1D5DB]'}`}>
                          {msg.subject}
                        </p>
                        <p className="text-xs text-[#F2B705] truncate">{msg.from}</p>
                      </div>
                      <span className="text-[11px] font-mono text-[#6B7280] shrink-0 tabular-nums">
                        {formatDateLabel(msg.date)}
                      </span>
                    </div>
                    <p className="text-xs text-[#9CA3AF] line-clamp-2">{msg.snippet}</p>
                    <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                      <button
                        type="button"
                        onClick={() =>
                          setConfirmState({
                            title: msg.isStarred ? 'Remove star?' : 'Star email?',
                            description: `${msg.isStarred ? 'Unstar' : 'Star'} "${msg.subject}".`,
                            confirmLabel: msg.isStarred ? 'Unstar' : 'Star',
                            onConfirm: async () => {
                              await modifyGmailMessageLabels(
                                accessToken,
                                msg.id,
                                msg.isStarred ? [] : ['STARRED'],
                                msg.isStarred ? ['STARRED'] : [],
                              );
                              await loadTabData('gmail', accessToken);
                            },
                          })
                        }
                        className="px-2 py-1 rounded bg-[#0A0B0E] border border-[#242834] text-[11px] text-[#A5A9B6] hover:text-[#F2B705] inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Star className={`w-3 h-3 ${msg.isStarred ? 'fill-[#F2B705] text-[#F2B705]' : ''}`} />
                        {msg.isStarred ? 'Starred' : 'Star'}
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setConfirmState({
                            title: 'Archive email?',
                            description: `Remove "${msg.subject}" from your Inbox (remains in All Mail).`,
                            confirmLabel: 'Archive',
                            onConfirm: async () => {
                              await modifyGmailMessageLabels(accessToken, msg.id, [], ['INBOX']);
                              logAutomation('Gmail', `Archived "${msg.subject}"`);
                              setStatusMsg(`Archived "${msg.subject}".`);
                              await loadTabData('gmail', accessToken);
                            },
                          })
                        }
                        className="px-2 py-1 rounded bg-[#0A0B0E] border border-[#242834] text-[11px] text-[#A5A9B6] hover:text-[#F4F3EE] inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Archive className="w-3 h-3" /> Archive
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setConfirmState({
                            title: 'Turn email into Google Task?',
                            description: `Add follow-up task "Reply: ${msg.subject}" to your primary Google Tasks list.`,
                            confirmLabel: 'Create Task',
                            onConfirm: async () => {
                              const lists = await listTaskLists(accessToken);
                              if (!lists[0]) throw new Error('No Google Task list found.');
                              await createTask(accessToken, lists[0].id, {
                                title: `Reply: ${msg.subject}`,
                                notes: `From: ${msg.from}\n${msg.snippet}`,
                              });
                              logAutomation('Gmail → Tasks', `Converted "${msg.subject}" into follow-up task`);
                              setStatusMsg(`Created Google Task for "${msg.subject}".`);
                            },
                          })
                        }
                        className="px-2 py-1 rounded bg-[#0A0B0E] border border-[#242834] text-[11px] text-[#F2B705] hover:border-[#F2B705] inline-flex items-center gap-1 cursor-pointer"
                      >
                        <CheckSquare className="w-3 h-3" /> To Task
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="lg:col-span-2 space-y-4">
            <form
              className="bg-[#12141A] border border-[#242834] rounded-xl p-5 space-y-3"
              onSubmit={(e) => {
                e.preventDefault();
                if (!emailTo.trim() || !emailBody.trim()) return;
                setConfirmState({
                  title: 'Send email via Gmail?',
                  description: `Send "${emailSubject.trim() || '(No subject)'}" to ${emailTo.trim()} from your Google account.`,
                  confirmLabel: 'Send Email',
                  onConfirm: async () => {
                    await sendGmailMessage(accessToken, { to: emailTo, subject: emailSubject, body: emailBody });
                    logAutomation('Gmail', `Sent "${emailSubject.trim() || '(No subject)'}" to ${emailTo.trim()}`);
                    setStatusMsg(`Email sent to ${emailTo.trim()}.`);
                    setEmailTo('');
                    setEmailSubject('');
                    setEmailBody('');
                    await loadTabData('gmail', accessToken);
                  },
                });
              }}
            >
              <h2 className="text-sm font-semibold text-[#F4F3EE]">Compose with Templates</h2>
              <div className="flex flex-wrap gap-1.5">
                {GMAIL_OUTREACH_TEMPLATES.map((tpl) => (
                  <button
                    key={tpl.id}
                    type="button"
                    onClick={() => {
                      setEmailSubject(tpl.subject);
                      setEmailBody(tpl.body);
                    }}
                    className="px-2 py-1 rounded bg-[#0A0B0E] border border-[#242834] text-[11px] text-[#A5A9B6] hover:text-[#F2B705] hover:border-[#F2B705]/60 cursor-pointer"
                  >
                    {tpl.label}
                  </button>
                ))}
              </div>
              <input
                type="email"
                required
                value={emailTo}
                onChange={(e) => setEmailTo(e.target.value)}
                placeholder="booking@venue.co.za"
                className="w-full px-3 py-2 text-xs bg-[#0A0B0E] border border-[#242834] rounded-lg text-[#F4F3EE] focus:outline-none focus:border-[#F2B705]"
              />
              <input
                type="text"
                value={emailSubject}
                onChange={(e) => setEmailSubject(e.target.value)}
                placeholder="Subject"
                className="w-full px-3 py-2 text-xs bg-[#0A0B0E] border border-[#242834] rounded-lg text-[#F4F3EE] focus:outline-none focus:border-[#F2B705]"
              />
              <textarea
                rows={4}
                required
                value={emailBody}
                onChange={(e) => setEmailBody(e.target.value)}
                placeholder="Write your message..."
                className="w-full px-3 py-2 text-xs bg-[#0A0B0E] border border-[#242834] rounded-lg text-[#F4F3EE] focus:outline-none focus:border-[#F2B705] resize-none"
              />
              <div className="flex gap-2">
                <button type="submit" className="flex-1 py-2 px-3 bg-[#F2B705] text-[#0A0B0E] text-xs font-semibold rounded-lg hover:bg-[#e5ad04] inline-flex items-center justify-center gap-1.5 cursor-pointer">
                  <Send className="w-3.5 h-3.5" /> Send
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (!emailTo.trim() || !emailBody.trim()) {
                      setErrorMsg('Enter a recipient email and message body to save a draft.');
                      return;
                    }
                    setConfirmState({
                      title: 'Save Gmail draft?',
                      description: `Save a draft to ${emailTo.trim()}.`,
                      confirmLabel: 'Save Draft',
                      onConfirm: async () => {
                        await createGmailDraft(accessToken, { to: emailTo, subject: emailSubject, body: emailBody });
                        logAutomation('Gmail', `Saved draft to ${emailTo.trim()}`);
                        setStatusMsg('Draft saved to Gmail.');
                      },
                    });
                  }}
                  className="py-2 px-3 bg-[#161922] border border-[#242834] text-[#F4F3EE] text-xs font-medium rounded-lg hover:border-[#F2B705]/60 cursor-pointer"
                >
                  Draft
                </button>
              </div>
            </form>

            <form
              className="bg-[#12141A] border border-[#242834] rounded-xl p-4 flex gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                if (!newGmailLabel.trim()) return;
                setConfirmState({
                  title: 'Create Gmail label?',
                  description: `Create custom label "${newGmailLabel.trim()}" in Gmail.`,
                  confirmLabel: 'Create Label',
                  onConfirm: async () => {
                    const created = await createGmailLabel(accessToken, newGmailLabel);
                    setNewGmailLabel('');
                    logAutomation('Gmail', `Created label "${created.name}"`);
                    setStatusMsg(`Label "${created.name}" created.`);
                    await loadTabData('gmail', accessToken);
                  },
                });
              }}
            >
              <input
                type="text"
                value={newGmailLabel}
                onChange={(e) => setNewGmailLabel(e.target.value)}
                placeholder="New label (e.g. Sync Briefs)"
                className="flex-1 px-3 py-2 text-xs bg-[#0A0B0E] border border-[#242834] rounded-lg text-[#F4F3EE]"
              />
              <button type="submit" className="px-3 py-2 bg-[#161922] border border-[#242834] text-xs text-[#F4F3EE] rounded-lg cursor-pointer">
                Add
              </button>
            </form>
          </div>
        </div>
      )}

      {/* ---------------- DRIVE ---------------- */}
      {activeTab === 'drive' && (
        <div className="grid lg:grid-cols-5 gap-6">
          <div className="lg:col-span-3 space-y-3">
            <form
              className="flex flex-wrap gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                void loadTabData('drive', accessToken, { driveQ: driveSearch, driveMime: driveTypeFilter || undefined });
              }}
            >
              <input
                type="text"
                value={driveSearch}
                onChange={(e) => setDriveSearch(e.target.value)}
                placeholder="Search Drive by file name..."
                className="flex-1 min-w-[180px] px-3 py-2 text-xs bg-[#12141A] border border-[#242834] rounded-lg text-[#F4F3EE]"
              />
              <select
                aria-label="Filter Drive file type"
                value={driveTypeFilter}
                onChange={(e) => {
                  const next = e.target.value;
                  setDriveTypeFilter(next);
                  void loadTabData('drive', accessToken, { driveMime: next || undefined });
                }}
                className="px-2.5 py-2 text-xs bg-[#12141A] border border-[#242834] rounded-lg text-[#F4F3EE]"
              >
                <option value="">All types</option>
                <option value="application/vnd.google-apps.folder">Folders</option>
                <option value="application/vnd.google-apps.document">Docs</option>
                <option value="application/vnd.google-apps.spreadsheet">Sheets</option>
                <option value="application/vnd.google-apps.presentation">Slides</option>
                <option value="application/vnd.google-apps.form">Forms</option>
              </select>
              <button type="submit" className="px-3 py-2 bg-[#161922] border border-[#242834] text-xs text-[#F4F3EE] rounded-lg cursor-pointer">
                Search
              </button>
            </form>

            {loading ? (
              <ListSkeleton rows={4} />
            ) : driveFiles.length === 0 ? (
              <div className="bg-[#12141A] border border-[#242834] rounded-lg p-6 text-center text-xs text-[#9CA3AF]">
                No files matched your Drive filter.
              </div>
            ) : (
              <div className="divide-y divide-[#1E222D] bg-[#12141A] border border-[#242834] rounded-xl overflow-hidden">
                {driveFiles.map((file) => {
                  const safeLink = sanitizeExternalResourceUrl(file.webViewLink);
                  const isRenaming = renamingFileId === file.id;
                  return (
                    <div key={file.id} className="p-4 flex flex-wrap items-center justify-between gap-3">
                      <div className="min-w-0 flex-1 space-y-1">
                        {isRenaming ? (
                          <div className="flex gap-1.5">
                            <input
                              type="text"
                              value={renameDraft}
                              onChange={(e) => setRenameDraft(e.target.value)}
                              className="flex-1 px-2 py-1 text-xs bg-[#0A0B0E] border border-[#F2B705] rounded text-[#F4F3EE]"
                            />
                            <button
                              type="button"
                              onClick={() =>
                                setConfirmState({
                                  title: 'Rename Drive item?',
                                  description: `Rename "${file.name}" to "${renameDraft.trim()}".`,
                                  confirmLabel: 'Rename',
                                  onConfirm: async () => {
                                    await renameDriveFile(accessToken, file.id, renameDraft);
                                    setRenamingFileId(null);
                                    logAutomation('Drive', `Renamed "${file.name}" → "${renameDraft.trim()}"`);
                                    setStatusMsg(`Renamed to "${renameDraft.trim()}".`);
                                    await loadTabData('drive', accessToken);
                                  },
                                })
                              }
                              className="px-2 py-1 bg-[#F2B705] text-[#0A0B0E] text-[11px] font-semibold rounded cursor-pointer"
                            >
                              Save
                            </button>
                            <button type="button" onClick={() => setRenamingFileId(null)} className="text-[11px] text-[#9CA3AF] cursor-pointer">
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <>
                            <p className="text-sm font-medium text-[#F4F3EE] truncate">{file.name}</p>
                            <p className="text-xs text-[#9CA3AF] font-mono tabular-nums">
                              {formatMimeShort(file.mimeType)} · {formatDateLabel(file.modifiedTime)}
                            </p>
                          </>
                        )}
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            setRenamingFileId(file.id);
                            setRenameDraft(file.name);
                          }}
                          className="px-2 py-1.5 rounded-lg bg-[#161922] border border-[#242834] text-[11px] text-[#A5A9B6] hover:text-[#F4F3EE] cursor-pointer"
                        >
                          Rename
                        </button>
                        {safeLink && (
                          <a
                            href={safeLink}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="p-2 rounded-lg bg-[#161922] border border-[#242834] text-[#A5A9B6] hover:text-[#F2B705]"
                            aria-label={`Open ${file.name} in Google Drive`}
                          >
                            <ExternalLink className="w-3.5 h-3.5" />
                          </a>
                        )}
                        <button
                          type="button"
                          onClick={() =>
                            setConfirmState({
                              title: 'Delete file from Google Drive?',
                              description: `Permanently delete "${file.name}". This cannot be undone.`,
                              confirmLabel: 'Delete File',
                              destructive: true,
                              onConfirm: async () => {
                                await deleteDriveFile(accessToken, file.id);
                                logAutomation('Drive', `Deleted "${file.name}"`);
                                setStatusMsg(`Deleted "${file.name}".`);
                                await loadTabData('drive', accessToken);
                              },
                            })
                          }
                          className="p-2 rounded-lg bg-[#161922] border border-[#242834] text-[#9CA3AF] hover:text-[#FB7185] cursor-pointer"
                          aria-label={`Delete ${file.name}`}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="lg:col-span-2 space-y-4">
            <form
              className="bg-[#12141A] border border-[#242834] rounded-xl p-5 space-y-3"
              onSubmit={(e) => {
                e.preventDefault();
                if (!releaseKitName.trim()) return;
                const kit = buildReleaseFolderNames(releaseKitName);
                setConfirmState({
                  title: 'Scaffold Release Folder Kit?',
                  description: `Create "${kit.rootName}" plus 4 subfolders (${kit.subfolders.join(', ')}) in Google Drive.`,
                  confirmLabel: 'Create Kit',
                  onConfirm: async () => {
                    const root = await createDriveFolder(accessToken, kit.rootName);
                    for (const sub of kit.subfolders) {
                      await createDriveFolder(accessToken, sub, root.id);
                    }
                    logAutomation('Drive', `Scaffolded Release Kit "${kit.rootName}"`);
                    setStatusMsg(`Created "${kit.rootName}" with 4 subfolders.`);
                    setReleaseKitName('');
                    await loadTabData('drive', accessToken);
                  },
                });
              }}
            >
              <div className="flex items-center gap-2 text-[#F2B705]">
                <FolderPlus className="w-4 h-4" />
                <h2 className="text-sm font-semibold text-[#F4F3EE]">Release Folder Kit Automation</h2>
              </div>
              <input
                type="text"
                required
                value={releaseKitName}
                onChange={(e) => setReleaseKitName(e.target.value)}
                placeholder="Single / EP title (e.g. Jacaranda Tape 04)"
                className="w-full px-3 py-2 text-xs bg-[#0A0B0E] border border-[#242834] rounded-lg text-[#F4F3EE]"
              />
              <button type="submit" className="w-full py-2 px-3 bg-[#F2B705] text-[#0A0B0E] text-xs font-semibold rounded-lg hover:bg-[#e5ad04] cursor-pointer">
                Create 4-Folder Release Kit
              </button>
            </form>

            <form
              className="bg-[#12141A] border border-[#242834] rounded-xl p-4 flex gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                if (!newFolderName.trim()) return;
                setConfirmState({
                  title: 'Create Google Drive folder?',
                  description: `Create folder "${newFolderName.trim()}".`,
                  confirmLabel: 'Create Folder',
                  onConfirm: async () => {
                    const f = await createDriveFolder(accessToken, newFolderName);
                    setNewFolderName('');
                    logAutomation('Drive', `Created folder "${f.name}"`);
                    setStatusMsg(`Folder "${f.name}" created.`);
                    await loadTabData('drive', accessToken);
                  },
                });
              }}
            >
              <input
                type="text"
                value={newFolderName}
                onChange={(e) => setNewFolderName(e.target.value)}
                placeholder="Quick new folder name..."
                className="flex-1 px-3 py-2 text-xs bg-[#0A0B0E] border border-[#242834] rounded-lg text-[#F4F3EE]"
              />
              <button type="submit" className="px-3 py-2 bg-[#161922] border border-[#242834] text-xs text-[#F4F3EE] rounded-lg cursor-pointer">
                Folder
              </button>
            </form>

            <form
              className="bg-[#12141A] border border-[#242834] rounded-xl p-5 space-y-3"
              onSubmit={(e) => {
                e.preventDefault();
                if (!newFileName.trim()) return;
                setConfirmState({
                  title: 'Create text file in Drive?',
                  description: `Upload "${newFileName.trim()}" as a plain text file.`,
                  confirmLabel: 'Create File',
                  onConfirm: async () => {
                    const created = await createDriveTextFile(accessToken, { name: newFileName, content: newFileContent });
                    setStatusMsg(`Created "${created.name}".`);
                    logAutomation('Drive', `Created text file "${created.name}"`);
                    setNewFileName('');
                    setNewFileContent('');
                    await loadTabData('drive', accessToken);
                  },
                });
              }}
            >
              <h2 className="text-sm font-semibold text-[#F4F3EE]">Save Studio Note (.txt)</h2>
              <input
                type="text"
                required
                value={newFileName}
                onChange={(e) => setNewFileName(e.target.value)}
                placeholder="session-notes.txt"
                className="w-full px-3 py-2 text-xs bg-[#0A0B0E] border border-[#242834] rounded-lg text-[#F4F3EE]"
              />
              <textarea
                rows={3}
                value={newFileContent}
                onChange={(e) => setNewFileContent(e.target.value)}
                placeholder="BPM, key, signal chain..."
                className="w-full px-3 py-2 text-xs bg-[#0A0B0E] border border-[#242834] rounded-lg text-[#F4F3EE] resize-none"
              />
              <button type="submit" className="w-full py-2 px-3 bg-[#161922] border border-[#242834] text-xs text-[#F4F3EE] hover:border-[#F2B705]/60 rounded-lg cursor-pointer">
                Upload Text File
              </button>
            </form>
          </div>
        </div>
      )}

      {/* ---------------- CALENDAR ---------------- */}
      {activeTab === 'calendar' && (
        <div className="grid lg:grid-cols-5 gap-6">
          <div className="lg:col-span-3 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-[#F4F3EE]">Upcoming Events ({events.length})</h2>
              <button
                type="button"
                onClick={async () => {
                  try {
                    const start = new Date();
                    const end = new Date(start.getTime() + 48 * 60 * 60 * 1000);
                    const busy = await queryCalendarFreeBusy(accessToken, start.toISOString(), end.toISOString());
                    const open = findOpenStudioSlots(busy, start.toISOString(), end.toISOString(), 60);
                    setFreeSlots(open.slice(0, 6));
                    logAutomation('Calendar', `Scanned 48h Free/Busy (${open.length} open windows)`);
                  } catch (err) {
                    handleApiError(err);
                  }
                }}
                className="px-3 py-1.5 rounded-lg bg-[#F2B705]/15 border border-[#F2B705]/50 text-[#F2B705] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5" /> Find Open Studio Slots (48h)
              </button>
            </div>

            {freeSlots.length > 0 && (
              <div className="bg-[#0A0B0E] border border-[#242834] rounded-xl p-4 space-y-2">
                <p className="text-xs font-semibold text-[#F2B705]">Available Windows (Next 48 Hours)</p>
                <div className="grid sm:grid-cols-2 gap-2">
                  {freeSlots.map((slot) => (
                    <button
                      key={slot.startIso}
                      type="button"
                      onClick={() => {
                        const s = new Date(slot.startIso);
                        const e = new Date(Math.min(new Date(slot.endIso).getTime(), s.getTime() + 60 * 60 * 1000));
                        const toLocal = (d: Date) => new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
                        setEvStart(toLocal(s));
                        setEvEnd(toLocal(e));
                        setEvSummary((prev) => prev || 'Open Studio Session');
                      }}
                      className="text-left p-2.5 rounded-lg bg-[#12141A] border border-[#242834] hover:border-[#F2B705]/60 text-xs cursor-pointer"
                    >
                      <p className="font-mono text-[#F4F3EE] tabular-nums">{formatDateLabel(slot.startIso)}</p>
                      <p className="text-[11px] text-[#9CA3AF]">{slot.durationMinutes} min open · Click to fill</p>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {loading ? (
              <ListSkeleton rows={4} />
            ) : events.length === 0 ? (
              <div className="bg-[#12141A] border border-[#242834] rounded-lg p-6 text-center text-xs text-[#9CA3AF]">
                No upcoming events on your primary Google Calendar.
              </div>
            ) : (
              <div className="divide-y divide-[#1E222D] bg-[#12141A] border border-[#242834] rounded-xl overflow-hidden">
                {events.map((ev) => {
                  const safeLink = sanitizeExternalResourceUrl(ev.htmlLink);
                  return (
                    <div key={ev.id} className="p-4 flex items-center justify-between gap-3">
                      <div className="min-w-0 space-y-0.5">
                        <p className="text-sm font-medium text-[#F4F3EE] truncate">{ev.summary}</p>
                        <p className="text-xs font-mono text-[#F2B705] tabular-nums">
                          {formatDateLabel(ev.startLabel)}
                          {ev.location ? ` · ${ev.location}` : ''}
                        </p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        {safeLink && (
                          <a href={safeLink} target="_blank" rel="noopener noreferrer" className="p-2 rounded-lg bg-[#161922] border border-[#242834] text-[#A5A9B6] hover:text-[#F2B705]" aria-label={`Open ${ev.summary}`}>
                            <ExternalLink className="w-3.5 h-3.5" />
                          </a>
                        )}
                        <button
                          type="button"
                          onClick={() =>
                            setConfirmState({
                              title: 'Delete calendar event?',
                              description: `Remove "${ev.summary}".`,
                              confirmLabel: 'Delete Event',
                              destructive: true,
                              onConfirm: async () => {
                                await deleteCalendarEvent(accessToken, ev.id);
                                logAutomation('Calendar', `Deleted event "${ev.summary}"`);
                                setStatusMsg(`Deleted "${ev.summary}".`);
                                await loadTabData('calendar', accessToken);
                              },
                            })
                          }
                          className="p-2 rounded-lg bg-[#161922] border border-[#242834] text-[#9CA3AF] hover:text-[#FB7185] cursor-pointer"
                          aria-label={`Delete ${ev.summary}`}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="lg:col-span-2 space-y-4">
            <form
              className="bg-[#12141A] border border-[#242834] rounded-xl p-5 space-y-3"
              onSubmit={(e) => {
                e.preventDefault();
                if (!evSummary.trim() || !evStart || !evEnd) return;
                const startDate = new Date(evStart);
                const endDate = new Date(evEnd);
                if (Number.isNaN(startDate.getTime()) || Number.isNaN(endDate.getTime()) || endDate <= startDate) {
                  setErrorMsg('Choose an end time after the start time.');
                  return;
                }
                setConfirmState({
                  title: evAttachMeet ? 'Create Calendar Event + Meet Link?' : 'Add event to Calendar?',
                  description: `Schedule "${evSummary.trim()}"${evAttachMeet ? ' and attach a live Google Meet room' : ''}.`,
                  confirmLabel: 'Create Event',
                  onConfirm: async () => {
                    let meetUrl = '';
                    if (evAttachMeet) {
                      const room = await createMeetSpace(accessToken);
                      meetUrl = room.meetingUri;
                      setMeetSpaces((prev) => [room, ...prev]);
                    }
                    await createCalendarEvent(accessToken, {
                      summary: evSummary,
                      location: evLocation || meetUrl || undefined,
                      description: meetUrl ? `Google Meet Room: ${meetUrl}` : undefined,
                      startIso: startDate.toISOString(),
                      endIso: endDate.toISOString(),
                    });
                    logAutomation('Calendar', `Scheduled "${evSummary.trim()}"${meetUrl ? ' + Meet link' : ''}`);
                    setStatusMsg(`Scheduled "${evSummary.trim()}"${meetUrl ? ' with Meet link' : ''}.`);
                    setEvSummary('');
                    setEvLocation('');
                    setEvStart('');
                    setEvEnd('');
                    await loadTabData('calendar', accessToken);
                  },
                });
              }}
            >
              <h2 className="text-sm font-semibold text-[#F4F3EE]">Schedule Session</h2>
              <input type="text" required value={evSummary} onChange={(e) => setEvSummary(e.target.value)} placeholder="Vocal Tracking Session" className="w-full px-3 py-2 text-xs bg-[#0A0B0E] border border-[#242834] rounded-lg text-[#F4F3EE]" />
              <input type="text" value={evLocation} onChange={(e) => setEvLocation(e.target.value)} placeholder="Location (optional)" className="w-full px-3 py-2 text-xs bg-[#0A0B0E] border border-[#242834] rounded-lg text-[#F4F3EE]" />
              <input type="datetime-local" required value={evStart} onChange={(e) => setEvStart(e.target.value)} className="w-full px-3 py-2 text-xs bg-[#0A0B0E] border border-[#242834] rounded-lg text-[#F4F3EE]" />
              <input type="datetime-local" required value={evEnd} onChange={(e) => setEvEnd(e.target.value)} className="w-full px-3 py-2 text-xs bg-[#0A0B0E] border border-[#242834] rounded-lg text-[#F4F3EE]" />
              <label className="flex items-center gap-2 text-xs text-[#D1D5DB] cursor-pointer">
                <input type="checkbox" checked={evAttachMeet} onChange={(e) => setEvAttachMeet(e.target.checked)} className="accent-[#F2B705]" />
                Auto-attach live Google Meet room
              </label>
              <button type="submit" className="w-full py-2 px-3 bg-[#F2B705] text-[#0A0B0E] text-xs font-semibold rounded-lg hover:bg-[#e5ad04] cursor-pointer">
                Create Event
              </button>
            </form>

            <form
              className="bg-[#12141A] border border-[#242834] rounded-xl p-5 space-y-3"
              onSubmit={(e) => {
                e.preventDefault();
                if (!rolloutTitle.trim() || !rolloutDate) return;
                const plan = buildReleaseRolloutSchedule(rolloutTitle, rolloutDate);
                setConfirmState({
                  title: 'Generate 4-event release rollout?',
                  description: `Create T-14d, T-7d, T-1d, and Release Day events for "${rolloutTitle.trim()}" ending ${rolloutDate}.`,
                  confirmLabel: 'Schedule 4 Events',
                  onConfirm: async () => {
                    for (const item of plan) {
                      await createCalendarEvent(accessToken, item);
                    }
                    logAutomation('Calendar', `Generated 4-event rollout for "${rolloutTitle.trim()}"`);
                    setStatusMsg(`Added 4 rollout events for "${rolloutTitle.trim()}".`);
                    setRolloutTitle('');
                    setRolloutDate('');
                    await loadTabData('calendar', accessToken);
                  },
                });
              }}
            >
              <h2 className="text-sm font-semibold text-[#F4F3EE]">Auto-Build Release Rollout</h2>
              <input type="text" required value={rolloutTitle} onChange={(e) => setRolloutTitle(e.target.value)} placeholder="Single title" className="w-full px-3 py-2 text-xs bg-[#0A0B0E] border border-[#242834] rounded-lg text-[#F4F3EE]" />
              <input type="date" required value={rolloutDate} onChange={(e) => setRolloutDate(e.target.value)} className="w-full px-3 py-2 text-xs bg-[#0A0B0E] border border-[#242834] rounded-lg text-[#F4F3EE]" />
              <button type="submit" className="w-full py-2 px-3 bg-[#161922] border border-[#F2B705]/50 text-[#F2B705] text-xs font-semibold rounded-lg cursor-pointer">
                Schedule 4 Milestones
              </button>
            </form>
          </div>
        </div>
      )}

      {/* ---------------- DOCS ---------------- */}
      {activeTab === 'docs' && (
        <div className="grid lg:grid-cols-5 gap-6">
          <div className="lg:col-span-3 space-y-4">
            <h2 className="text-sm font-semibold text-[#F4F3EE]">Your Google Docs</h2>
            {loading ? (
              <ListSkeleton rows={3} />
            ) : docsFiles.length === 0 ? (
              <div className="bg-[#12141A] border border-[#242834] rounded-lg p-6 text-center text-xs text-[#9CA3AF]">
                No Google Docs yet. Use a music-industry template on the right.
              </div>
            ) : (
              <div className="divide-y divide-[#1E222D] bg-[#12141A] border border-[#242834] rounded-xl overflow-hidden">
                {docsFiles.map((docItem) => {
                  const safeLink = sanitizeExternalResourceUrl(docItem.webViewLink);
                  return (
                    <div key={docItem.id} className="p-4 flex flex-wrap items-center justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-[#F4F3EE] truncate">{docItem.name}</p>
                        <p className="text-xs font-mono text-[#6B7280] tabular-nums">{formatDateLabel(docItem.modifiedTime)}</p>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={async () => {
                            try {
                              setDocPreview(await readGoogleDocPreview(accessToken, docItem.id));
                            } catch (err) {
                              handleApiError(err);
                            }
                          }}
                          className="px-2.5 py-1.5 rounded-lg bg-[#161922] border border-[#242834] text-xs text-[#F4F3EE] cursor-pointer"
                        >
                          Preview
                        </button>
                        {safeLink && (
                          <button
                            type="button"
                            onClick={() => {
                              setEmailSubject(`Document for Review: ${docItem.name}`);
                              setEmailBody(`Please review this Google Doc:\n${safeLink}`);
                              setActiveTab('gmail');
                            }}
                            className="px-2.5 py-1.5 rounded-lg bg-[#161922] border border-[#242834] text-xs text-[#F2B705] cursor-pointer"
                          >
                            Email Link
                          </button>
                        )}
                        {safeLink && (
                          <a href={safeLink} target="_blank" rel="noopener noreferrer" className="p-2 rounded-lg bg-[#161922] border border-[#242834] text-[#A5A9B6] hover:text-[#F2B705]" aria-label={`Open ${docItem.name}`}>
                            <ExternalLink className="w-3.5 h-3.5" />
                          </a>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {docPreview && (
              <div className="bg-[#0A0B0E] border border-[#242834] rounded-xl p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-semibold text-[#F2B705]">{docPreview.title}</h3>
                  <button type="button" onClick={() => setDocPreview(null)} className="text-[#9CA3AF] hover:text-[#F4F3EE] cursor-pointer" aria-label="Close preview">
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
                <pre className="text-xs text-[#D1D5DB] whitespace-pre-wrap font-sans leading-relaxed max-h-52 overflow-y-auto">
                  {docPreview.text || '(Empty document)'}
                </pre>
                <form
                  className="flex gap-2"
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (!docAppendText.trim()) return;
                    setConfirmState({
                      title: 'Append text to Google Doc?',
                      description: `Append a new paragraph to the end of "${docPreview.title}".`,
                      confirmLabel: 'Append Text',
                      onConfirm: async () => {
                        await appendTextToGoogleDoc(accessToken, docPreview.documentId, docAppendText);
                        setDocAppendText('');
                        logAutomation('Docs', `Appended section to "${docPreview.title}"`);
                        setStatusMsg(`Updated "${docPreview.title}".`);
                        setDocPreview(await readGoogleDocPreview(accessToken, docPreview.documentId));
                      },
                    });
                  }}
                >
                  <input type="text" value={docAppendText} onChange={(e) => setDocAppendText(e.target.value)} placeholder="Append verse, note, or amendment..." className="flex-1 px-3 py-2 text-xs bg-[#12141A] border border-[#242834] rounded-lg text-[#F4F3EE]" />
                  <button type="submit" className="px-3 py-2 bg-[#F2B705] text-[#0A0B0E] text-xs font-semibold rounded-lg cursor-pointer">
                    Append
                  </button>
                </form>
              </div>
            )}
          </div>

          <form
            className="lg:col-span-2 bg-[#12141A] border border-[#242834] rounded-xl p-5 space-y-3 h-fit"
            onSubmit={(e) => {
              e.preventDefault();
              if (!newDocTitle.trim()) return;
              setConfirmState({
                title: 'Create Google Doc?',
                description: `Create "${newDocTitle.trim()}" in Google Docs.`,
                confirmLabel: 'Create Doc',
                onConfirm: async () => {
                  const created = await createGoogleDoc(accessToken, { title: newDocTitle, initialText: newDocBody });
                  logAutomation('Docs', `Created "${created.title}"`);
                  setStatusMsg(`Created Doc "${created.title}".`);
                  setNewDocTitle('');
                  setNewDocBody('');
                  await loadTabData('docs', accessToken);
                },
              });
            }}
          >
            <h2 className="text-sm font-semibold text-[#F4F3EE]">Template Generator</h2>
            <div className="flex flex-wrap gap-1.5">
              {DOC_INDUSTRY_TEMPLATES.map((tpl) => (
                <button
                  key={tpl.id}
                  type="button"
                  onClick={() => {
                    setNewDocTitle(tpl.defaultTitle);
                    setNewDocBody(tpl.body);
                  }}
                  className="px-2 py-1 rounded bg-[#0A0B0E] border border-[#242834] text-[11px] text-[#A5A9B6] hover:text-[#F2B705] cursor-pointer"
                >
                  {tpl.label}
                </button>
              ))}
            </div>
            <input type="text" required value={newDocTitle} onChange={(e) => setNewDocTitle(e.target.value)} placeholder="Document title" className="w-full px-3 py-2 text-xs bg-[#0A0B0E] border border-[#242834] rounded-lg text-[#F4F3EE]" />
            <textarea rows={6} value={newDocBody} onChange={(e) => setNewDocBody(e.target.value)} placeholder="Pick a template above or type content..." className="w-full px-3 py-2 text-xs bg-[#0A0B0E] border border-[#242834] rounded-lg text-[#F4F3EE] resize-none" />
            <button type="submit" className="w-full py-2 px-3 bg-[#F2B705] text-[#0A0B0E] text-xs font-semibold rounded-lg hover:bg-[#e5ad04] cursor-pointer">
              Create Google Doc
            </button>
          </form>
        </div>
      )}

      {/* ---------------- SLIDES ---------------- */}
      {activeTab === 'slides' && (
        <div className="grid lg:grid-cols-5 gap-6">
          <div className="lg:col-span-3 space-y-4">
            <h2 className="text-sm font-semibold text-[#F4F3EE]">Your Google Slides Decks</h2>
            {loading ? (
              <ListSkeleton rows={3} />
            ) : slidesFiles.length === 0 ? (
              <div className="bg-[#12141A] border border-[#242834] rounded-lg p-6 text-center text-xs text-[#9CA3AF]">
                No decks yet. Generate a multi-slide EPK or Sponsor Deck on the right.
              </div>
            ) : (
              <div className="divide-y divide-[#1E222D] bg-[#12141A] border border-[#242834] rounded-xl overflow-hidden">
                {slidesFiles.map((deck) => {
                  const safeLink = sanitizeExternalResourceUrl(deck.webViewLink);
                  return (
                    <div key={deck.id} className="p-4 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-[#F4F3EE] truncate">{deck.name}</p>
                        <p className="text-xs font-mono text-[#6B7280] tabular-nums">{formatDateLabel(deck.modifiedTime)}</p>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={async () => {
                            try {
                              const info = await readPresentationSummary(accessToken, deck.id);
                              setDeckSummary({ id: deck.id, ...info });
                            } catch (err) {
                              handleApiError(err);
                            }
                          }}
                          className="px-2.5 py-1.5 rounded-lg bg-[#161922] border border-[#242834] text-xs text-[#F4F3EE] cursor-pointer"
                        >
                          Manage
                        </button>
                        {safeLink && (
                          <a href={safeLink} target="_blank" rel="noopener noreferrer" className="p-2 rounded-lg bg-[#161922] border border-[#242834] text-[#A5A9B6] hover:text-[#F2B705]" aria-label={`Open ${deck.name}`}>
                            <ExternalLink className="w-3.5 h-3.5" />
                          </a>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {deckSummary && (
              <form
                className="bg-[#0A0B0E] border border-[#242834] rounded-xl p-4 space-y-3"
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!newSlideHeading.trim()) return;
                  setConfirmState({
                    title: 'Add slide to presentation?',
                    description: `Insert a new slide "${newSlideHeading.trim()}" into "${deckSummary.title}".`,
                    confirmLabel: 'Add Slide',
                    onConfirm: async () => {
                      await addSlideToPresentation(accessToken, deckSummary.id, newSlideHeading, newSlideBody);
                      setNewSlideHeading('');
                      setNewSlideBody('');
                      logAutomation('Slides', `Added slide to "${deckSummary.title}"`);
                      setStatusMsg(`Added slide to "${deckSummary.title}".`);
                      const updated = await readPresentationSummary(accessToken, deckSummary.id);
                      setDeckSummary({ id: deckSummary.id, ...updated });
                    },
                  });
                }}
              >
                <div className="flex items-baseline justify-between">
                  <h3 className="text-xs font-semibold text-[#F2B705]">{deckSummary.title}</h3>
                  <span className="text-[11px] font-mono text-[#6B7280] tabular-nums">{deckSummary.slideCount} slides</span>
                </div>
                <input type="text" required value={newSlideHeading} onChange={(e) => setNewSlideHeading(e.target.value)} placeholder="New slide heading" className="w-full px-3 py-2 text-xs bg-[#12141A] border border-[#242834] rounded-lg text-[#F4F3EE]" />
                <textarea rows={2} value={newSlideBody} onChange={(e) => setNewSlideBody(e.target.value)} placeholder="Bullet notes or stats..." className="w-full px-3 py-2 text-xs bg-[#12141A] border border-[#242834] rounded-lg text-[#F4F3EE] resize-none" />
                <button type="submit" className="px-3 py-2 bg-[#F2B705] text-[#0A0B0E] text-xs font-semibold rounded-lg cursor-pointer">
                  Append New Slide
                </button>
              </form>
            )}
          </div>

          <form
            className="lg:col-span-2 bg-[#12141A] border border-[#242834] rounded-xl p-5 space-y-3.5 h-fit"
            onSubmit={(e) => {
              e.preventDefault();
              const tpl = SLIDES_DECK_TEMPLATES.find((t) => t.id === selectedDeckTpl);
              const title = newDeckTitle.trim() || tpl?.defaultTitle || 'EPK Pitch Deck';
              setConfirmState({
                title: 'Generate multi-slide deck?',
                description: `Create "${title}" populated with ${tpl?.slides.length ?? 0} structured slides.`,
                confirmLabel: 'Create Deck',
                onConfirm: async () => {
                  const created = await createGooglePresentation(accessToken, title, tpl?.slides);
                  logAutomation('Slides', `Generated ${tpl?.label || 'deck'}: "${created.title}" (${created.slideCount} slides)`);
                  setStatusMsg(`Created "${created.title}" with ${created.slideCount} slides.`);
                  setNewDeckTitle('');
                  await loadTabData('slides', accessToken);
                },
              });
            }}
          >
            <h2 className="text-sm font-semibold text-[#F4F3EE]">Multi-Slide Deck Automation</h2>
            <div className="flex flex-wrap gap-1.5">
              {SLIDES_DECK_TEMPLATES.map((tpl) => (
                <button
                  key={tpl.id}
                  type="button"
                  onClick={() => {
                    setSelectedDeckTpl(tpl.id);
                    setNewDeckTitle(tpl.defaultTitle);
                  }}
                  className={`px-2.5 py-1.5 rounded-lg text-[11px] font-medium border cursor-pointer ${
                    selectedDeckTpl === tpl.id
                      ? 'bg-[#F2B705]/15 border-[#F2B705] text-[#F2B705]'
                      : 'bg-[#0A0B0E] border-[#242834] text-[#9CA3AF]'
                  }`}
                >
                  {tpl.label}
                </button>
              ))}
            </div>
            <input type="text" value={newDeckTitle} onChange={(e) => setNewDeckTitle(e.target.value)} placeholder="EPK Pitch Deck — 2026" className="w-full px-3 py-2 text-xs bg-[#0A0B0E] border border-[#242834] rounded-lg text-[#F4F3EE]" />
            <ul className="space-y-1 text-[11px] text-[#9CA3AF]">
              {SLIDES_DECK_TEMPLATES.find((t) => t.id === selectedDeckTpl)?.slides.map((s) => (
                <li key={s.heading}>· {s.heading}</li>
              ))}
            </ul>
            <button type="submit" className="w-full py-2 px-3 bg-[#F2B705] text-[#0A0B0E] text-xs font-semibold rounded-lg cursor-pointer">
              Generate Deck
            </button>
          </form>
        </div>
      )}

      {/* ---------------- SHEETS ---------------- */}
      {activeTab === 'sheets' && (
        <WorkspaceSheetsPanel
          accessToken={accessToken}
          sheetsFiles={sheetsFiles}
          loading={loading}
          onRefresh={() => loadTabData('sheets', accessToken)}
          onConfirm={setConfirmState}
          onStatus={setStatusMsg}
          onLogAutomation={logAutomation}
          onError={handleApiError}
        />
      )}

      {/* ---------------- TASKS ---------------- */}
      {activeTab === 'tasks' && (
        <div className="grid lg:grid-cols-5 gap-6">
          <div className="lg:col-span-3 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                {taskLists.length > 0 && (
                  <select
                    aria-label="Select Google Task list"
                    value={activeTaskListId}
                    onChange={(e) => {
                      const nextId = e.target.value;
                      setActiveTaskListId(nextId);
                      void loadTabData('tasks', accessToken, { listId: nextId });
                    }}
                    className="px-2.5 py-1.5 rounded-lg bg-[#12141A] border border-[#242834] text-xs text-[#F4F3EE]"
                  >
                    {taskLists.map((list) => (
                      <option key={list.id} value={list.id}>{list.title}</option>
                    ))}
                  </select>
                )}
                <div className="flex rounded-lg border border-[#242834] overflow-hidden text-[11px]">
                  {(['all', 'open', 'done'] as const).map((f) => (
                    <button
                      key={f}
                      type="button"
                      onClick={() => setTaskFilter(f)}
                      className={`px-2.5 py-1 capitalize cursor-pointer ${taskFilter === f ? 'bg-[#F2B705] text-[#0A0B0E] font-semibold' : 'bg-[#12141A] text-[#9CA3AF]'}`}
                    >
                      {f}
                    </button>
                  ))}
                </div>
              </div>
              <button
                type="button"
                disabled={!activeTaskListId}
                onClick={() =>
                  setConfirmState({
                    title: 'Apply 7-Step SA Release Checklist?',
                    description: `Insert ${SA_RELEASE_CHECKLIST.length} release workflow tasks (Masters, Split Sheet, SAMRO, CAPASSO, ISRC, Cover Art, BTS Push) into this list.`,
                    confirmLabel: 'Add 7 Tasks',
                    onConfirm: async () => {
                      for (const item of SA_RELEASE_CHECKLIST) {
                        await createTask(accessToken, activeTaskListId, item);
                      }
                      logAutomation('Tasks', `Applied ${SA_RELEASE_CHECKLIST.length}-step SA Release Checklist`);
                      setStatusMsg('Added 7-step SA release checklist.');
                      await loadTabData('tasks', accessToken, { listId: activeTaskListId });
                    },
                  })
                }
                className="px-3 py-1.5 rounded-lg bg-[#F2B705]/15 border border-[#F2B705]/50 text-[#F2B705] text-xs font-semibold inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
              >
                <Sparkles className="w-3.5 h-3.5" /> Release Checklist
              </button>
            </div>

            {loading ? (
              <ListSkeleton rows={4} />
            ) : visibleTasks.length === 0 ? (
              <div className="bg-[#12141A] border border-[#242834] rounded-lg p-6 text-center text-xs text-[#9CA3AF]">
                No tasks match this view.
              </div>
            ) : (
              <div className="divide-y divide-[#1E222D] bg-[#12141A] border border-[#242834] rounded-xl overflow-hidden">
                {visibleTasks.map((task) => {
                  const done = task.status === 'completed';
                  return (
                    <div key={task.id} className="p-4 flex items-center justify-between gap-3">
                      <div className="flex items-start gap-3 min-w-0">
                        <button
                          type="button"
                          onClick={() =>
                            setConfirmState({
                              title: done ? 'Reopen task?' : 'Mark task complete?',
                              description: `${done ? 'Reopen' : 'Complete'} "${task.title}".`,
                              confirmLabel: done ? 'Reopen' : 'Mark Done',
                              onConfirm: async () => {
                                await toggleTaskStatus(accessToken, activeTaskListId, task.id, done ? 'needsAction' : 'completed');
                                await loadTabData('tasks', accessToken, { listId: activeTaskListId });
                              },
                            })
                          }
                          aria-label={`Toggle ${task.title}`}
                          className={`mt-0.5 w-4 h-4 rounded border shrink-0 flex items-center justify-center cursor-pointer ${done ? 'bg-[#10B981] border-[#10B981] text-[#0A0B0E]' : 'border-[#6B7280] hover:border-[#F2B705]'}`}
                        >
                          {done && <Check className="w-3 h-3" />}
                        </button>
                        <div className="min-w-0">
                          <p className={`text-sm ${done ? 'line-through text-[#6B7280]' : 'text-[#F4F3EE] font-medium'}`}>{task.title}</p>
                          {(task.notes || task.due) && (
                            <p className="text-xs text-[#9CA3AF] truncate">
                              {task.due ? `Due ${task.due.slice(0, 10)} · ` : ''}
                              {task.notes}
                            </p>
                          )}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          setConfirmState({
                            title: 'Delete task?',
                            description: `Delete "${task.title}" permanently.`,
                            confirmLabel: 'Delete Task',
                            destructive: true,
                            onConfirm: async () => {
                              await deleteTask(accessToken, activeTaskListId, task.id);
                              await loadTabData('tasks', accessToken, { listId: activeTaskListId });
                            },
                          })
                        }
                        className="p-2 rounded-lg bg-[#161922] border border-[#242834] text-[#9CA3AF] hover:text-[#FB7185] cursor-pointer"
                        aria-label={`Delete ${task.title}`}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}

            {tasks.some((t) => t.status === 'completed') && (
              <button
                type="button"
                onClick={() => {
                  const completed = tasks.filter((t) => t.status === 'completed');
                  setConfirmState({
                    title: `Clear ${completed.length} completed task(s)?`,
                    description: `Permanently delete all ${completed.length} completed task(s) from this list.`,
                    confirmLabel: 'Clear Completed',
                    destructive: true,
                    onConfirm: async () => {
                      for (const t of completed) {
                        await deleteTask(accessToken, activeTaskListId, t.id);
                      }
                      logAutomation('Tasks', `Cleared ${completed.length} completed task(s)`);
                      setStatusMsg(`Cleared ${completed.length} completed task(s).`);
                      await loadTabData('tasks', accessToken, { listId: activeTaskListId });
                    },
                  });
                }}
                className="text-xs text-[#FB7185] hover:underline cursor-pointer"
              >
                Clean up completed tasks ({tasks.filter((t) => t.status === 'completed').length})
              </button>
            )}
          </div>

          <div className="lg:col-span-2 space-y-4">
            <form
              className="bg-[#12141A] border border-[#242834] rounded-xl p-5 space-y-3"
              onSubmit={(e) => {
                e.preventDefault();
                if (!newTaskTitle.trim() || !activeTaskListId) return;
                setConfirmState({
                  title: 'Add task?',
                  description: `Create "${newTaskTitle.trim()}"${newTaskDue ? ` due ${newTaskDue}` : ''}.`,
                  confirmLabel: 'Add Task',
                  onConfirm: async () => {
                    await createTask(accessToken, activeTaskListId, {
                      title: newTaskTitle,
                      notes: newTaskNotes,
                      dueYmd: newTaskDue || undefined,
                    });
                    setNewTaskTitle('');
                    setNewTaskNotes('');
                    setNewTaskDue('');
                    await loadTabData('tasks', accessToken, { listId: activeTaskListId });
                  },
                });
              }}
            >
              <h2 className="text-sm font-semibold text-[#F4F3EE]">Add Task</h2>
              <input type="text" required value={newTaskTitle} onChange={(e) => setNewTaskTitle(e.target.value)} placeholder="Register single with SAMRO" className="w-full px-3 py-2 text-xs bg-[#0A0B0E] border border-[#242834] rounded-lg text-[#F4F3EE]" />
              <input type="date" value={newTaskDue} onChange={(e) => setNewTaskDue(e.target.value)} className="w-full px-3 py-2 text-xs bg-[#0A0B0E] border border-[#242834] rounded-lg text-[#F4F3EE]" />
              <textarea rows={2} value={newTaskNotes} onChange={(e) => setNewTaskNotes(e.target.value)} placeholder="Notes (optional)" className="w-full px-3 py-2 text-xs bg-[#0A0B0E] border border-[#242834] rounded-lg text-[#F4F3EE] resize-none" />
              <button type="submit" disabled={!activeTaskListId} className="w-full py-2 px-3 bg-[#F2B705] text-[#0A0B0E] text-xs font-semibold rounded-lg cursor-pointer disabled:opacity-50">
                Add Task
              </button>
            </form>

            <form
              className="bg-[#12141A] border border-[#242834] rounded-xl p-4 flex gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                if (!newTaskListTitle.trim()) return;
                setConfirmState({
                  title: 'Create new Task List?',
                  description: `Create Google Task list "${newTaskListTitle.trim()}".`,
                  confirmLabel: 'Create List',
                  onConfirm: async () => {
                    const list = await createTaskList(accessToken, newTaskListTitle);
                    setNewTaskListTitle('');
                    logAutomation('Tasks', `Created task list "${list.title}"`);
                    setStatusMsg(`Created list "${list.title}".`);
                    await loadTabData('tasks', accessToken, { listId: list.id });
                  },
                });
              }}
            >
              <input type="text" value={newTaskListTitle} onChange={(e) => setNewTaskListTitle(e.target.value)} placeholder="New list (e.g. EP Rollout)" className="flex-1 px-3 py-2 text-xs bg-[#0A0B0E] border border-[#242834] rounded-lg text-[#F4F3EE]" />
              <button type="submit" className="px-3 py-2 bg-[#161922] border border-[#242834] text-xs text-[#F4F3EE] rounded-lg cursor-pointer">
                List
              </button>
            </form>
          </div>
        </div>
      )}

      {/* ---------------- MEET ---------------- */}
      {activeTab === 'meet' && (
        <div className="max-w-3xl space-y-5">
          <div className="bg-[#12141A] border border-[#242834] rounded-xl p-6 space-y-4">
            <h2 className="text-base font-semibold text-[#F4F3EE]">Meet Rooms &amp; Access Automation</h2>
            <div className="flex flex-wrap items-center gap-3">
              <select
                aria-label="Meet room access policy"
                value={meetAccessType}
                onChange={(e) => setMeetAccessType(e.target.value as MeetAccessType)}
                className="px-3 py-2 rounded-lg bg-[#0A0B0E] border border-[#242834] text-xs text-[#F4F3EE]"
              >
                <option value="OPEN">Open (anyone with link)</option>
                <option value="TRUSTED">Trusted (invited/org)</option>
                <option value="RESTRICTED">Restricted (host knocks)</option>
              </select>
              <button
                type="button"
                onClick={() =>
                  setConfirmState({
                    title: 'Create Google Meet room?',
                    description: `Create a new Meet space with ${meetAccessType} access policy.`,
                    confirmLabel: 'Create Room',
                    onConfirm: async () => {
                      const space = await createMeetSpace(accessToken, meetAccessType);
                      setMeetSpaces((prev) => [space, ...prev]);
                      logAutomation('Meet', `Created room ${space.meetingCode} (${meetAccessType})`);
                      setStatusMsg(`Room ${space.meetingCode} created.`);
                    },
                  })
                }
                className="px-4 py-2 bg-[#F2B705] text-[#0A0B0E] text-xs font-semibold rounded-lg inline-flex items-center gap-2 cursor-pointer"
              >
                <Video className="w-4 h-4" /> Create Room
              </button>
            </div>
          </div>

          {meetSpaces.length === 0 ? (
            <div className="bg-[#12141A] border border-[#242834] rounded-lg p-6 text-center text-xs text-[#9CA3AF]">
              No Meet spaces created in this session yet.
            </div>
          ) : (
            <div className="divide-y divide-[#1E222D] bg-[#12141A] border border-[#242834] rounded-xl overflow-hidden">
              {meetSpaces.map((space) => {
                const safeUri = sanitizeExternalResourceUrl(space.meetingUri);
                return (
                  <div key={space.name} className="p-4 flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p className="text-sm font-mono font-semibold text-[#F4F3EE] tabular-nums">
                        {space.meetingCode} · <span className="text-[#F2B705] text-xs">{space.accessType || 'DEFAULT'}</span>
                      </p>
                      <p className="text-xs text-[#9CA3AF] truncate max-w-md">{space.meetingUri}</p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <select
                        aria-label={`Change access for ${space.meetingCode}`}
                        value={space.accessType || 'TRUSTED'}
                        onChange={(e) => {
                          const next = e.target.value as MeetAccessType;
                          setConfirmState({
                            title: 'Update Meet access policy?',
                            description: `Set room ${space.meetingCode} access to ${next}.`,
                            confirmLabel: 'Update',
                            onConfirm: async () => {
                              const updated = await updateMeetSpaceAccessType(accessToken, space.name, next);
                              setMeetSpaces((prev) => prev.map((s) => (s.name === space.name ? updated : s)));
                              logAutomation('Meet', `Updated ${space.meetingCode} to ${next}`);
                              setStatusMsg(`Updated access for ${space.meetingCode}.`);
                            },
                          });
                        }}
                        className="px-2 py-1.5 rounded bg-[#0A0B0E] border border-[#242834] text-[11px] text-[#F4F3EE]"
                      >
                        <option value="OPEN">OPEN</option>
                        <option value="TRUSTED">TRUSTED</option>
                        <option value="RESTRICTED">RESTRICTED</option>
                      </select>
                      <button
                        type="button"
                        onClick={() => {
                          setEmailSubject(`Join my Google Meet session (${space.meetingCode})`);
                          setEmailBody(`Here is the live Google Meet link for our session:\n${space.meetingUri}`);
                          setActiveTab('gmail');
                        }}
                        className="px-2.5 py-1.5 rounded-lg bg-[#161922] border border-[#242834] text-xs text-[#F2B705] cursor-pointer"
                      >
                        Email Invite
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          void navigator.clipboard?.writeText(space.meetingUri);
                          setCopiedMeetCode(space.meetingCode);
                          setTimeout(() => setCopiedMeetCode(''), 1800);
                        }}
                        className="px-2.5 py-1.5 rounded-lg bg-[#161922] border border-[#242834] text-xs text-[#F4F3EE] inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Copy className="w-3.5 h-3.5" /> {copiedMeetCode === space.meetingCode ? 'Copied' : 'Copy'}
                      </button>
                      {safeUri && (
                        <a href={safeUri} target="_blank" rel="noopener noreferrer" className="px-3 py-1.5 rounded-lg bg-[#F2B705] text-[#0A0B0E] text-xs font-semibold inline-flex items-center gap-1">
                          Join <ExternalLink className="w-3 h-3" />
                        </a>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ---------------- FORMS ---------------- */}
      {activeTab === 'forms' && (
        <div className="grid lg:grid-cols-5 gap-6">
          <div className="lg:col-span-3 space-y-4">
            <h2 className="text-sm font-semibold text-[#F4F3EE]">Your Google Forms</h2>
            {loading ? (
              <ListSkeleton rows={3} />
            ) : formsFiles.length === 0 ? (
              <div className="bg-[#12141A] border border-[#242834] rounded-lg p-6 text-center text-xs text-[#9CA3AF]">
                No Google Forms yet. Use a ready-made template on the right.
              </div>
            ) : (
              <div className="divide-y divide-[#1E222D] bg-[#12141A] border border-[#242834] rounded-xl overflow-hidden">
                {formsFiles.map((formItem) => {
                  const safeLink = sanitizeExternalResourceUrl(formItem.webViewLink);
                  const resp = formResponsesMap[formItem.id];
                  return (
                    <div key={formItem.id} className="p-4 space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-[#F4F3EE] truncate">{formItem.name}</p>
                          <p className="text-xs font-mono text-[#6B7280] tabular-nums">
                            {formatDateLabel(formItem.modifiedTime)}
                            {resp ? ` · ${resp.count} response(s)` : ''}
                          </p>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => setAddQuestionFormId(addQuestionFormId === formItem.id ? '' : formItem.id)}
                            className="px-2.5 py-1.5 rounded-lg bg-[#161922] border border-[#242834] text-xs text-[#F2B705] cursor-pointer"
                          >
                            + Question
                          </button>
                          <button
                            type="button"
                            onClick={async () => {
                              try {
                                const data = await getGoogleFormResponses(accessToken, formItem.id);
                                setFormResponsesMap((prev) => ({
                                  ...prev,
                                  [formItem.id]: { count: data.responseCount, previews: data.previews },
                                }));
                              } catch (err) {
                                handleApiError(err);
                              }
                            }}
                            className="px-2.5 py-1.5 rounded-lg bg-[#161922] border border-[#242834] text-xs text-[#F4F3EE] cursor-pointer"
                          >
                            Responses
                          </button>
                          {safeLink && (
                            <a href={safeLink} target="_blank" rel="noopener noreferrer" className="p-2 rounded-lg bg-[#161922] border border-[#242834] text-[#A5A9B6] hover:text-[#F2B705]" aria-label={`Open ${formItem.name}`}>
                              <ExternalLink className="w-3.5 h-3.5" />
                            </a>
                          )}
                        </div>
                      </div>

                      {addQuestionFormId === formItem.id && (
                        <form
                          className="flex gap-2 pt-1"
                          onSubmit={(e) => {
                            e.preventDefault();
                            if (!addQuestionText.trim()) return;
                            setConfirmState({
                              title: 'Add question to Google Form?',
                              description: `Insert "${addQuestionText.trim()}" into "${formItem.name}".`,
                              confirmLabel: 'Add Question',
                              onConfirm: async () => {
                                await addQuestionToGoogleForm(accessToken, formItem.id, addQuestionText);
                                logAutomation('Forms', `Added question to "${formItem.name}"`);
                                setStatusMsg(`Added question to "${formItem.name}".`);
                                setAddQuestionText('');
                                setAddQuestionFormId('');
                              },
                            });
                          }}
                        >
                          <input type="text" required value={addQuestionText} onChange={(e) => setAddQuestionText(e.target.value)} placeholder="Question text..." className="flex-1 px-3 py-1.5 text-xs bg-[#0A0B0E] border border-[#242834] rounded-lg text-[#F4F3EE]" />
                          <button type="submit" className="px-3 py-1.5 bg-[#F2B705] text-[#0A0B0E] text-xs font-semibold rounded-lg cursor-pointer">
                            Insert
                          </button>
                        </form>
                      )}

                      {resp && resp.previews.length > 0 && (
                        <div className="bg-[#0A0B0E] border border-[#1E222D] rounded-lg p-3 space-y-1.5">
                          {resp.previews.map((p) => (
                            <p key={p.responseId} className="text-xs text-[#D1D5DB] truncate">
                              <span className="font-mono text-[#6B7280] mr-2 tabular-nums">{formatDateLabel(p.submittedAt)}</span>
                              {p.summary}
                            </p>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <form
            className="lg:col-span-2 bg-[#12141A] border border-[#242834] rounded-xl p-5 space-y-3.5 h-fit"
            onSubmit={(e) => {
              e.preventDefault();
              const tpl = FORM_TEMPLATES.find((t) => t.id === selectedFormTpl);
              const title = newFormTitle.trim() || tpl?.defaultTitle || 'Listening Session RSVP';
              setConfirmState({
                title: 'Auto-build Google Form?',
                description: `Create "${title}" with ${tpl?.questions.length ?? 0} pre-built questions.`,
                confirmLabel: 'Create Form',
                onConfirm: async () => {
                  const created = await createGoogleForm(accessToken, title, tpl?.questions);
                  logAutomation('Forms', `Generated "${created.title}" (${tpl?.questions.length ?? 0} questions)`);
                  setStatusMsg(`Created form "${created.title}".`);
                  setNewFormTitle('');
                  await loadTabData('forms', accessToken);
                },
              });
            }}
          >
            <h2 className="text-sm font-semibold text-[#F4F3EE]">Form Builder Automation</h2>
            <div className="flex flex-wrap gap-1.5">
              {FORM_TEMPLATES.map((tpl) => (
                <button
                  key={tpl.id}
                  type="button"
                  onClick={() => {
                    setSelectedFormTpl(tpl.id);
                    setNewFormTitle(tpl.defaultTitle);
                  }}
                  className={`px-2.5 py-1.5 rounded-lg text-[11px] font-medium border cursor-pointer ${
                    selectedFormTpl === tpl.id
                      ? 'bg-[#F2B705]/15 border-[#F2B705] text-[#F2B705]'
                      : 'bg-[#0A0B0E] border-[#242834] text-[#9CA3AF]'
                  }`}
                >
                  {tpl.label}
                </button>
              ))}
            </div>
            <input type="text" value={newFormTitle} onChange={(e) => setNewFormTitle(e.target.value)} placeholder="Form title" className="w-full px-3 py-2 text-xs bg-[#0A0B0E] border border-[#242834] rounded-lg text-[#F4F3EE]" />
            <ul className="space-y-1 text-[11px] text-[#9CA3AF]">
              {FORM_TEMPLATES.find((t) => t.id === selectedFormTpl)?.questions.map((q) => (
                <li key={q.title}>· {q.title}</li>
              ))}
            </ul>
            <button type="submit" className="w-full py-2 px-3 bg-[#F2B705] text-[#0A0B0E] text-xs font-semibold rounded-lg cursor-pointer">
              Build Form with Questions
            </button>
          </form>
        </div>
      )}

      {/* ---------------- CONTACTS ---------------- */}
      {activeTab === 'contacts' && (
        <WorkspaceContactsPanel
          accessToken={accessToken}
          contacts={contacts}
          otherContacts={otherContacts}
          groups={contactGroups}
          loading={loading}
          onRefresh={() => loadTabData('contacts', accessToken)}
          onConfirm={setConfirmState}
          onStatus={setStatusMsg}
          onLogAutomation={logAutomation}
          onError={handleApiError}
          onComposeEmail={(addr, name) => {
            setEmailTo(addr);
            setEmailSubject(`Re: Connecting with ${name}`);
            setActiveTab('gmail');
          }}
        />
      )}

      {/* ---------------- CHAT ---------------- */}
      {activeTab === 'chat' && (
        <div className="space-y-4">
          <div className="bg-[#12141A] border border-[#242834] rounded-xl p-4 text-xs text-[#9CA3AF] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <p>
              <span className="text-[#F4F3EE] font-semibold">Prerequisite:</span> Google Chat requires a Business/Enterprise Google Workspace account plus one-time Chat app setup in Google Cloud Console.
            </p>
            <a href={CHAT_CONSOLE_SETUP_URL} target="_blank" rel="noopener noreferrer" className="text-[#F2B705] hover:underline font-medium inline-flex items-center gap-1 shrink-0">
              Chat App Setup <ExternalLink className="w-3 h-3" />
            </a>
          </div>

          <form
            className="flex flex-wrap gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              if (!newSpaceName.trim()) return;
              setConfirmState({
                title: 'Create Google Chat space?',
                description: `Create new Chat space "${newSpaceName.trim()}".`,
                confirmLabel: 'Create Space',
                onConfirm: async () => {
                  const sp = await createChatSpace(accessToken, newSpaceName);
                  setNewSpaceName('');
                  logAutomation('Chat', `Created space "${sp.displayName}"`);
                  setStatusMsg(`Created Chat space "${sp.displayName}".`);
                  await loadTabData('chat', accessToken, { space: sp.name });
                },
              });
            }}
          >
            <input type="text" value={newSpaceName} onChange={(e) => setNewSpaceName(e.target.value)} placeholder="New Chat space name (e.g. Soweto Release Team)" className="flex-1 min-w-[200px] px-3 py-2 text-xs bg-[#12141A] border border-[#242834] rounded-lg text-[#F4F3EE]" />
            <button type="submit" className="px-4 py-2 bg-[#161922] border border-[#242834] text-xs font-medium text-[#F4F3EE] rounded-lg hover:border-[#F2B705]/60 cursor-pointer">
              + Create Space
            </button>
          </form>

          {loading ? (
            <ListSkeleton rows={3} />
          ) : chatSpaces.length === 0 ? (
            <div className="bg-[#12141A] border border-[#242834] rounded-lg p-6 text-center text-xs text-[#9CA3AF]">
              No Google Chat spaces available for this account.
            </div>
          ) : (
            <div className="grid lg:grid-cols-5 gap-6">
              <div className="lg:col-span-2 bg-[#12141A] border border-[#242834] rounded-xl p-3 space-y-1">
                <p className="px-2 py-1 text-xs font-medium text-[#6B7280]">Spaces</p>
                {chatSpaces.map((sp) => (
                  <button
                    key={sp.name}
                    type="button"
                    onClick={() => {
                      setActiveChatSpace(sp.name);
                      void loadTabData('chat', accessToken, { space: sp.name });
                    }}
                    className={`w-full text-left px-3 py-2 rounded-lg text-xs cursor-pointer ${activeChatSpace === sp.name ? 'bg-[#161922] text-[#F2B705] font-semibold' : 'text-[#A5A9B6] hover:bg-[#161922]/60'}`}
                  >
                    {sp.displayName}
                  </button>
                ))}
              </div>
              <div className="lg:col-span-3 space-y-3">
                <div className="bg-[#12141A] border border-[#242834] rounded-xl p-4 space-y-3 max-h-72 overflow-y-auto">
                  {chatMessages.length === 0 ? (
                    <p className="text-xs text-[#9CA3AF]">No messages yet.</p>
                  ) : (
                    chatMessages.map((msg) => (
                      <div key={msg.name} className="space-y-0.5">
                        <div className="flex items-baseline gap-2">
                          <span className="text-xs font-semibold text-[#F4F3EE]">{msg.senderName}</span>
                          <span className="text-[11px] font-mono text-[#6B7280] tabular-nums">{formatDateLabel(msg.createTime)}</span>
                        </div>
                        <p className="text-xs text-[#D1D5DB]">{msg.text}</p>
                      </div>
                    ))
                  )}
                </div>
                <form
                  className="flex gap-2"
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (!chatDraft.trim() || !activeChatSpace) return;
                    setConfirmState({
                      title: 'Post message to Google Chat?',
                      description: `Send "${chatDraft.trim()}" to the selected Chat space.`,
                      confirmLabel: 'Send Message',
                      onConfirm: async () => {
                        await sendChatMessage(accessToken, activeChatSpace, chatDraft);
                        logAutomation('Chat', 'Sent message to space');
                        setChatDraft('');
                        setStatusMsg('Message sent.');
                        await loadTabData('chat', accessToken, { space: activeChatSpace });
                      },
                    });
                  }}
                >
                  <input type="text" value={chatDraft} onChange={(e) => setChatDraft(e.target.value)} placeholder="Write a message..." className="flex-1 px-3 py-2 text-xs bg-[#0A0B0E] border border-[#242834] rounded-lg text-[#F4F3EE]" />
                  <button type="submit" className="px-4 py-2 bg-[#F2B705] text-[#0A0B0E] text-xs font-semibold rounded-lg cursor-pointer">
                    Send
                  </button>
                </form>

                <div className="bg-[#0A0B0E] border border-[#242834] rounded-xl p-3 flex flex-wrap gap-2">
                  <input type="text" value={alertTrackTitle} onChange={(e) => setAlertTrackTitle(e.target.value)} placeholder="Track title for drop alert" className="flex-1 min-w-[140px] px-2.5 py-1.5 text-xs bg-[#12141A] border border-[#242834] rounded text-[#F4F3EE]" />
                  <input type="date" value={alertReleaseDate} onChange={(e) => setAlertReleaseDate(e.target.value)} className="px-2.5 py-1.5 text-xs bg-[#12141A] border border-[#242834] rounded text-[#F4F3EE]" />
                  <button
                    type="button"
                    onClick={() => {
                      const title = alertTrackTitle.trim() || 'Our New Single';
                      setChatDraft(`RELEASE ALERT: "${title}"${alertReleaseDate ? ` drops ${alertReleaseDate}` : ' is live'}. Check Drive Release Kit for masters, artwork, and split sheet.`);
                    }}
                    className="px-3 py-1.5 bg-[#F2B705]/15 border border-[#F2B705]/50 text-[#F2B705] text-xs font-semibold rounded cursor-pointer"
                  >
                    Draft Alert
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ---------------- KEEP ---------------- */}
      {activeTab === 'keep' && (
        <WorkspaceKeepPanel
          accessToken={accessToken}
          onConfirm={setConfirmState}
          onStatus={setStatusMsg}
          onLogAutomation={logAutomation}
          onOpenTab={(tab) => setActiveTab(tab)}
        />
      )}

      {/* Explicit Confirmation Modal */}
      {confirmState && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="ws-confirm-title"
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div className="bg-[#12141A] border border-[#242834] rounded-xl max-w-md w-full p-6 space-y-4 shadow-2xl">
            <h3 id="ws-confirm-title" className="font-display text-lg font-bold text-[#F4F3EE]">
              {confirmState.title}
            </h3>
            <p className="text-xs text-[#9CA3AF] leading-relaxed">{confirmState.description}</p>
            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                disabled={confirmBusy}
                onClick={() => setConfirmState(null)}
                className="px-4 py-2 rounded-lg bg-[#161922] border border-[#242834] text-xs font-medium text-[#F4F3EE] hover:bg-[#1E222D] cursor-pointer disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={confirmBusy}
                onClick={() => void executeConfirmation()}
                className={`px-4 py-2 rounded-lg text-xs font-semibold cursor-pointer disabled:opacity-50 ${
                  confirmState.destructive
                    ? 'bg-[#E11D48] text-white hover:bg-[#be123c]'
                    : 'bg-[#F2B705] text-[#0A0B0E] hover:bg-[#e5ad04]'
                }`}
              >
                {confirmBusy ? 'Working...' : confirmState.confirmLabel}
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
