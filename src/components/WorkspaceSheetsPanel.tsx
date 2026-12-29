import React, { useState } from 'react';
import { ExternalLink, Plus, Table2 } from 'lucide-react';
import {
  appendSpreadsheetRow,
  createGoogleSpreadsheet,
  readGoogleSpreadsheetPreview,
  sanitizeExternalResourceUrl,
  type DriveFileItem,
  type SheetSummary,
} from '../utils/workspaceApi';
import { SHEET_TEMPLATES } from '../utils/workspaceAutomations';

export interface SheetConfirmRequest {
  title: string;
  description: string;
  confirmLabel: string;
  onConfirm: () => Promise<void>;
}

interface WorkspaceSheetsPanelProps {
  accessToken: string;
  sheetsFiles: DriveFileItem[];
  loading: boolean;
  onRefresh: () => Promise<void>;
  onConfirm: (req: SheetConfirmRequest) => void;
  onStatus: (msg: string) => void;
  onLogAutomation: (source: string, action: string) => void;
  onError: (err: unknown) => void;
}

export function WorkspaceSheetsPanel({
  accessToken,
  sheetsFiles,
  loading,
  onRefresh,
  onConfirm,
  onStatus,
  onLogAutomation,
  onError,
}: WorkspaceSheetsPanelProps) {
  const [newTitle, setNewTitle] = useState('');
  const [selectedTemplateId, setSelectedTemplateId] = useState<string>('royalty-tracker');
  const [preview, setPreview] = useState<SheetSummary | null>(null);
  const [rowText, setRowText] = useState('');

  const handleOpenPreview = async (sheetId: string) => {
    try {
      setPreview(await readGoogleSpreadsheetPreview(accessToken, sheetId));
    } catch (err) {
      onError(err);
    }
  };

  return (
    <div className="grid lg:grid-cols-5 gap-6">
      <div className="lg:col-span-3 space-y-4">
        <div className="flex items-baseline justify-between">
          <h2 className="text-sm font-semibold text-[#F4F3EE]">Your Google Sheets</h2>
          <span className="text-xs font-mono text-[#6B7280] tabular-nums">{sheetsFiles.length} sheets</span>
        </div>

        {loading ? (
          <div className="space-y-3" aria-label="Loading Google Sheets">
            <div className="h-14 rounded-lg bg-[#161922] border border-[#242834] animate-pulse" />
            <div className="h-14 rounded-lg bg-[#161922] border border-[#242834] animate-pulse" />
          </div>
        ) : sheetsFiles.length === 0 ? (
          <div className="bg-[#12141A] border border-[#242834] rounded-lg p-6 text-center text-xs text-[#9CA3AF]">
            No spreadsheets found yet. Generate an SA Royalty Tracker or Booking Pipeline on the right.
          </div>
        ) : (
          <div className="divide-y divide-[#1E222D] bg-[#12141A] border border-[#242834] rounded-xl overflow-hidden">
            {sheetsFiles.map((item) => {
              const safeLink = sanitizeExternalResourceUrl(item.webViewLink);
              return (
                <div key={item.id} className="p-4 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-[#F4F3EE] truncate">{item.name}</p>
                    <p className="text-xs font-mono text-[#6B7280] tabular-nums">
                      {item.modifiedTime ? new Date(item.modifiedTime).toLocaleDateString() : '—'}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => void handleOpenPreview(item.id)}
                      className="px-2.5 py-1.5 rounded-lg bg-[#161922] border border-[#242834] text-xs text-[#F4F3EE] hover:border-[#F2B705]/60 cursor-pointer"
                    >
                      Inspect
                    </button>
                    {safeLink && (
                      <a
                        href={safeLink}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="p-2 rounded-lg bg-[#161922] border border-[#242834] text-[#A5A9B6] hover:text-[#F2B705]"
                        aria-label={`Open ${item.name} in Google Sheets`}
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {preview && (
          <div className="bg-[#0A0B0E] border border-[#242834] rounded-xl p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-xs font-semibold text-[#F2B705]">{preview.title}</h3>
                <p className="text-[11px] text-[#6B7280]">Tabs: {preview.sheetNames.join(', ') || 'Sheet1'}</p>
              </div>
              <a
                href={sanitizeExternalResourceUrl(preview.editUrl) ?? '#'}
                target="_blank"
                rel="noopener noreferrer"
                className="text-xs text-[#F4F3EE] hover:text-[#F2B705] inline-flex items-center gap-1"
              >
                Edit in Sheets <ExternalLink className="w-3 h-3" />
              </a>
            </div>

            {preview.values.length === 0 ? (
              <p className="text-xs text-[#9CA3AF]">This sheet is currently empty.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <tbody>
                    {preview.values.slice(0, 12).map((row, rIdx) => (
                      <tr key={rIdx} className={rIdx === 0 ? 'border-b border-[#242834] text-[#F2B705] font-semibold' : 'border-b border-[#1E222D] text-[#D1D5DB]'}>
                        {row.map((cell, cIdx) => (
                          <td key={cIdx} className="py-1.5 pr-3 whitespace-nowrap font-mono tabular-nums">
                            {cell}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            <form
              className="flex flex-col sm:flex-row gap-2 pt-1"
              onSubmit={(e) => {
                e.preventDefault();
                const cells = rowText.split(',').map((c) => c.trim());
                if (cells.length === 0 || !cells[0]) return;
                onConfirm({
                  title: 'Append row to Google Sheet?',
                  description: `Add [${cells.join(' | ')}] to "${preview.title}".`,
                  confirmLabel: 'Append Row',
                  onConfirm: async () => {
                    await appendSpreadsheetRow(accessToken, preview.spreadsheetId, cells);
                    setRowText('');
                    onStatus(`Appended row to "${preview.title}".`);
                    onLogAutomation('Sheets', `Appended row to ${preview.title}`);
                    await handleOpenPreview(preview.spreadsheetId);
                  },
                });
              }}
            >
              <input
                type="text"
                value={rowText}
                onChange={(e) => setRowText(e.target.value)}
                placeholder="Comma-separated row (e.g. 2026-12-26, Orlando Dusk, SAMRO, 50%, 1450, Paid)"
                className="flex-1 px-3 py-2 text-xs bg-[#12141A] border border-[#242834] rounded-lg text-[#F4F3EE] focus:outline-none focus:border-[#F2B705]"
              />
              <button
                type="submit"
                className="px-3.5 py-2 bg-[#F2B705] text-[#0A0B0E] text-xs font-semibold rounded-lg hover:bg-[#e5ad04] inline-flex items-center gap-1.5 cursor-pointer shrink-0"
              >
                <Plus className="w-3.5 h-3.5" /> Add Row
              </button>
            </form>
          </div>
        )}
      </div>

      <form
        className="lg:col-span-2 bg-[#12141A] border border-[#242834] rounded-xl p-5 space-y-3.5 h-fit"
        onSubmit={(e) => {
          e.preventDefault();
          const tpl = SHEET_TEMPLATES.find((t) => t.id === selectedTemplateId);
          const title = newTitle.trim() || tpl?.defaultTitle || 'SA Creator Tracker';
          onConfirm({
            title: 'Create Google Spreadsheet?',
            description: `Create "${title}"${tpl ? ` pre-formatted with ${tpl.headers.length} ${tpl.label} columns` : ''}.`,
            confirmLabel: 'Create Sheet',
            onConfirm: async () => {
              const created = await createGoogleSpreadsheet(accessToken, title, tpl?.headers);
              setNewTitle('');
              onStatus(`Created sheet "${created.title}".`);
              onLogAutomation('Sheets', `Created ${tpl?.label || 'custom sheet'}: ${created.title}`);
              await onRefresh();
            },
          });
        }}
      >
        <div className="flex items-center gap-2">
          <Table2 className="w-4 h-4 text-[#F2B705]" />
          <h2 className="text-sm font-semibold text-[#F4F3EE]">Template Automation</h2>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {SHEET_TEMPLATES.map((tpl) => (
            <button
              key={tpl.id}
              type="button"
              onClick={() => {
                setSelectedTemplateId(tpl.id);
                setNewTitle(tpl.defaultTitle);
              }}
              className={`px-2.5 py-1.5 rounded-lg text-[11px] font-medium border cursor-pointer ${
                selectedTemplateId === tpl.id
                  ? 'bg-[#F2B705]/15 border-[#F2B705] text-[#F2B705]'
                  : 'bg-[#0A0B0E] border-[#242834] text-[#9CA3AF] hover:text-[#F4F3EE]'
              }`}
            >
              {tpl.label}
            </button>
          ))}
        </div>
        <label className="block space-y-1">
          <span className="text-xs text-[#9CA3AF]">Spreadsheet Title</span>
          <input
            type="text"
            value={newTitle}
            onChange={(e) => setNewTitle(e.target.value)}
            placeholder="SA Release & Royalty Tracker"
            className="w-full px-3 py-2 text-xs bg-[#0A0B0E] border border-[#242834] rounded-lg text-[#F4F3EE] focus:outline-none focus:border-[#F2B705]"
          />
        </label>
        <p className="text-[11px] text-[#6B7280] leading-relaxed">
          Headers: {SHEET_TEMPLATES.find((t) => t.id === selectedTemplateId)?.headers.join(' · ')}
        </p>
        <button
          type="submit"
          className="w-full py-2 px-3 bg-[#F2B705] text-[#0A0B0E] text-xs font-semibold rounded-lg hover:bg-[#e5ad04] inline-flex items-center justify-center gap-1.5 cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
          Generate Tracker Sheet
        </button>
      </form>
    </div>
  );
}
