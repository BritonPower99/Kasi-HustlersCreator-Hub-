import React, { useState } from 'react';
import { CheckCircle2, FolderGit2, Layers, Rocket, Zap } from 'lucide-react';
import {
  createCalendarEvent,
  createDriveFolder,
  createGoogleDoc,
  createGoogleSpreadsheet,
  createTask,
  listTaskLists,
} from '../utils/workspaceApi';
import {
  buildReleaseFolderNames,
  buildReleaseRolloutSchedule,
  DOC_INDUSTRY_TEMPLATES,
  SA_RELEASE_CHECKLIST,
  SHEET_TEMPLATES,
} from '../utils/workspaceAutomations';

export interface AutomationLogEntry {
  id: string;
  source: string;
  action: string;
  timeLabel: string;
}

interface WorkspaceAutomationsPanelProps {
  accessToken: string;
  logs: AutomationLogEntry[];
  onConfirm: (req: {
    title: string;
    description: string;
    confirmLabel: string;
    onConfirm: () => Promise<void>;
  }) => void;
  onStatus: (msg: string) => void;
  onLogAutomation: (source: string, action: string) => void;
}

export function WorkspaceAutomationsPanel({
  accessToken,
  logs,
  onConfirm,
  onStatus,
  onLogAutomation,
}: WorkspaceAutomationsPanelProps) {
  const [releaseTitle, setReleaseTitle] = useState('');
  const [releaseDate, setReleaseDate] = useState('');

  const handleLaunchFullBundle = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = releaseTitle.trim() || 'New Release';
    const hasDate = /^\d{4}-\d{2}-\d{2}$/.test(releaseDate.trim());
    const kit = buildReleaseFolderNames(clean);

    onConfirm({
      title: `Launch "${clean}" Release Bundle?`,
      description:
        `This cross-source automation creates: ` +
        `(1) Drive folder "${kit.rootName}" with 4 subfolders, ` +
        `(2) SA Split Sheet Google Doc, ` +
        `(3) SA Royalty Tracker Google Sheet, ` +
        `(4) 7-step release checklist in Google Tasks` +
        (hasDate ? `, and (5) 4 rollout Calendar events ending ${releaseDate}.` : '.'),
      confirmLabel: 'Run Bundle Automation',
      onConfirm: async () => {
        // 1. Drive kit
        const root = await createDriveFolder(accessToken, kit.rootName);
        for (const sub of kit.subfolders) {
          await createDriveFolder(accessToken, sub, root.id);
        }
        onLogAutomation('Drive', `Created "${kit.rootName}" + 4 subfolders`);

        // 2. Split sheet Doc
        const splitTpl = DOC_INDUSTRY_TEMPLATES.find((t) => t.id === 'split-sheet')!;
        await createGoogleDoc(accessToken, {
          title: `Split Sheet — ${clean}`,
          initialText: splitTpl.body.replace('[Track Title]', clean),
        });
        onLogAutomation('Docs', `Created Split Sheet for "${clean}"`);

        // 3. Royalty Tracker Sheet
        const sheetTpl = SHEET_TEMPLATES.find((t) => t.id === 'royalty-tracker')!;
        await createGoogleSpreadsheet(accessToken, `Royalty Tracker — ${clean}`, sheetTpl.headers);
        onLogAutomation('Sheets', `Created Royalty Tracker for "${clean}"`);

        // 4. Tasks checklist
        const lists = await listTaskLists(accessToken);
        const listId = lists[0]?.id;
        if (listId) {
          for (const item of SA_RELEASE_CHECKLIST) {
            await createTask(accessToken, listId, {
              title: `${clean}: ${item.title}`,
              notes: item.notes,
              dueYmd: hasDate ? releaseDate : undefined,
            });
          }
          onLogAutomation('Tasks', `Added ${SA_RELEASE_CHECKLIST.length} release tasks`);
        }

        // 5. Optional Calendar rollout
        if (hasDate) {
          const schedule = buildReleaseRolloutSchedule(clean, releaseDate);
          for (const ev of schedule) {
            await createCalendarEvent(accessToken, ev);
          }
          onLogAutomation('Calendar', `Scheduled ${schedule.length} rollout milestones`);
        }

        setReleaseTitle('');
        setReleaseDate('');
        onStatus(`Cross-source release bundle created for "${clean}".`);
      },
    });
  };

  return (
    <div className="grid lg:grid-cols-5 gap-6">
      <form
        onSubmit={handleLaunchFullBundle}
        className="lg:col-span-3 bg-[#12141A] border border-[#242834] rounded-xl p-6 space-y-5"
      >
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-[#F2B705]">
            <Rocket className="w-4 h-4" />
            <h2 className="text-base font-semibold text-[#F4F3EE]">One-Click Release Launch Bundle</h2>
          </div>
          <p className="text-xs text-[#9CA3AF] leading-relaxed">
            Automate your entire South African single or EP rollout across Drive, Docs, Sheets, Tasks, and Calendar in one confirmed run.
          </p>
        </div>

        <div className="grid sm:grid-cols-2 gap-3">
          <label className="block space-y-1">
            <span className="text-xs text-[#9CA3AF]">Release / Single Title</span>
            <input
              type="text"
              required
              value={releaseTitle}
              onChange={(e) => setReleaseTitle(e.target.value)}
              placeholder="Soweto Midnight Groove"
              className="w-full px-3 py-2 text-xs bg-[#0A0B0E] border border-[#242834] rounded-lg text-[#F4F3EE] focus:outline-none focus:border-[#F2B705]"
            />
          </label>
          <label className="block space-y-1">
            <span className="text-xs text-[#9CA3AF]">Target Drop Date (optional for Calendar)</span>
            <input
              type="date"
              value={releaseDate}
              onChange={(e) => setReleaseDate(e.target.value)}
              className="w-full px-3 py-2 text-xs bg-[#0A0B0E] border border-[#242834] rounded-lg text-[#F4F3EE] focus:outline-none focus:border-[#F2B705]"
            />
          </label>
        </div>

        <div className="grid sm:grid-cols-2 gap-2.5 text-xs text-[#D1D5DB]">
          <div className="bg-[#0A0B0E] border border-[#1E222D] rounded-lg p-3 flex items-start gap-2">
            <FolderGit2 className="w-4 h-4 text-[#F2B705] shrink-0 mt-0.5" />
            <span>Drive Release Kit + 4 subfolders (Masters, Art, Rights, EPK)</span>
          </div>
          <div className="bg-[#0A0B0E] border border-[#1E222D] rounded-lg p-3 flex items-start gap-2">
            <Layers className="w-4 h-4 text-[#F2B705] shrink-0 mt-0.5" />
            <span>SA Split Sheet Doc + Royalty Tracker Sheet (SAMRO/CAPASSO)</span>
          </div>
          <div className="bg-[#0A0B0E] border border-[#1E222D] rounded-lg p-3 flex items-start gap-2">
            <CheckCircle2 className="w-4 h-4 text-[#F2B705] shrink-0 mt-0.5" />
            <span>7-step release checklist pushed straight into Google Tasks</span>
          </div>
          <div className="bg-[#0A0B0E] border border-[#1E222D] rounded-lg p-3 flex items-start gap-2">
            <Zap className="w-4 h-4 text-[#F2B705] shrink-0 mt-0.5" />
            <span>4-milestone Calendar schedule (T-14d, T-7d, T-1d, Drop Day)</span>
          </div>
        </div>

        <button
          type="submit"
          className="px-4 py-2.5 bg-[#F2B705] text-[#0A0B0E] text-xs font-semibold rounded-lg hover:bg-[#e5ad04] inline-flex items-center gap-2 cursor-pointer"
        >
          <Rocket className="w-4 h-4" />
          Launch Full Release Automation
        </button>
      </form>

      <div className="lg:col-span-2 bg-[#12141A] border border-[#242834] rounded-xl p-5 space-y-3 h-fit">
        <div className="flex items-baseline justify-between">
          <h2 className="text-sm font-semibold text-[#F4F3EE]">Session Automations Log</h2>
          <span className="text-xs font-mono text-[#6B7280] tabular-nums">{logs.length} run(s)</span>
        </div>
        {logs.length === 0 ? (
          <p className="text-xs text-[#9CA3AF] leading-relaxed">
            No automations executed in this session yet. Every confirmed automation across Gmail, Drive, Calendar, Docs, Slides, Sheets, Tasks, Meet, Forms, or Chat will appear here.
          </p>
        ) : (
          <div className="divide-y divide-[#1E222D] max-h-80 overflow-y-auto">
            {logs.map((entry) => (
              <div key={entry.id} className="py-2.5 space-y-0.5">
                <div className="flex items-baseline justify-between gap-2">
                  <span className="text-xs font-semibold text-[#F2B705]">{entry.source}</span>
                  <span className="text-[11px] font-mono text-[#6B7280] tabular-nums">{entry.timeLabel}</span>
                </div>
                <p className="text-xs text-[#D1D5DB]">{entry.action}</p>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
