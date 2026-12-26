import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  Disc3,
  Heart,
  MapPin,
  Pause,
  Play,
  Plus,
  SlidersHorizontal,
} from 'lucide-react';
import {
  SEED_ARTIST_PROFILES,
  type ArtistProfile,
  type CatalogTrack,
} from '../data/seedCatalog';
import {
  filterCreatorTools,
  getToolCategoryCounts,
  getToolCategoryLabel,
  getToolsForTrack,
  parseTagList,
  validateCreatorToolInput,
  type CreatorToolItem,
  type DailyUpdateItem,
  type ToolCategory,
  type ToolQuestionItem,
} from '../utils/studioLogic';
import { CreatorToolCard } from './CreatorToolCard';

interface ArtistProfileSectionProps {
  artistId: string;
  tracks: CatalogTrack[];
  dailyUpdates: DailyUpdateItem[];
  tools: CreatorToolItem[];
  questionsByTool: Record<string, ToolQuestionItem[]>;
  currentTrackId: string | null;
  isPlaying: boolean;
  userName: string;
  isSignedIn: boolean;
  onSelectArtist: (artistId: string) => void;
  onBack: () => void;
  onPlayTrack: (track: CatalogTrack) => void;
  onAddTool: (
    tool: Omit<CreatorToolItem, 'id' | 'savesCount' | 'createdAtLabel'>,
  ) => Promise<void>;
  onSaveTool: (toolId: string) => void;
  onAskQuestion: (toolId: string, question: string) => Promise<void>;
  onAnswerQuestion: (toolId: string, questionId: string, answer: string) => Promise<void>;
  onDiscoverAllGear: () => void;
}

type ProfileTab = 'workspace' | 'tracks' | 'updates';

export function ArtistProfileSection({
  artistId,
  tracks,
  dailyUpdates,
  tools,
  questionsByTool,
  currentTrackId,
  isPlaying,
  userName,
  isSignedIn,
  onSelectArtist,
  onBack,
  onPlayTrack,
  onAddTool,
  onSaveTool,
  onAskQuestion,
  onAnswerQuestion,
  onDiscoverAllGear,
}: ArtistProfileSectionProps) {
  const artist: ArtistProfile =
    SEED_ARTIST_PROFILES.find((a) => a.id === artistId) || SEED_ARTIST_PROFILES[0];

  const [activeTab, setActiveTab] = useState<ProfileTab>('workspace');
  const [categoryFilter, setCategoryFilter] = useState<ToolCategory | 'all'>('all');
  const [showAddForm, setShowAddForm] = useState(false);

  const artistTracks = useMemo(
    () =>
      tracks.filter(
        (t) =>
          t.artistName.toLowerCase() === artist.name.toLowerCase() ||
          t.handle.toLowerCase() === artist.handle.toLowerCase(),
      ),
    [tracks, artist],
  );

  const artistTools = useMemo(
    () =>
      tools.filter(
        (tool) =>
          tool.authorId === artist.id ||
          tool.authorName.toLowerCase() === artist.name.toLowerCase(),
      ),
    [tools, artist],
  );

  const artistUpdates = useMemo(
    () =>
      dailyUpdates.filter(
        (post) =>
          post.authorName.toLowerCase() === artist.name.toLowerCase() ||
          post.authorHandle.toLowerCase() === artist.handle.toLowerCase(),
      ),
    [dailyUpdates, artist],
  );

  const categoryCounts = useMemo(() => getToolCategoryCounts(artistTools), [artistTools]);

  const visibleTools = filterCreatorTools(artistTools, {
    category: categoryFilter,
  });

  const totalQuestions = artistTools.reduce(
    (sum, tool) => sum + (questionsByTool[tool.id]?.length ?? 0),
    0,
  );

  const [name, setName] = useState('');
  const [category, setCategory] = useState<ToolCategory>('plugin');
  const [trackTitle, setTrackTitle] = useState(artistTracks[0]?.title || '');
  const [resourceUrl, setResourceUrl] = useState('');
  const [priceLabel, setPriceLabel] = useState('');
  const [tagsRaw, setTagsRaw] = useState('');
  const [description, setDescription] = useState('');
  const [formError, setFormError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmitTool = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    const parsedTags = parseTagList(tagsRaw);
    const chosenTrack = trackTitle.trim() || artistTracks[0]?.title || 'Studio Release';
    const check = validateCreatorToolInput({
      name,
      category,
      trackTitle: chosenTrack,
      description,
      resourceUrl,
      tags: parsedTags,
    });
    if (!check.valid) {
      setFormError(check.error || 'Please check all required fields.');
      return;
    }

    setIsSubmitting(true);
    try {
      await onAddTool({
        authorId: artist.id,
        authorName: isSignedIn && userName ? userName : artist.name,
        name: name.trim(),
        category,
        trackTitle: chosenTrack,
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
      setFormError(err instanceof Error ? err.message : 'Unable to save tool.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const initials = artist.name
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0])
    .join('')
    .toUpperCase();

  return (
    <div className="space-y-8">
      {/* Top Breadcrumb + Creator Directory Switcher */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <button
            type="button"
            onClick={onBack}
            className="text-xs font-medium text-[#9CA3AF] hover:text-[#F4F3EE] flex items-center gap-1.5 cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Back
          </button>
          <span className="text-xs text-[#6B7280]" aria-hidden="true">
            /
          </span>
          <button
            type="button"
            onClick={onDiscoverAllGear}
            className="text-xs font-medium text-[#F2B705] hover:underline cursor-pointer"
          >
            Discover All Production Tools
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 bg-[#12141A] p-1 rounded-lg border border-[#242834]">
          {SEED_ARTIST_PROFILES.map((profile) => {
            const active = profile.id === artist.id;
            return (
              <button
                key={profile.id}
                type="button"
                onClick={() => {
                  onSelectArtist(profile.id);
                  setCategoryFilter('all');
                  setTrackTitle('');
                }}
                className={`px-2.5 py-1 text-xs rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-[#F2B705] text-[#0A0B0E] font-semibold'
                    : 'text-[#9CA3AF] hover:text-[#F4F3EE]'
                }`}
              >
                {profile.name.startsWith('DJ ')
                  ? profile.name.split(' ').slice(0, 2).join(' ')
                  : profile.name.split(' ')[0]}
              </button>
            );
          })}
        </div>
      </div>

      {/* Artist Profile Hero */}
      <section className="rounded-2xl overflow-hidden border border-[#242834] bg-[#12141A]">
        <div className="relative h-36 sm:h-44 bg-[#0A0B0E]">
          {artist.bannerUrl && (
            <img
              src={artist.bannerUrl}
              alt={`${artist.name} studio space in ${artist.city}`}
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover opacity-55"
            />
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-[#12141A] via-[#12141A]/40 to-transparent" />
        </div>

        <div className="px-6 pb-6 -mt-12 relative flex flex-col lg:flex-row lg:items-end justify-between gap-6">
          <div className="flex flex-col sm:flex-row sm:items-end gap-4">
            <div
              className="w-20 h-20 rounded-2xl border-2 border-[#12141A] flex items-center justify-center font-display text-2xl font-bold text-[#0A0B0E] shrink-0"
              style={{ backgroundColor: artist.accentHex }}
            >
              {initials}
            </div>
            <div className="space-y-1">
              <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#F4F3EE]">
                  {artist.name}
                </h1>
                <span className="font-mono text-xs text-[#F2B705]">{artist.handle}</span>
              </div>
              <p className="text-xs text-[#9CA3AF] flex flex-wrap items-center gap-x-2 gap-y-1">
                <span>{artist.role}</span>
                <span aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-1">
                  <MapPin className="w-3 h-3" />
                  {artist.city}
                </span>
                <span aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-1 text-[#D1D5DB]">
                  <SlidersHorizontal className="w-3 h-3 text-[#F2B705]" />
                  {artist.primaryDaw}
                </span>
              </p>
              <p className="text-sm text-[#D1D5DB] max-w-2xl leading-relaxed pt-1">
                {artist.bio}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-6 border-t lg:border-t-0 lg:border-l border-[#1E222D] pt-4 lg:pt-0 lg:pl-6 shrink-0">
            <div>
              <p className="font-mono text-xl font-semibold text-[#F4F3EE] tabular-nums">
                {artistTools.length}
              </p>
              <p className="text-xs text-[#9CA3AF]">Toolkit Items</p>
            </div>
            <div>
              <p className="font-mono text-xl font-semibold text-[#F4F3EE] tabular-nums">
                {artistTracks.length}
              </p>
              <p className="text-xs text-[#9CA3AF]">Original Tracks</p>
            </div>
            <div>
              <p className="font-mono text-xl font-semibold text-[#F2B705] tabular-nums">
                {totalQuestions}
              </p>
              <p className="text-xs text-[#9CA3AF]">Q&amp;A Threads</p>
            </div>
          </div>
        </div>
      </section>

      {/* Profile Sub-Navigation */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#1E222D] pb-4">
        <div className="flex flex-wrap items-center gap-1.5 bg-[#12141A] p-1 rounded-lg border border-[#242834] w-full sm:w-fit">
          {[
            { id: 'workspace', label: `Creator Toolkit (${artistTools.length})` },
            { id: 'tracks', label: `Tracks (${artistTracks.length})` },
            { id: 'updates', label: `Updates (${artistUpdates.length})` },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id as ProfileTab)}
              className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === tab.id
                  ? 'bg-[#F2B705] text-[#0A0B0E] font-semibold'
                  : 'text-[#9CA3AF] hover:text-[#F4F3EE]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {activeTab === 'workspace' && (
          <button
            type="button"
            onClick={() => {
              setTrackTitle(artistTracks[0]?.title || '');
              setShowAddForm((v) => !v);
            }}
            className="px-4 py-2 text-xs font-semibold bg-[#F2B705] text-[#0A0B0E] rounded-lg hover:bg-[#e5ad04] transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 self-start sm:self-auto cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            {showAddForm ? 'Close Form' : 'Add Tool to Workspace'}
          </button>
        )}
      </div>

      {/* Tab: Creator Workspace */}
      {activeTab === 'workspace' && (
        <div className="space-y-6">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1.5 bg-[#12141A] p-1 rounded-lg border border-[#242834]">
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
                      ? 'bg-[#1B1F29] text-[#F2B705] border border-[#2C3242]'
                      : 'text-[#9CA3AF] hover:text-[#F4F3EE]'
                  }`}
                >
                  {tab.label} ({categoryCounts[tab.id]})
                </button>
              ))}
            </div>

            <p className="text-xs text-[#9CA3AF]">
              Rig Summary: <span className="text-[#D1D5DB]">{artist.setupHighlights}</span>
            </p>
          </div>

          {showAddForm && (
            <form
              onSubmit={handleSubmitTool}
              className="bg-[#12141A] border border-[#2C3242] rounded-2xl p-6 space-y-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-base font-semibold text-[#F4F3EE]">
                  Share a Plugin, DAW, Hardware, or Sample Pack
                </h2>
                {!isSignedIn && (
                  <span className="text-xs text-[#9CA3AF]">
                    Adds to live session — sign in with Google to persist to Firestore.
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
                  <label htmlFor="profile-tool-name" className="block text-xs font-medium text-[#D1D5DB] mb-1.5">
                    Resource Name
                  </label>
                  <input
                    id="profile-tool-name"
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g., Logic Pro 11 or Serum"
                    className="w-full px-3 py-2 bg-[#0A0B0E] border border-[#242834] rounded-lg text-sm text-[#F4F3EE] focus:border-[#F2B705] outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="profile-tool-category" className="block text-xs font-medium text-[#D1D5DB] mb-1.5">
                    Category
                  </label>
                  <select
                    id="profile-tool-category"
                    value={category}
                    onChange={(e) => setCategory(e.target.value as ToolCategory)}
                    className="w-full px-3 py-2 bg-[#0A0B0E] border border-[#242834] rounded-lg text-sm text-[#F4F3EE] focus:border-[#F2B705] outline-none"
                  >
                    <option value="plugin">Plugin / VST</option>
                    <option value="instrument">Instrument (Keys, Guitar, Brass...)</option>
                    <option value="daw">DAW (Digital Audio Workstation)</option>
                    <option value="hardware">Hardware Gear</option>
                    <option value="sample_pack">Sample Pack</option>
                    <option value="software">Utility / Mastering Software</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="profile-tool-track" className="block text-xs font-medium text-[#D1D5DB] mb-1.5">
                    Used on Track
                  </label>
                  <input
                    id="profile-tool-track"
                    type="text"
                    value={trackTitle}
                    onChange={(e) => setTrackTitle(e.target.value)}
                    placeholder={artistTracks[0]?.title || 'Original track'}
                    className="w-full px-3 py-2 bg-[#0A0B0E] border border-[#242834] rounded-lg text-sm text-[#F4F3EE] focus:border-[#F2B705] outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="md:col-span-2">
                  <label htmlFor="profile-tool-url" className="block text-xs font-medium text-[#D1D5DB] mb-1.5">
                    Direct Resource Link (https://)
                  </label>
                  <input
                    id="profile-tool-url"
                    type="url"
                    value={resourceUrl}
                    onChange={(e) => setResourceUrl(e.target.value)}
                    placeholder="https://example.com/resource"
                    className="w-full px-3 py-2 bg-[#0A0B0E] border border-[#242834] rounded-lg text-sm text-[#F4F3EE] focus:border-[#F2B705] outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="profile-tool-price" className="block text-xs font-medium text-[#D1D5DB] mb-1.5">
                    Price / License
                  </label>
                  <input
                    id="profile-tool-price"
                    type="text"
                    value={priceLabel}
                    onChange={(e) => setPriceLabel(e.target.value)}
                    placeholder="Free or R 1,800"
                    className="w-full px-3 py-2 bg-[#0A0B0E] border border-[#242834] rounded-lg text-sm text-[#F4F3EE] focus:border-[#F2B705] outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="md:col-span-2">
                  <label htmlFor="profile-tool-desc" className="block text-xs font-medium text-[#D1D5DB] mb-1.5">
                    Workflow &amp; Signal Chain Notes
                  </label>
                  <textarea
                    id="profile-tool-desc"
                    rows={2}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="How did you dial it in on your track?"
                    className="w-full px-3 py-2 bg-[#0A0B0E] border border-[#242834] rounded-lg text-sm text-[#F4F3EE] focus:border-[#F2B705] outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="profile-tool-tags" className="block text-xs font-medium text-[#D1D5DB] mb-1.5">
                    Tags (comma-separated)
                  </label>
                  <input
                    id="profile-tool-tags"
                    type="text"
                    value={tagsRaw}
                    onChange={(e) => setTagsRaw(e.target.value)}
                    placeholder="daw, mixing, vocals"
                    className="w-full px-3 py-2 bg-[#0A0B0E] border border-[#242834] rounded-lg text-sm text-[#F4F3EE] focus:border-[#F2B705] outline-none"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setShowAddForm(false)}
                  className="px-4 py-2 text-xs text-[#9CA3AF] hover:text-[#F4F3EE] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-4 py-2 text-xs font-semibold bg-[#F2B705] text-[#0A0B0E] rounded-lg cursor-pointer disabled:opacity-60"
                >
                  {isSubmitting ? 'Saving...' : 'Save to Workspace'}
                </button>
              </div>
            </form>
          )}

          {visibleTools.length === 0 ? (
            <div className="bg-[#12141A] border border-[#242834] rounded-xl p-8 text-center space-y-2">
              <p className="text-sm font-semibold text-[#F4F3EE]">
                No resources listed under this category yet
              </p>
              <button
                type="button"
                onClick={() => setCategoryFilter('all')}
                className="text-xs font-semibold text-[#F2B705] hover:underline cursor-pointer"
              >
                Show all tools in {artist.name}’s workspace
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5 items-start">
              {visibleTools.map((tool, index) => (
                <CreatorToolCard
                  key={tool.id}
                  tool={tool}
                  questions={questionsByTool[tool.id] ?? []}
                  showAuthorLink={false}
                  defaultOpenQa={index === 0}
                  onSaveTool={onSaveTool}
                  onAskQuestion={onAskQuestion}
                  onAnswerQuestion={onAnswerQuestion}
                />
              ))}
            </div>
          )}
        </div>
      )}

      {/* Tab: Original Tracks */}
      {activeTab === 'tracks' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5 items-start">
          {artistTracks.map((track) => {
            const active = currentTrackId === track.id && isPlaying;
            const tagged = getToolsForTrack(tools, track.title);
            return (
              <article
                key={track.id}
                className="bg-[#12141A] border border-[#242834] rounded-xl p-5 space-y-4"
              >
                <div className="flex items-center gap-4">
                  <div className="w-16 h-16 rounded-lg overflow-hidden bg-[#1B1F29] border border-[#2A303D] shrink-0 flex items-center justify-center">
                    {track.coverUrl ? (
                      <img
                        src={track.coverUrl}
                        alt={`${track.title} artwork`}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <Disc3 className="w-6 h-6" style={{ color: track.accentHex }} />
                    )}
                  </div>
                  <div className="min-w-0 flex-1 space-y-1">
                    <h3 className="text-base font-semibold text-[#F4F3EE] truncate">
                      {track.title}
                    </h3>
                    <p className="font-mono text-xs text-[#9CA3AF] tabular-nums">
                      {track.genre} <span aria-hidden="true">·</span> {track.bpm} BPM{' '}
                      <span aria-hidden="true">·</span> {track.musicalKey}
                    </p>
                    <p className="text-xs text-[#9CA3AF] flex items-center gap-1 tabular-nums">
                      <Heart className="w-3.5 h-3.5 text-[#E11D48]" />
                      {track.likes.toLocaleString()}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onPlayTrack(track)}
                    className="px-3.5 py-2 rounded-lg text-xs font-semibold bg-[#F2B705] text-[#0A0B0E] flex items-center gap-1.5 cursor-pointer shrink-0"
                  >
                    {active ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                    {active ? 'Pause' : 'Stream'}
                  </button>
                </div>

                <div className="pt-3 border-t border-[#1E222D] space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-[#F2B705]">
                      Tagged Creator Toolkit ({tagged.length})
                    </span>
                    <button
                      type="button"
                      onClick={() => setActiveTab('workspace')}
                      className="text-[#9CA3AF] hover:text-[#F2B705] cursor-pointer"
                    >
                      Open Toolkit →
                    </button>
                  </div>
                  {tagged.length === 0 ? (
                    <p className="text-xs text-[#9CA3AF]">No plugins, instruments, or software tagged yet.</p>
                  ) : (
                    <p className="text-xs text-[#D1D5DB] leading-relaxed">
                      {tagged.map((item, idx) => (
                        <span key={item.id}>
                          {idx > 0 && <span className="text-[#6B7280]"> · </span>}
                          <a
                            href={item.resourceUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="hover:text-[#F2B705] hover:underline"
                          >
                            {item.name}
                          </a>{' '}
                          <span className="text-[#9CA3AF]">({getToolCategoryLabel(item.category)})</span>
                        </span>
                      ))}
                    </p>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Tab: Studio Updates */}
      {activeTab === 'updates' && (
        <div className="space-y-4">
          {artistUpdates.length === 0 ? (
            <div className="bg-[#12141A] border border-[#242834] rounded-xl p-8 text-center">
              <p className="text-sm text-[#9CA3AF]">
                No behind-the-scenes posts from {artist.name} yet.
              </p>
            </div>
          ) : (
            artistUpdates.map((post) => (
              <article
                key={post.id}
                className="bg-[#12141A] border border-[#242834] rounded-xl p-5 flex flex-col sm:flex-row gap-4"
              >
                {post.mediaUrl && (
                  <img
                    src={post.mediaUrl}
                    alt={`${post.authorName} studio update`}
                    referrerPolicy="no-referrer"
                    className="w-full sm:w-44 h-28 rounded-lg object-cover border border-[#242834] shrink-0"
                  />
                )}
                <div className="space-y-2">
                  <p className="text-xs text-[#9CA3AF]">
                    {post.authorCity} <span aria-hidden="true">·</span> {post.createdAtLabel}
                  </p>
                  <p className="text-sm text-[#E5E7EB] leading-relaxed">{post.caption}</p>
                  <p className="text-xs text-[#F2B705]">{post.setupSummary}</p>
                </div>
              </article>
            ))
          )}
        </div>
      )}
    </div>
  );
}
