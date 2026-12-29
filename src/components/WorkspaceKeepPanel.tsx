import React, { useState } from 'react';
import {
  AlertCircle,
  CheckSquare,
  ExternalLink,
  FileText,
  FolderOpen,
  StickyNote,
} from 'lucide-react';
import {
  createDriveTextFile,
  createGoogleDoc,
  createTask,
  createTaskList,
  listTaskLists,
  sanitizeExternalResourceUrl,
} from '../utils/workspaceApi';

interface ConfirmRequest {
  title: string;
  description: string;
  confirmLabel: string;
  destructive?: boolean;
  onConfirm: () => Promise<void>;
}

interface SavedNoteLink {
  id: string;
  destination: 'Docs' | 'Drive' | 'Tasks';
  title: string;
  url: string | null;
  savedAt: string;
}

interface WorkspaceKeepPanelProps {
  accessToken: string;
  onConfirm: (req: ConfirmRequest) => void;
  onStatus: (msg: string) => void;
  onLogAutomation: (source: string, action: string) => void;
  onOpenTab: (tab: 'docs' | 'tasks' | 'drive') => void;
}

const SCRATCHPAD_STARTERS = [
  {
    id: 'lyrics',
    label: 'Lyric Hook',
    title: 'Lyric Hook Idea',
    body: 'Verse 1:\n\nHook:\n\nBPM / Key: ',
  },
  {
    id: 'session',
    label: 'Session Notes',
    title: 'Studio Session Notes',
    body: 'Date: \nTrack: \nVocal Chain / Mic: \nMix Revisions:\n- ',
  },
  {
    id: 'splits',
    label: 'Split Memo',
    title: 'Quick Split Memo',
    body: 'Track Title: \nContributors:\n- Producer (%): \n- Writer / Vocalist (%): \nNext Step: Finalize in Split Sheet Doc.',
  },
  {
    id: 'reminder',
    label: 'Drop Reminder',
    title: 'Release Checklist Reminder',
    body: 'Follow up on master WAV, cover art (3000x3000), ISRC code, and distributor upload.',
  },
] as const;

function toSafeTextFileName(rawTitle: string): string {
  const cleaned = rawTitle
    .trim()
    .replace(/[<>:"/\\|?*]+/g, '')
    .replace(/\s+/g, '-')
    .slice(0, 80);
  if (!cleaned) return 'quick-note.txt';
  return cleaned.toLowerCase().endsWith('.txt') ? cleaned : `${cleaned}.txt`;
}

export function WorkspaceKeepPanel({
  accessToken,
  onConfirm,
  onStatus,
  onLogAutomation,
  onOpenTab,
}: WorkspaceKeepPanelProps) {
  const [noteTitle, setNoteTitle] = useState('');
  const [noteBody, setNoteBody] = useState('');
  const [dueYmd, setDueYmd] = useState('');
  const [sessionSaved, setSessionSaved] = useState<SavedNoteLink[]>([]);

  const hasContent = Boolean(noteTitle.trim() || noteBody.trim());

  const recordSaved = (entry: Omit<SavedNoteLink, 'id' | 'savedAt'>) => {
    const timeLabel = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    setSessionSaved((prev) => [
      { ...entry, id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`, savedAt: timeLabel },
      ...prev.slice(0, 7),
    ]);
  };

  const handleSaveToDocs = () => {
    if (!hasContent) return;
    const title = noteTitle.trim() || 'Quick Studio Note';
    const content = noteBody.trim() || title;
    onConfirm({
      title: 'Save note to Google Docs?',
      description: `Create a new Google Doc titled "${title}" in your connected Google account.`,
      confirmLabel: 'Save to Docs',
      onConfirm: async () => {
        const doc = await createGoogleDoc(accessToken, {
          title,
          initialText: content,
        });
        recordSaved({
          destination: 'Docs',
          title: doc.title,
          url: sanitizeExternalResourceUrl(doc.editUrl),
        });
        onLogAutomation('Keep → Docs', `Saved "${doc.title}"`);
        onStatus(`Saved "${doc.title}" to Google Docs.`);
        setNoteTitle('');
        setNoteBody('');
      },
    });
  };

  const handleSaveToDrive = () => {
    if (!hasContent) return;
    const fileName = toSafeTextFileName(noteTitle || 'quick-note');
    const content = noteBody.trim()
      ? `${noteTitle.trim() ? `${noteTitle.trim()}\n\n` : ''}${noteBody.trim()}`
      : noteTitle.trim();
    onConfirm({
      title: 'Save note as text file in Drive?',
      description: `Upload "${fileName}" to your connected Google Drive.`,
      confirmLabel: 'Save to Drive',
      onConfirm: async () => {
        const file = await createDriveTextFile(accessToken, {
          name: fileName,
          content,
        });
        recordSaved({
          destination: 'Drive',
          title: file.name,
          url: sanitizeExternalResourceUrl(file.webViewLink),
        });
        onLogAutomation('Keep → Drive', `Saved "${file.name}"`);
        onStatus(`Saved "${file.name}" to Google Drive.`);
        setNoteTitle('');
        setNoteBody('');
      },
    });
  };

  const handleSaveAsTask = () => {
    if (!hasContent) return;
    const title = noteTitle.trim() || noteBody.trim().slice(0, 80);
    const notes = noteBody.trim();
    onConfirm({
      title: 'Save note as a Google Task?',
      description: `Add "${title}"${dueYmd ? ` (due ${dueYmd})` : ''} to your default Google Tasks list.`,
      confirmLabel: 'Save as Task',
      onConfirm: async () => {
        const lists = await listTaskLists(accessToken);
        const targetList = lists[0] ?? (await createTaskList(accessToken, 'Quick Notes'));
        const created = await createTask(accessToken, targetList.id, {
          title,
          notes: notes && notes !== title ? notes : undefined,
          dueYmd: dueYmd || undefined,
        });
        recordSaved({
          destination: 'Tasks',
          title: created.title,
          url: null,
        });
        onLogAutomation('Keep → Tasks', `Added reminder "${created.title}"`);
        onStatus(`Added "${created.title}" to Google Tasks (${targetList.title}).`);
        setNoteTitle('');
        setNoteBody('');
        setDueYmd('');
      },
    });
  };

  return (
    <div className="space-y-5">
      {/* Honest availability notice */}
      <div className="bg-[#12141A] border border-[#F2B705]/35 rounded-xl p-4 flex items-start gap-3">
        <AlertCircle className="w-5 h-5 text-[#F2B705] shrink-0 mt-0.5" />
        <div className="space-y-1">
          <h2 className="text-sm font-semibold text-[#F4F3EE]">
            Direct Google Keep Sync Is Unavailable for Standard Gmail Accounts
          </h2>
          <p className="text-xs text-[#9CA3AF] leading-relaxed">
            Google restricts the Keep API to Enterprise Google Workspace organizations using administrator
            domain-wide delegation, so Keep cannot be authorized through browser sign-in. Capture quick notes
            below and save them directly to your connected Google Docs, Google Drive, or Google Tasks.
          </p>
        </div>
      </div>

      <div className="grid lg:grid-cols-5 gap-6">
        {/* Quick Notes & Scratchpad composer */}
        <div className="lg:col-span-3 bg-[#12141A] border border-[#242834] rounded-xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <StickyNote className="w-4 h-4 text-[#F2B705]" />
              <h3 className="text-sm font-semibold text-[#F4F3EE]">Quick Notes &amp; Scratchpad</h3>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {SCRATCHPAD_STARTERS.map((tpl) => (
                <button
                  key={tpl.id}
                  type="button"
                  onClick={() => {
                    setNoteTitle(tpl.title);
                    setNoteBody(tpl.body);
                  }}
                  className="px-2.5 py-1 rounded bg-[#0A0B0E] border border-[#242834] text-[11px] text-[#9CA3AF] hover:text-[#F2B705] hover:border-[#F2B705]/50 cursor-pointer transition"
                >
                  {tpl.label}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-3">
            <input
              type="text"
              value={noteTitle}
              onChange={(e) => setNoteTitle(e.target.value)}
              placeholder="Note title (e.g. Amapiano Chorus Hook, Mastering Checklist)"
              className="w-full px-3 py-2 text-xs bg-[#0A0B0E] border border-[#242834] rounded-lg text-[#F4F3EE] placeholder:text-[#6B7280] focus:border-[#F2B705] outline-none"
            />
            <textarea
              rows={7}
              value={noteBody}
              onChange={(e) => setNoteBody(e.target.value)}
              placeholder="Write lyrics, session memos, split notes, or release reminders..."
              className="w-full px-3 py-2.5 text-xs bg-[#0A0B0E] border border-[#242834] rounded-lg text-[#F4F3EE] placeholder:text-[#6B7280] focus:border-[#F2B705] outline-none resize-y leading-relaxed"
            />
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <label htmlFor="ws-keep-due" className="text-[#9CA3AF]">
                Optional reminder date (for Tasks):
              </label>
              <input
                id="ws-keep-due"
                type="date"
                value={dueYmd}
                onChange={(e) => setDueYmd(e.target.value)}
                className="px-2.5 py-1.5 text-xs bg-[#0A0B0E] border border-[#242834] rounded-lg text-[#F4F3EE] focus:border-[#F2B705] outline-none"
              />
            </div>
          </div>

          <div className="flex flex-wrap gap-2 pt-1">
            <button
              type="button"
              disabled={!hasContent}
              onClick={handleSaveToDocs}
              className="px-3.5 py-2 rounded-lg bg-[#F2B705] text-[#0A0B0E] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer hover:bg-[#e5ad04] disabled:opacity-40 disabled:cursor-not-allowed transition"
            >
              <FileText className="w-3.5 h-3.5" /> Save to Google Docs
            </button>
            <button
              type="button"
              disabled={!hasContent}
              onClick={handleSaveToDrive}
              className="px-3.5 py-2 rounded-lg bg-[#161922] border border-[#242834] text-[#F4F3EE] text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer hover:border-[#F2B705]/60 disabled:opacity-40 disabled:cursor-not-allowed transition"
            >
              <FolderOpen className="w-3.5 h-3.5" /> Save to Drive (.txt)
            </button>
            <button
              type="button"
              disabled={!hasContent}
              onClick={handleSaveAsTask}
              className="px-3.5 py-2 rounded-lg bg-[#161922] border border-[#242834] text-[#F4F3EE] text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer hover:border-[#F2B705]/60 disabled:opacity-40 disabled:cursor-not-allowed transition"
            >
              <CheckSquare className="w-3.5 h-3.5" /> Save as Google Task
            </button>
          </div>
        </div>

        {/* Right column: saved in session + tab shortcuts */}
        <div className="lg:col-span-2 space-y-4">
          <div className="bg-[#12141A] border border-[#242834] rounded-xl p-4 space-y-3">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[#9CA3AF]">
              Saved in This Session
            </h3>
            {sessionSaved.length === 0 ? (
              <p className="text-xs text-[#6B7280] leading-relaxed">
                Notes you save from this scratchpad will appear here with direct links to your connected Google
                account.
              </p>
            ) : (
              <ul className="space-y-2">
                {sessionSaved.map((item) => (
                  <li
                    key={item.id}
                    className="bg-[#0A0B0E] border border-[#242834] rounded-lg p-2.5 flex items-center justify-between gap-2 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="font-medium text-[#F4F3EE] truncate">{item.title}</p>
                      <p className="text-[11px] text-[#9CA3AF]">
                        {item.destination} · {item.savedAt}
                      </p>
                    </div>
                    {item.url ? (
                      <a
                        href={item.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-[#F2B705] hover:underline inline-flex items-center gap-1 shrink-0 text-[11px] font-medium"
                      >
                        Open <ExternalLink className="w-3 h-3" />
                      </a>
                    ) : (
                      <button
                        type="button"
                        onClick={() => onOpenTab('tasks')}
                        className="text-[#F2B705] hover:underline shrink-0 text-[11px] font-medium cursor-pointer"
                      >
                        View
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="bg-[#12141A] border border-[#242834] rounded-xl p-4 space-y-2.5">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[#9CA3AF]">
              Browse Connected Apps
            </h3>
            <div className="flex flex-col gap-2">
              <button
                type="button"
                onClick={() => onOpenTab('docs')}
                className="w-full px-3 py-2 rounded-lg bg-[#0A0B0E] border border-[#242834] text-xs text-[#F4F3EE] hover:border-[#F2B705]/60 inline-flex items-center gap-2 cursor-pointer transition"
              >
                <FileText className="w-3.5 h-3.5 text-[#F2B705]" /> Open Google Docs
              </button>
              <button
                type="button"
                onClick={() => onOpenTab('tasks')}
                className="w-full px-3 py-2 rounded-lg bg-[#0A0B0E] border border-[#242834] text-xs text-[#F4F3EE] hover:border-[#F2B705]/60 inline-flex items-center gap-2 cursor-pointer transition"
              >
                <CheckSquare className="w-3.5 h-3.5 text-[#F2B705]" /> Open Google Tasks
              </button>
              <button
                type="button"
                onClick={() => onOpenTab('drive')}
                className="w-full px-3 py-2 rounded-lg bg-[#0A0B0E] border border-[#242834] text-xs text-[#F4F3EE] hover:border-[#F2B705]/60 inline-flex items-center gap-2 cursor-pointer transition"
              >
                <FolderOpen className="w-3.5 h-3.5 text-[#F2B705]" /> Open Google Drive
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
