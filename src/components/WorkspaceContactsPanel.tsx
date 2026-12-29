import React, { useState } from 'react';
import {
  CheckSquare,
  FolderPlus,
  Mail,
  Plus,
  Search,
  Table2,
  Trash2,
  Users,
} from 'lucide-react';
import {
  appendSpreadsheetRow,
  createContactGroup,
  createGoogleContact,
  createGoogleSpreadsheet,
  createTask,
  deleteGoogleContact,
  listTaskLists,
  searchGoogleContacts,
  type ContactGroupItem,
  type GoogleContactItem,
} from '../utils/workspaceApi';
import {
  classifyIndustryContactRole,
  CONTACT_GROUP_KIT,
} from '../utils/workspaceAutomations';

interface ConfirmRequest {
  title: string;
  description: string;
  confirmLabel: string;
  destructive?: boolean;
  onConfirm: () => Promise<void>;
}

interface WorkspaceContactsPanelProps {
  accessToken: string;
  contacts: GoogleContactItem[];
  otherContacts: GoogleContactItem[];
  groups: ContactGroupItem[];
  loading: boolean;
  onRefresh: () => Promise<void>;
  onConfirm: (req: ConfirmRequest) => void;
  onStatus: (msg: string) => void;
  onLogAutomation: (source: string, action: string) => void;
  onError: (err: unknown) => void;
  onComposeEmail: (email: string, name: string) => void;
}

export function WorkspaceContactsPanel({
  accessToken,
  contacts,
  otherContacts,
  groups,
  loading,
  onRefresh,
  onConfirm,
  onStatus,
  onLogAutomation,
  onError,
  onComposeEmail,
}: WorkspaceContactsPanelProps) {
  const [sourceView, setSourceView] = useState<'saved' | 'other'>('saved');
  const [query, setQuery] = useState('');
  const [searchResults, setSearchResults] = useState<GoogleContactItem[] | null>(null);

  const [givenName, setGivenName] = useState('');
  const [familyName, setFamilyName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [organization, setOrganization] = useState('');
  const [note, setNote] = useState('');

  const displayedList = searchResults ?? (sourceView === 'saved' ? contacts : otherContacts);

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!query.trim()) {
      setSearchResults(null);
      return;
    }
    try {
      setSearchResults(await searchGoogleContacts(accessToken, query));
    } catch (err) {
      onError(err);
    }
  };

  return (
    <div className="grid lg:grid-cols-5 gap-6">
      <div className="lg:col-span-3 space-y-4">
        {/* Controls */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex rounded-lg border border-[#242834] overflow-hidden text-xs">
            <button
              type="button"
              onClick={() => {
                setSearchResults(null);
                setSourceView('saved');
              }}
              className={`px-3 py-1.5 cursor-pointer ${
                sourceView === 'saved' && !searchResults
                  ? 'bg-[#F2B705] text-[#0A0B0E] font-semibold'
                  : 'bg-[#12141A] text-[#9CA3AF]'
              }`}
            >
              My Contacts ({contacts.length})
            </button>
            <button
              type="button"
              onClick={() => {
                setSearchResults(null);
                setSourceView('other');
              }}
              className={`px-3 py-1.5 cursor-pointer ${
                sourceView === 'other' && !searchResults
                  ? 'bg-[#F2B705] text-[#0A0B0E] font-semibold'
                  : 'bg-[#12141A] text-[#9CA3AF]'
              }`}
            >
              Other Contacts ({otherContacts.length})
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() =>
                onConfirm({
                  title: 'Create 4 Industry Contact Groups?',
                  description: `Create organized labels in Google Contacts: ${CONTACT_GROUP_KIT.join(', ')}.`,
                  confirmLabel: 'Create Groups',
                  onConfirm: async () => {
                    const existingNames = new Set(groups.map((g) => g.name.toLowerCase()));
                    let added = 0;
                    for (const name of CONTACT_GROUP_KIT) {
                      if (!existingNames.has(name.toLowerCase())) {
                        await createContactGroup(accessToken, name);
                        added += 1;
                      }
                    }
                    onLogAutomation('Contacts', `Created ${added} industry contact group(s)`);
                    onStatus(added > 0 ? `Created ${added} contact group(s).` : 'All 4 industry groups already exist.');
                    await onRefresh();
                  },
                })
              }
              className="px-2.5 py-1.5 rounded-lg bg-[#161922] border border-[#242834] text-[11px] text-[#F4F3EE] hover:border-[#F2B705]/60 inline-flex items-center gap-1 cursor-pointer"
            >
              <FolderPlus className="w-3.5 h-3.5 text-[#F2B705]" /> Group Kit
            </button>

            <button
              type="button"
              disabled={contacts.length === 0}
              onClick={() =>
                onConfirm({
                  title: 'Export contacts roster to Google Sheets?',
                  description: `Create a new spreadsheet populated with ${contacts.length} contact(s) including suggested industry roles.`,
                  confirmLabel: 'Export to Sheet',
                  onConfirm: async () => {
                    const sheet = await createGoogleSpreadsheet(
                      accessToken,
                      'Industry Contacts Roster',
                      ['Name', 'Email', 'Phone', 'Organization', 'Suggested Role'],
                    );
                    for (const c of contacts.slice(0, 30)) {
                      await appendSpreadsheetRow(accessToken, sheet.spreadsheetId, [
                        c.displayName,
                        c.email,
                        c.phone,
                        c.organization,
                        classifyIndustryContactRole(c),
                      ]);
                    }
                    onLogAutomation('Contacts → Sheets', `Exported ${Math.min(30, contacts.length)} contact(s)`);
                    onStatus(`Exported contacts to "${sheet.title}".`);
                  },
                })
              }
              className="px-2.5 py-1.5 rounded-lg bg-[#F2B705]/15 border border-[#F2B705]/50 text-[11px] text-[#F2B705] font-semibold inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
            >
              <Table2 className="w-3.5 h-3.5" /> Export Sheet
            </button>
          </div>
        </div>

        <form onSubmit={(e) => void handleSearch(e)} className="flex gap-2">
          <div className="relative flex-1">
            <Search className="w-3.5 h-3.5 text-[#6B7280] absolute left-3 top-2.5" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search contacts by name, email, or venue..."
              className="w-full pl-8 pr-3 py-2 text-xs bg-[#12141A] border border-[#242834] rounded-lg text-[#F4F3EE] focus:outline-none focus:border-[#F2B705]"
            />
          </div>
          <button type="submit" className="px-3 py-2 bg-[#161922] border border-[#242834] text-xs text-[#F4F3EE] rounded-lg cursor-pointer">
            Search
          </button>
          {searchResults && (
            <button
              type="button"
              onClick={() => {
                setQuery('');
                setSearchResults(null);
              }}
              className="px-2.5 py-2 text-xs text-[#9CA3AF] hover:text-[#F4F3EE] cursor-pointer"
            >
              Clear
            </button>
          )}
        </form>

        {groups.length > 0 && (
          <p className="text-[11px] text-[#6B7280]">
            Groups: {groups.slice(0, 8).map((g) => g.name).join(' · ')}
          </p>
        )}

        {loading ? (
          <div className="space-y-3" aria-label="Loading Google Contacts">
            <div className="h-16 rounded-lg bg-[#161922] border border-[#242834] animate-pulse" />
            <div className="h-16 rounded-lg bg-[#161922] border border-[#242834] animate-pulse" />
          </div>
        ) : displayedList.length === 0 ? (
          <div className="bg-[#12141A] border border-[#242834] rounded-lg p-6 text-center text-xs text-[#9CA3AF]">
            No contacts found in this view.
          </div>
        ) : (
          <div className="divide-y divide-[#1E222D] bg-[#12141A] border border-[#242834] rounded-xl overflow-hidden">
            {displayedList.map((c) => {
              const role = classifyIndustryContactRole(c);
              return (
                <div key={c.resourceName || `${c.displayName}-${c.email}`} className="p-4 flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex flex-wrap items-baseline gap-2">
                      <p className="text-sm font-medium text-[#F4F3EE]">{c.displayName}</p>
                      <span className="text-[11px] font-mono text-[#F2B705]">{role}</span>
                    </div>
                    {c.organization && <p className="text-xs text-[#D1D5DB]">{c.organization}</p>}
                    <p className="text-xs text-[#9CA3AF] font-mono">
                      {[c.email, c.phone].filter(Boolean).join(' · ') || 'No email or phone saved'}
                    </p>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    {c.email && (
                      <button
                        type="button"
                        onClick={() => onComposeEmail(c.email, c.displayName)}
                        className="px-2 py-1.5 rounded-lg bg-[#0A0B0E] border border-[#242834] text-[11px] text-[#F2B705] hover:border-[#F2B705] inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Mail className="w-3 h-3" /> Email
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() =>
                        onConfirm({
                          title: 'Create follow-up task?',
                          description: `Add "Follow up with ${c.displayName}" to your Google Tasks list.`,
                          confirmLabel: 'Create Task',
                          onConfirm: async () => {
                            const lists = await listTaskLists(accessToken);
                            if (!lists[0]) throw new Error('No Google Task list found.');
                            await createTask(accessToken, lists[0].id, {
                              title: `Follow up with ${c.displayName}`,
                              notes: [c.email, c.phone, c.organization].filter(Boolean).join(' · '),
                            });
                            onLogAutomation('Contacts → Tasks', `Added follow-up for ${c.displayName}`);
                            onStatus(`Added follow-up task for ${c.displayName}.`);
                          },
                        })
                      }
                      className="px-2 py-1.5 rounded-lg bg-[#0A0B0E] border border-[#242834] text-[11px] text-[#A5A9B6] hover:text-[#F4F3EE] inline-flex items-center gap-1 cursor-pointer"
                    >
                      <CheckSquare className="w-3 h-3" /> Task
                    </button>
                    {sourceView === 'saved' && !searchResults && c.resourceName.startsWith('people/') && (
                      <button
                        type="button"
                        onClick={() =>
                          onConfirm({
                            title: 'Delete Google Contact?',
                            description: `Permanently delete "${c.displayName}" from Google Contacts.`,
                            confirmLabel: 'Delete',
                            destructive: true,
                            onConfirm: async () => {
                              await deleteGoogleContact(accessToken, c.resourceName);
                              onLogAutomation('Contacts', `Deleted "${c.displayName}"`);
                              onStatus(`Deleted "${c.displayName}".`);
                              await onRefresh();
                            },
                          })
                        }
                        className="p-1.5 rounded-lg bg-[#0A0B0E] border border-[#242834] text-[#9CA3AF] hover:text-[#FB7185] cursor-pointer"
                        aria-label={`Delete ${c.displayName}`}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Create Contact Form */}
      <form
        className="lg:col-span-2 bg-[#12141A] border border-[#242834] rounded-xl p-5 space-y-3 h-fit"
        onSubmit={(e) => {
          e.preventDefault();
          if (!givenName.trim()) return;
          const fullName = `${givenName.trim()} ${familyName.trim()}`.trim();
          onConfirm({
            title: 'Save new Google Contact?',
            description: `Add "${fullName}"${email.trim() ? ` (${email.trim()})` : ''} to your Google Contacts.`,
            confirmLabel: 'Save Contact',
            onConfirm: async () => {
              await createGoogleContact(accessToken, {
                givenName,
                familyName,
                email,
                phone,
                organization,
                note,
              });
              setGivenName('');
              setFamilyName('');
              setEmail('');
              setPhone('');
              setOrganization('');
              setNote('');
              onLogAutomation('Contacts', `Added "${fullName}"`);
              onStatus(`Saved "${fullName}" to Google Contacts.`);
              await onRefresh();
            },
          });
        }}
      >
        <div className="flex items-center gap-2">
          <Users className="w-4 h-4 text-[#F2B705]" />
          <h2 className="text-sm font-semibold text-[#F4F3EE]">Add Industry Contact</h2>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <input type="text" required value={givenName} onChange={(e) => setGivenName(e.target.value)} placeholder="First name" className="px-3 py-2 text-xs bg-[#0A0B0E] border border-[#242834] rounded-lg text-[#F4F3EE]" />
          <input type="text" value={familyName} onChange={(e) => setFamilyName(e.target.value)} placeholder="Last name" className="px-3 py-2 text-xs bg-[#0A0B0E] border border-[#242834] rounded-lg text-[#F4F3EE]" />
        </div>
        <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Email address" className="w-full px-3 py-2 text-xs bg-[#0A0B0E] border border-[#242834] rounded-lg text-[#F4F3EE]" />
        <input type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="Phone / WhatsApp (+27...)" className="w-full px-3 py-2 text-xs bg-[#0A0B0E] border border-[#242834] rounded-lg text-[#F4F3EE]" />
        <input type="text" value={organization} onChange={(e) => setOrganization(e.target.value)} placeholder="Role / Venue / Label (e.g. Soweto Theatre)" className="w-full px-3 py-2 text-xs bg-[#0A0B0E] border border-[#242834] rounded-lg text-[#F4F3EE]" />
        <textarea rows={2} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Notes (booking fee, genre focus...)" className="w-full px-3 py-2 text-xs bg-[#0A0B0E] border border-[#242834] rounded-lg text-[#F4F3EE] resize-none" />
        <button type="submit" className="w-full py-2 px-3 bg-[#F2B705] text-[#0A0B0E] text-xs font-semibold rounded-lg hover:bg-[#e5ad04] inline-flex items-center justify-center gap-1.5 cursor-pointer">
          <Plus className="w-3.5 h-3.5" /> Save Contact
        </button>
      </form>
    </div>
  );
}
