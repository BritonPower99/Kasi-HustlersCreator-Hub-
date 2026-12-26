import React, { useMemo, useState } from 'react';
import { Plus, Search } from 'lucide-react';
import { SEED_ARTIST_PROFILES } from '../data/seedCatalog';
import {
  filterCreatorTools,
  getToolCategoryCounts,
  parseTagList,
  validateCreatorToolInput,
  type CreatorToolItem,
  type ToolCategory,
  type ToolQuestionItem,
  type ToolSortMode,
} from '../utils/studioLogic';
import { CreatorToolCard } from './CreatorToolCard';

interface CreatorWorkspaceSectionProps {
  tools: CreatorToolItem[];
  questionsByTool: Record<string, ToolQuestionItem[]>;
  trackTitles: string[];
  initialSearchQuery?: string;
  userName: string;
  isSignedIn: boolean;
  onAddTool: (
    tool: Omit<CreatorToolItem, 'id' | 'savesCount' | 'createdAtLabel'>,
  ) => Promise<void>;
  onSaveTool: (toolId: string) => void;
  onAskQuestion: (toolId: string, question: string) => Promise<void>;
  onAnswerQuestion: (toolId: string, questionId: string, answer: string) => Promise<void>;
  onOpenArtistProfile: (artistNameOrId: string) => void;
}

export function CreatorWorkspaceSection({
  tools,
  questionsByTool,
  trackTitles,
  initialSearchQuery = '',
  userName,
  isSignedIn,
  onAddTool,
  onSaveTool,
  onAskQuestion,
  onAnswerQuestion,
  onOpenArtistProfile,
}: CreatorWorkspaceSectionProps) {
  const [categoryFilter, setCategoryFilter] = useState<ToolCategory | 'all'>('all');
  const [artistFilter, setArtistFilter] = useState<string>('All Artists');
  const [sortBy, setSortBy] = useState<ToolSortMode>('newest');
  const [selectedTag, setSelectedTag] = useState<string>('');
  const [query, setQuery] = useState(initialSearchQuery);
  const [showAddForm, setShowAddForm] = useState(false);

  const [name, setName] = useState('');
  const [category, setCategory] = useState<ToolCategory>('plugin');
  const [trackTitle, setTrackTitle] = useState(trackTitles[0] || 'Orlando Towers Dusk');
  const [resourceUrl, setResourceUrl] = useState('');
  const [priceLabel, setPriceLabel] = useState('');
  const [tagsRaw, setTagsRaw] = useState('');
  const [description, setDescription] = useState('');
  const [formError, setFormError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const categoryCounts = useMemo(() => getToolCategoryCounts(tools), [tools]);

  const artistOptions = useMemo(() => {
    const names = Array.from(new Set(tools.map((t) => t.authorName)));
    return ['All Artists', ...names.sort((a, b) => a.localeCompare(b))];
  }, [tools]);

  const questionCounts = useMemo(() => {
    const map: Record<string, number> = {};
    for (const tool of tools) {
      map[tool.id] = questionsByTool[tool.id]?.length ?? 0;
    }
    return map;
  }, [tools, questionsByTool]);

  const allTags = useMemo(() => {
    const counts = new Map<string, number>();
    tools.forEach((t) =>
      t.tags.forEach((tag) => counts.set(tag, (counts.get(tag) ?? 0) + 1)),
    );
    return Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 10)
      .map(([tag]) => tag);
  }, [tools]);

  const filteredTools = filterCreatorTools(tools, {
    category: categoryFilter,
    authorName: artistFilter,
    query,
    tag: selectedTag,
    sortBy,
    questionCounts,
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    const parsedTags = parseTagList(tagsRaw);
    const validation = validateCreatorToolInput({
      name,
      category,
      trackTitle,
      description,
      resourceUrl,
      tags: parsedTags,
    });

    if (!validation.valid) {
      setFormError(validation.error || 'Please verify all required gear fields.');
      return;
    }

    setIsSubmitting(true);
    try {
      await onAddTool({
        authorId: 'current-user',
        authorName: userName || 'Independent Creator',
        name: name.trim(),
        category,
        trackTitle: trackTitle.trim(),
        description: description.trim(),
        resourceUrl: resourceUrl.trim(),
        priceLabel: priceLabel.trim() || 'Free / Standard',
        tags: parsedTags,
      });
      setName('');
      setResourceUrl('');
      setPriceLabel('');
      setTagsRaw('');
      setDescription('');
      setShowAddForm(false);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Could not save gear item.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-[#1E222D] pb-6">
        <div className="space-y-1.5">
          <p className="text-xs font-medium text-[#F2B705]">
            Creator Toolkit &amp; Resource Discovery
          </p>
          <h1 className="font-display text-3xl font-bold text-[#F4F3EE]">
            Plugins, Instruments, DAWs &amp; Software
          </h1>
          <p className="text-sm text-[#9CA3AF] max-w-2xl">
            Explore the exact production setups behind original South African tracks, ask artists
            questions about their signal chains, and discover new resources by category or tag.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowAddForm((v) => !v)}
          className="px-4 py-2.5 text-xs font-semibold bg-[#F2B705] text-[#0A0B0E] rounded-lg hover:bg-[#e5ad04] transition-colors flex items-center gap-2 whitespace-nowrap shrink-0 self-start md:self-auto cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          {showAddForm ? 'Close Form' : 'Tag Toolkit Resource'}
        </button>
      </div>

      {/* Add Gear / DAW / Plugin / Sample Pack Form */}
      {showAddForm && (
        <form
          onSubmit={handleSubmit}
          className="bg-[#12141A] border border-[#2C3242] rounded-2xl p-6 space-y-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-base font-semibold text-[#F4F3EE]">
              Add Production Tool to Creator Workspace
            </h2>
            {!isSignedIn && (
              <span className="text-xs text-[#9CA3AF]">
                Saves to live session — sign in with Google to persist to your public stack.
              </span>
            )}
          </div>

          {formError && (
            <div
              role="alert"
              className="p-3 rounded-lg bg-[#E11D48]/15 border border-[#E11D48]/40 text-xs text-[#FDA4AF]"
            >
              {formError}
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label htmlFor="gear-name" className="block text-xs font-medium text-[#D1D5DB] mb-1.5">
                Resource Name
              </label>
              <input
                id="gear-name"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g., FL Studio 24 or FabFilter Pro-Q 3"
                className="w-full px-3 py-2 bg-[#0A0B0E] border border-[#242834] rounded-lg text-sm text-[#F4F3EE] focus:border-[#F2B705] outline-none"
              />
            </div>

            <div>
              <label htmlFor="gear-category" className="block text-xs font-medium text-[#D1D5DB] mb-1.5">
                Category
              </label>
              <select
                id="gear-category"
                value={category}
                onChange={(e) => setCategory(e.target.value as ToolCategory)}
                className="w-full px-3 py-2 bg-[#0A0B0E] border border-[#242834] rounded-lg text-sm text-[#F4F3EE] focus:border-[#F2B705] outline-none"
              >
                <option value="plugin">Audio Plugin / VST</option>
                <option value="instrument">Instrument (Keys, Guitar, Brass...)</option>
                <option value="daw">DAW (Digital Audio Workstation)</option>
                <option value="hardware">Hardware Gear</option>
                <option value="sample_pack">Sample Pack &amp; Stems</option>
                <option value="software">Utility / Mastering Software</option>
              </select>
            </div>

            <div>
              <label htmlFor="gear-track" className="block text-xs font-medium text-[#D1D5DB] mb-1.5">
                Original Track Produced
              </label>
              <input
                id="gear-track"
                list="track-title-suggestions"
                value={trackTitle}
                onChange={(e) => setTrackTitle(e.target.value)}
                placeholder="Track title"
                className="w-full px-3 py-2 bg-[#0A0B0E] border border-[#242834] rounded-lg text-sm text-[#F4F3EE] focus:border-[#F2B705] outline-none"
              />
              <datalist id="track-title-suggestions">
                {trackTitles.map((t) => (
                  <option key={t} value={t} />
                ))}
              </datalist>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="md:col-span-2">
              <label htmlFor="gear-url" className="block text-xs font-medium text-[#D1D5DB] mb-1.5">
                Direct Resource Link (https://)
              </label>
              <input
                id="gear-url"
                type="url"
                value={resourceUrl}
                onChange={(e) => setResourceUrl(e.target.value)}
                placeholder="https://manufacturer.example/product"
                className="w-full px-3 py-2 bg-[#0A0B0E] border border-[#242834] rounded-lg text-sm text-[#F4F3EE] focus:border-[#F2B705] outline-none"
              />
            </div>

            <div>
              <label htmlFor="gear-price" className="block text-xs font-medium text-[#D1D5DB] mb-1.5">
                Price / License (ZAR or Free)
              </label>
              <input
                id="gear-price"
                type="text"
                value={priceLabel}
                onChange={(e) => setPriceLabel(e.target.value)}
                placeholder="e.g., Free or R 2,400"
                className="w-full px-3 py-2 bg-[#0A0B0E] border border-[#242834] rounded-lg text-sm text-[#F4F3EE] focus:border-[#F2B705] outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="md:col-span-2">
              <label htmlFor="gear-description" className="block text-xs font-medium text-[#D1D5DB] mb-1.5">
                How did you use this on the track?
              </label>
              <textarea
                id="gear-description"
                rows={2}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Describe signal chain, preset tweak, microphone placement, or mixing tip..."
                className="w-full px-3 py-2 bg-[#0A0B0E] border border-[#242834] rounded-lg text-sm text-[#F4F3EE] focus:border-[#F2B705] outline-none"
              />
            </div>

            <div>
              <label htmlFor="gear-tags" className="block text-xs font-medium text-[#D1D5DB] mb-1.5">
                Tags (comma-separated)
              </label>
              <input
                id="gear-tags"
                type="text"
                value={tagsRaw}
                onChange={(e) => setTagsRaw(e.target.value)}
                placeholder="daw, log-drum, mixing"
                className="w-full px-3 py-2 bg-[#0A0B0E] border border-[#242834] rounded-lg text-sm text-[#F4F3EE] focus:border-[#F2B705] outline-none"
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              className="px-4 py-2 text-xs font-medium text-[#9CA3AF] hover:text-[#F4F3EE] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="px-5 py-2 text-xs font-semibold bg-[#F2B705] text-[#0A0B0E] rounded-lg hover:bg-[#e5ad04] transition-colors disabled:opacity-60 cursor-pointer"
            >
              {isSubmitting ? 'Saving...' : 'Share Resource'}
            </button>
          </div>
        </form>
      )}

      {/* Browse Artist Profile Workspaces */}
      <section aria-label="Artist Creator Workspaces" className="space-y-3">
        <div className="flex items-center justify-between gap-4">
          <h2 className="text-xs font-semibold tracking-wide text-[#9CA3AF]">
            Browse by Artist Profile Workspace
          </h2>
          <button
            type="button"
            onClick={() => onOpenArtistProfile(SEED_ARTIST_PROFILES[0].id)}
            className="text-xs font-medium text-[#F2B705] hover:underline cursor-pointer"
          >
            Open Artist Profiles →
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3">
          {SEED_ARTIST_PROFILES.map((profile) => {
            const gearCount = tools.filter(
              (t) =>
                t.authorId === profile.id ||
                t.authorName.toLowerCase() === profile.name.toLowerCase(),
            ).length;
            return (
              <button
                key={profile.id}
                type="button"
                onClick={() => onOpenArtistProfile(profile.id)}
                className="text-left bg-[#12141A] border border-[#242834] hover:border-[#F2B705]/60 rounded-xl px-4 py-3 flex items-center justify-between gap-3 transition-colors cursor-pointer"
              >
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-[#F4F3EE] truncate">
                    {profile.name}
                  </p>
                  <p className="text-xs text-[#9CA3AF] truncate mt-0.5">
                    {profile.city} <span aria-hidden="true">·</span> {profile.primaryDaw}
                  </p>
                </div>
                <span className="font-mono text-xs text-[#F2B705] whitespace-nowrap shrink-0 tabular-nums">
                  {gearCount} {gearCount === 1 ? 'tool' : 'tools'} →
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Discovery Filters, Artist Selector, Sort & Tag Strip */}
      <div className="space-y-4">
        <div className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center gap-1.5 bg-[#12141A] p-1 rounded-lg border border-[#242834] w-full lg:w-fit">
            {(
              [
                { id: 'all', label: 'All Toolkit' },
                { id: 'plugin', label: 'Plugins' },
                { id: 'instrument', label: 'Instruments' },
                { id: 'daw', label: 'DAWs' },
                { id: 'hardware', label: 'Hardware' },
                { id: 'sample_pack', label: 'Sample Packs' },
                { id: 'software', label: 'Software' },
              ] as Array<{ id: ToolCategory | 'all'; label: string }>
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setCategoryFilter(tab.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 tabular-nums cursor-pointer ${
                  categoryFilter === tab.id
                    ? 'bg-[#F2B705] text-[#0A0B0E] font-semibold'
                    : 'text-[#9CA3AF] hover:text-[#F4F3EE]'
                }`}
              >
                {tab.label} ({categoryCounts[tab.id]})
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <select
              aria-label="Filter tools by artist"
              value={artistFilter}
              onChange={(e) => setArtistFilter(e.target.value)}
              className="px-3 py-2 bg-[#12141A] border border-[#242834] rounded-lg text-xs text-[#F4F3EE] focus:border-[#F2B705] outline-none"
            >
              {artistOptions.map((artistName) => (
                <option key={artistName} value={artistName}>
                  {artistName}
                </option>
              ))}
            </select>

            <select
              aria-label="Sort production tools"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as ToolSortMode)}
              className="px-3 py-2 bg-[#12141A] border border-[#242834] rounded-lg text-xs text-[#F4F3EE] focus:border-[#F2B705] outline-none"
            >
              <option value="newest">Newest Shared</option>
              <option value="most_saved">Most Saved</option>
              <option value="most_discussed">Most Discussed</option>
            </select>

            <div className="relative flex-1 sm:w-64">
              <Search className="w-4 h-4 text-[#9CA3AF] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                aria-label="Search creator gear, DAWs, plugins, and tracks"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search DAWs, plugins, tracks..."
                className="w-full pl-9 pr-3 py-2 bg-[#12141A] border border-[#242834] rounded-lg text-xs text-[#F4F3EE] focus:border-[#F2B705] outline-none"
              />
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="text-[#9CA3AF]">Discover by tag:</span>
          <button
            type="button"
            onClick={() => setSelectedTag('')}
            className={`px-2.5 py-1 rounded border transition-colors cursor-pointer ${
              selectedTag === ''
                ? 'border-[#F2B705] text-[#F2B705] bg-[#F2B705]/10'
                : 'border-[#242834] text-[#9CA3AF] hover:text-[#F4F3EE]'
            }`}
          >
            All Tags
          </button>
          {allTags.map((tag) => (
            <button
              key={tag}
              type="button"
              onClick={() => setSelectedTag(selectedTag === tag ? '' : tag)}
              className={`px-2.5 py-1 rounded border font-mono transition-colors cursor-pointer ${
                selectedTag === tag
                  ? 'border-[#F2B705] text-[#F2B705] bg-[#F2B705]/10'
                  : 'border-[#242834] text-[#9CA3AF] hover:text-[#F4F3EE]'
              }`}
            >
              #{tag}
            </button>
          ))}
        </div>
      </div>

      {/* Tool Discovery Grid */}
      {filteredTools.length === 0 ? (
        <div className="bg-[#12141A] border border-[#242834] rounded-2xl p-10 text-center space-y-3">
          <p className="text-base font-semibold text-[#F4F3EE]">
            No production tools match your current filter
          </p>
          <p className="text-sm text-[#9CA3AF]">
            Reset filters or list a new DAW, plugin, interface, or sample pack from your workspace.
          </p>
          <button
            type="button"
            onClick={() => {
              setCategoryFilter('all');
              setArtistFilter('All Artists');
              setSelectedTag('');
              setQuery('');
              setSortBy('newest');
            }}
            className="px-4 py-2 text-xs font-semibold bg-[#1B1F29] border border-[#2C3242] text-[#F4F3EE] rounded-lg cursor-pointer"
          >
            Show All Production Tools
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5 items-start">
          {filteredTools.map((tool) => (
            <CreatorToolCard
              key={tool.id}
              tool={tool}
              questions={questionsByTool[tool.id] ?? []}
              onOpenArtistProfile={onOpenArtistProfile}
              onSaveTool={onSaveTool}
              onAskQuestion={onAskQuestion}
              onAnswerQuestion={onAnswerQuestion}
              onFilterTag={(tag) => setSelectedTag(selectedTag === tag ? '' : tag)}
            />
          ))}
        </div>
      )}
    </div>
  );
}
