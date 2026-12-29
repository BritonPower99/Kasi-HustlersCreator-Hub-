import React, { useState } from 'react';
import {
  ArrowUpRight,
  Bookmark,
  Calendar,
  ChevronDown,
  ChevronUp,
  Disc3,
  Heart,
  Pause,
  Play,
  Plus,
  Wrench,
} from 'lucide-react';
import {
  HERO_STUDIO_IMAGE,
  MAIN_AI_AVATAR_IMAGE,
  SEED_EVENTS,
  SEED_NEWS,
  type CatalogTrack,
} from '../data/seedCatalog';
import type { AdaptiveSuggestion, RankedInterest } from '../utils/adaptiveEngine';
import {
  getToolCategoryLabel,
  getToolsForTrack,
  parseTagList,
  validateCreatorToolInput,
  type CreatorToolItem,
  type DailyUpdateItem,
  type ToolCategory,
} from '../utils/studioLogic';
import { getToolCategoryIcon } from './CreatorToolCard';

export type DepartmentId =
  | 'home'
  | 'artist-profile'
  | 'ai-agents'
  | 'music-studio'
  | 'daily-feed'
  | 'creator-gear'
  | 'video-studio'
  | 'graphics-studio'
  | 'writers-room'
  | 'community'
  | 'distribution'
  | 'copyright'
  | 'licensing'
  | 'marketing'
  | 'academy'
  | 'events'
  | 'marketplace'
  | 'workspace'
  | 'news'
  | 'dashboard';

interface HomeSectionProps {
  tracks: CatalogTrack[];
  dailyUpdates: DailyUpdateItem[];
  creatorTools: CreatorToolItem[];
  currentTrackId: string | null;
  isPlaying: boolean;
  userName: string;
  onPlayTrack: (track: CatalogTrack) => void;
  onNavigate: (dept: DepartmentId, contextQuery?: string) => void;
  onOpenArtistProfile: (artistNameOrId: string) => void;
  onAddTool: (
    tool: Omit<CreatorToolItem, 'id' | 'savesCount' | 'createdAtLabel'>,
  ) => Promise<void>;
  onSaveTool: (toolId: string) => void;
  adaptiveSuggestions: AdaptiveSuggestion[];
  topInterests: RankedInterest[];
  onApplySuggestion: (suggestion: AdaptiveSuggestion) => void;
  onOpenAssistant: (seedPrompt?: string) => void;
}

export function HomeSection({
  tracks,
  dailyUpdates,
  creatorTools,
  currentTrackId,
  isPlaying,
  userName,
  onPlayTrack,
  onNavigate,
  onOpenArtistProfile,
  onAddTool,
  onSaveTool,
  adaptiveSuggestions,
  topInterests,
  onApplySuggestion,
  onOpenAssistant,
}: HomeSectionProps) {
  const [expandedToolkitTrackId, setExpandedToolkitTrackId] = useState<string | null>(
    tracks[0]?.id ?? null,
  );
  const [taggingTrackId, setTaggingTrackId] = useState<string | null>(null);
  const [tagName, setTagName] = useState('');
  const [tagCategory, setTagCategory] = useState<ToolCategory>('plugin');
  const [tagUrl, setTagUrl] = useState('');
  const [tagNotes, setTagNotes] = useState('');
  const [tagTags, setTagTags] = useState('');
  const [tagError, setTagError] = useState('');
  const [isSavingTag, setIsSavingTag] = useState(false);

  const handleTagResourceSubmit = async (e: React.FormEvent, track: CatalogTrack) => {
    e.preventDefault();
    setTagError('');
    const parsedTags = parseTagList(tagTags);
    const check = validateCreatorToolInput({
      name: tagName,
      category: tagCategory,
      trackTitle: track.title,
      description: tagNotes,
      resourceUrl: tagUrl,
      tags: parsedTags,
    });
    if (!check.valid) {
      setTagError(check.error || 'Please check the resource fields.');
      return;
    }

    setIsSavingTag(true);
    try {
      await onAddTool({
        authorId: 'current-user',
        authorName: userName || track.artistName,
        name: tagName.trim(),
        category: tagCategory,
        trackTitle: track.title,
        description: tagNotes.trim(),
        resourceUrl: tagUrl.trim(),
        priceLabel: 'Tagged on Track',
        tags: parsedTags.length > 0 ? parsedTags : [tagCategory, track.genre.toLowerCase()],
      });
      setTagName('');
      setTagUrl('');
      setTagNotes('');
      setTagTags('');
      setTaggingTrackId(null);
      setExpandedToolkitTrackId(track.id);
    } catch (err) {
      setTagError(err instanceof Error ? err.message : 'Unable to tag resource.');
    } finally {
      setIsSavingTag(false);
    }
  };

  return (
    <div className="space-y-12">
      {/* Split-Screen Editorial Hero */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
        <div className="lg:col-span-7 flex flex-col justify-between bg-[#12141A] border border-[#242834] rounded-2xl p-6 sm:p-10">
          <div className="space-y-5">
            <p className="text-xs font-medium tracking-wide text-[#F2B705]">
              South Africa Creative Ecosystem <span aria-hidden="true">·</span> Create. Produce. Protect. Publish. Promote. Profit.
            </p>
            <h1 className="font-display text-3xl sm:text-5xl font-bold tracking-tight text-[#F4F3EE] text-balance leading-[1.08]">
              YOUR SOUND. YOUR STORY. YOUR INDUSTRY.
            </h1>
            <p className="text-base text-[#B6BAC6] max-w-2xl leading-relaxed">
              From the kasi to the global stage. Create your music, build custom AI Studio Agents,
              showcase the exact plugins, instruments, and software inside your Creator Toolkit,
              protect your rights, and grow your audience.
            </p>
          </div>

          <div className="pt-8 grid grid-cols-1 sm:grid-cols-2 xl:flex xl:flex-nowrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => onNavigate('music-studio')}
              className="px-4 py-2.5 text-xs font-semibold bg-[#F2B705] text-[#0A0B0E] rounded-lg hover:bg-[#e5ad04] transition-colors whitespace-nowrap shrink-0 cursor-pointer text-center"
            >
              Enter Music Studio
            </button>
            <button
              type="button"
              onClick={() => onNavigate('ai-agents')}
              className="px-3.5 py-2.5 text-xs font-semibold bg-[#1B1F29] border border-[#2C3242] text-[#F4F3EE] rounded-lg hover:border-[#F2B705]/60 transition-colors whitespace-nowrap shrink-0 cursor-pointer text-center"
            >
              Launch AI Agents
            </button>
            <button
              type="button"
              onClick={() => onNavigate('creator-gear')}
              className="px-3.5 py-2.5 text-xs font-medium bg-transparent border border-[#2C3242] text-[#D1D5DB] rounded-lg hover:text-[#F4F3EE] hover:border-[#4B5563] transition-colors whitespace-nowrap shrink-0 cursor-pointer text-center"
            >
              Creator Toolkit
            </button>
            <button
              type="button"
              onClick={() => onNavigate('daily-feed')}
              className="px-3.5 py-2.5 text-xs font-medium bg-transparent border border-[#2C3242] text-[#D1D5DB] rounded-lg hover:text-[#F4F3EE] hover:border-[#4B5563] transition-colors whitespace-nowrap shrink-0 cursor-pointer text-center"
            >
              Join Community
            </button>
          </div>
        </div>

        <div className="lg:col-span-5 relative rounded-2xl overflow-hidden border border-[#242834] bg-[#12141A] min-h-[280px]">
          <img
            src={HERO_STUDIO_IMAGE}
            alt="Independent South African producer at mixing console in Soweto studio overlooking Orlando Towers"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#0A0B0E]/90 via-[#0A0B0E]/20 to-transparent flex flex-col justify-end p-6">
            <p className="text-xs text-[#F2B705] font-medium">
              Orlando West Session <span aria-hidden="true">·</span> Soweto Hub
            </p>
            <p className="text-sm font-semibold text-[#F4F3EE] mt-1">
              Analog console stems, log-drum synthesis, and live collaboration across 9 provinces.
            </p>
          </div>
        </div>
      </section>

      {/* Full-Width 4-Column KPI Strip */}
      <section aria-label="Ecosystem summary" className="grid grid-cols-2 lg:grid-cols-4 gap-4 border-y border-[#1E222D] py-6">
        <div className="space-y-1">
          <p className="font-mono text-2xl font-semibold text-[#F4F3EE] tabular-nums">
            {tracks.length}
          </p>
          <p className="text-xs text-[#9CA3AF]">Original &amp; AI Studio Tracks</p>
        </div>
        <div className="space-y-1">
          <p className="font-mono text-2xl font-semibold text-[#F4F3EE] tabular-nums">
            {creatorTools.length}
          </p>
          <p className="text-xs text-[#9CA3AF]">Creator Toolkit Resources</p>
        </div>
        <div className="space-y-1">
          <p className="font-mono text-2xl font-semibold text-[#F4F3EE] tabular-nums">
            {dailyUpdates.length}
          </p>
          <p className="text-xs text-[#9CA3AF]">Behind-the-Scenes Studio Updates</p>
        </div>
        <div className="space-y-1">
          <p className="font-mono text-2xl font-semibold text-[#F2B705] tabular-nums">
            SAMRO · CAPASSO
          </p>
          <p className="text-xs text-[#9CA3AF]">SA Royalty &amp; Split-Sheet Workflows</p>
        </div>
      </section>

      {/* PowerAI Adaptive Suggestions Strip */}
      <section aria-label="Adaptive suggestions from PowerAI" className="bg-[#12141A] border border-[#242834] rounded-2xl overflow-hidden">
        <div
          className="h-0.5 w-full"
          style={{ background: 'linear-gradient(90deg, #10B981 0%, #06B6D4 50%, #D946EF 100%)' }}
        />
        <div className="p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3.5 min-w-0">
              <div
                className="w-11 h-11 rounded-full p-[2px] shrink-0"
                style={{
                  background: 'linear-gradient(135deg, #10B981 0%, #06B6D4 55%, #D946EF 100%)',
                }}
              >
                <img
                  src={MAIN_AI_AVATAR_IMAGE}
                  alt="PowerAI main assistant avatar"
                  referrerPolicy="no-referrer"
                  className="w-full h-full rounded-full object-cover bg-[#0A0B0E]"
                />
              </div>
              <div className="min-w-0">
                <h2 className="font-display text-lg font-semibold text-[#F4F3EE] truncate">
                  Adaptive Picks by PowerAI
                </h2>
                <p className="text-xs text-[#9CA3AF] truncate">
                  {topInterests.length > 0
                    ? `Adapted to your interests: ${topInterests.slice(0, 3).map((i) => i.label).join(' · ')}`
                    : 'Auto-suggestions evolve as you stream tracks, save tools, and explore workflows.'}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => onOpenAssistant()}
              className="px-4 py-2 text-xs font-semibold text-[#0A0B0E] rounded-lg whitespace-nowrap shrink-0 self-start sm:self-auto cursor-pointer"
              style={{ background: 'linear-gradient(90deg, #10B981 0%, #06B6D4 100%)' }}
            >
              Ask PowerAI
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {adaptiveSuggestions.slice(0, 3).map((sug) => (
              <div
                key={sug.id}
                className="bg-[#0A0B0E] border border-[#1E222D] rounded-xl p-3.5 flex flex-col justify-between gap-3"
              >
                <div className="space-y-1 min-w-0">
                  <p className="text-xs font-semibold text-[#F4F3EE] truncate">{sug.title}</p>
                  <p className="text-[11px] text-[#9CA3AF] truncate">{sug.subtitle}</p>
                  <p className="text-[11px] text-[#10B981] truncate">{sug.reason}</p>
                </div>
                <button
                  type="button"
                  onClick={() => onApplySuggestion(sug)}
                  className="self-start px-3 py-1.5 text-[11px] font-semibold bg-[#161A24] border border-[#2A3142] text-[#F2B705] hover:border-[#F2B705]/60 rounded-md transition-colors cursor-pointer"
                >
                  {sug.actionLabel} →
                </button>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Trending Original Track Posts with Inline Creator Toolkit */}
      <section className="space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <h2 className="font-display text-2xl font-semibold text-[#F4F3EE]">
              Trending Tracks &amp; Creator Toolkits
            </h2>
            <p className="text-sm text-[#9CA3AF] mt-1">
              Stream original releases and expand any track post to inspect or tag the plugins,
              instruments, DAWs, and software used in production.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('creator-gear')}
            className="text-xs font-semibold text-[#F2B705] hover:underline whitespace-nowrap shrink-0 cursor-pointer self-start sm:self-auto"
          >
            Discover All Toolkits →
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5 items-start">
          {tracks.map((track) => {
            const active = currentTrackId === track.id && isPlaying;
            const trackTools = getToolsForTrack(creatorTools, track.title);
            const toolkitOpen = expandedToolkitTrackId === track.id;
            const taggingOpen = taggingTrackId === track.id;

            return (
              <article
                key={track.id}
                className="bg-[#12141A] border border-[#242834] rounded-xl p-4 flex flex-col gap-4 hover:border-[#343A4B] transition-colors"
              >
                <div className="flex items-start gap-4">
                  <div className="relative w-20 h-20 rounded-lg overflow-hidden shrink-0 bg-[#1B1F29] border border-[#2A303D]">
                    {track.coverUrl ? (
                      <img
                        src={track.coverUrl}
                        alt={`${track.title} cover art`}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div
                        className="w-full h-full flex items-center justify-center"
                        style={{
                          background: `radial-gradient(circle at 30% 30%, ${track.accentHex}33, #12141A 80%)`,
                        }}
                      >
                        <Disc3 className="w-7 h-7" style={{ color: track.accentHex }} />
                      </div>
                    )}
                    <button
                      type="button"
                      onClick={() => onPlayTrack(track)}
                      aria-label={active ? `Pause ${track.title}` : `Play ${track.title}`}
                      className="absolute inset-0 bg-black/45 opacity-0 hover:opacity-100 focus:opacity-100 flex items-center justify-center transition-opacity cursor-pointer"
                    >
                      <span className="w-9 h-9 rounded-full bg-[#F2B705] text-[#0A0B0E] flex items-center justify-center">
                        {active ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 ml-0.5" />}
                      </span>
                    </button>
                  </div>

                  <div className="min-w-0 flex-1">
                    <h3 className="text-base font-semibold text-[#F4F3EE] truncate">
                      {track.title}
                    </h3>
                    <p className="text-xs text-[#A5A9B6] mt-0.5 truncate">
                      <button
                        type="button"
                        onClick={() => onOpenArtistProfile(track.artistName)}
                        className="hover:text-[#F2B705] hover:underline font-medium transition-colors cursor-pointer"
                      >
                        {track.artistName}
                      </button>{' '}
                      <span aria-hidden="true">·</span> {track.city}
                    </p>
                    <p className="font-mono text-xs text-[#9CA3AF] mt-2 tabular-nums">
                      {track.genre} <span aria-hidden="true">·</span> {track.bpm} BPM <span aria-hidden="true">·</span> {track.musicalKey}
                    </p>
                  </div>
                </div>

                {/* Track Actions Row */}
                <div className="flex items-center justify-between pt-3 border-t border-[#1E222D] text-xs gap-2">
                  <div className="flex items-center gap-3 text-[#9CA3AF] tabular-nums min-w-0">
                    <span className="flex items-center gap-1 shrink-0">
                      <Heart className="w-3.5 h-3.5 text-[#E11D48]" />
                      {track.likes.toLocaleString()}
                    </span>
                    <button
                      type="button"
                      aria-expanded={toolkitOpen}
                      onClick={() => setExpandedToolkitTrackId(toolkitOpen ? null : track.id)}
                      className={`flex items-center gap-1 transition-colors cursor-pointer truncate ${
                        toolkitOpen ? 'text-[#F2B705] font-semibold' : 'text-[#D1D5DB] hover:text-[#F2B705]'
                      }`}
                    >
                      <Wrench className="w-3.5 h-3.5 shrink-0" />
                      <span>
                        Toolkit ({trackTools.length})
                      </span>
                      {toolkitOpen ? (
                        <ChevronUp className="w-3.5 h-3.5 shrink-0" />
                      ) : (
                        <ChevronDown className="w-3.5 h-3.5 shrink-0" />
                      )}
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => onPlayTrack(track)}
                    className={`px-3 py-1.5 rounded-md font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      active
                        ? 'bg-[#F2B705] text-[#0A0B0E]'
                        : 'bg-[#1B1F29] text-[#F4F3EE] hover:bg-[#242A37]'
                    }`}
                  >
                    {active ? 'Playing' : 'Stream'}
                  </button>
                </div>

                {/* Inline Creator Toolkit Section on Track Post */}
                {toolkitOpen && (
                  <div className="pt-3 border-t border-[#1E222D] space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-[11px] font-semibold tracking-wide text-[#F2B705]">
                        Creator Toolkit on This Track
                      </p>
                      <button
                        type="button"
                        onClick={() => {
                          setTaggingTrackId(taggingOpen ? null : track.id);
                          setTagError('');
                        }}
                        className="text-[11px] font-medium text-[#D1D5DB] hover:text-[#F2B705] flex items-center gap-1 cursor-pointer"
                      >
                        <Plus className="w-3 h-3" />
                        {taggingOpen ? 'Close' : 'Tag Resource'}
                      </button>
                    </div>

                    {trackTools.length === 0 ? (
                      <p className="text-xs text-[#9CA3AF]">
                        No plugins, instruments, or software tagged on this track yet.
                      </p>
                    ) : (
                      <ul className="space-y-2">
                        {trackTools.map((tool) => (
                          <li
                            key={tool.id}
                            className="flex items-center justify-between gap-2 py-1.5 border-b border-[#1E222D] last:border-b-0 last:pb-0"
                          >
                            <div className="flex items-center gap-2 min-w-0">
                              <span className="shrink-0">{getToolCategoryIcon(tool.category)}</span>
                              <div className="min-w-0">
                                <p className="text-xs font-medium text-[#F4F3EE] truncate">
                                  {tool.name}
                                </p>
                                <p className="text-[11px] text-[#9CA3AF] truncate">
                                  {getToolCategoryLabel(tool.category)} · {tool.priceLabel}
                                </p>
                              </div>
                            </div>
                            <div className="flex items-center gap-2 shrink-0">
                              <button
                                type="button"
                                aria-label={`Save ${tool.name}`}
                                onClick={() => onSaveTool(tool.id)}
                                className="text-[11px] text-[#9CA3AF] hover:text-[#F2B705] flex items-center gap-1 tabular-nums cursor-pointer"
                              >
                                <Bookmark className="w-3 h-3 text-[#F2B705]" />
                                {tool.savesCount}
                              </button>
                              <a
                                href={tool.resourceUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                aria-label={`Open ${tool.name}`}
                                className="text-[#D1D5DB] hover:text-[#F2B705]"
                              >
                                <ArrowUpRight className="w-3.5 h-3.5" />
                              </a>
                            </div>
                          </li>
                        ))}
                      </ul>
                    )}

                    {/* Inline Quick-Tag Resource Form */}
                    {taggingOpen && (
                      <form
                        onSubmit={(e) => void handleTagResourceSubmit(e, track)}
                        className="pt-2 border-t border-[#1E222D] space-y-2.5"
                      >
                        {tagError && (
                          <p role="alert" className="text-[11px] text-[#FDA4AF]">
                            {tagError}
                          </p>
                        )}
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          <input
                            type="text"
                            aria-label="Resource name"
                            value={tagName}
                            onChange={(e) => setTagName(e.target.value)}
                            placeholder="Plugin, instrument, or software..."
                            className="px-2.5 py-1.5 bg-[#0A0B0E] border border-[#242834] rounded-lg text-xs text-[#F4F3EE] focus:border-[#F2B705] outline-none"
                          />
                          <select
                            aria-label="Resource category"
                            value={tagCategory}
                            onChange={(e) => setTagCategory(e.target.value as ToolCategory)}
                            className="px-2.5 py-1.5 bg-[#0A0B0E] border border-[#242834] rounded-lg text-xs text-[#F4F3EE] focus:border-[#F2B705] outline-none"
                          >
                            <option value="plugin">Plugin / VST</option>
                            <option value="instrument">Instrument</option>
                            <option value="daw">DAW</option>
                            <option value="software">Software</option>
                            <option value="hardware">Hardware</option>
                            <option value="sample_pack">Sample Pack</option>
                          </select>
                        </div>
                        <input
                          type="url"
                          aria-label="Resource https link"
                          value={tagUrl}
                          onChange={(e) => setTagUrl(e.target.value)}
                          placeholder="https://manufacturer.example/tool"
                          className="w-full px-2.5 py-1.5 bg-[#0A0B0E] border border-[#242834] rounded-lg text-xs text-[#F4F3EE] focus:border-[#F2B705] outline-none"
                        />
                        <input
                          type="text"
                          aria-label="How it was used"
                          value={tagNotes}
                          onChange={(e) => setTagNotes(e.target.value)}
                          placeholder="How did you use it on this track?"
                          className="w-full px-2.5 py-1.5 bg-[#0A0B0E] border border-[#242834] rounded-lg text-xs text-[#F4F3EE] focus:border-[#F2B705] outline-none"
                        />
                        <div className="flex items-center gap-2">
                          <input
                            type="text"
                            aria-label="Resource tags"
                            value={tagTags}
                            onChange={(e) => setTagTags(e.target.value)}
                            placeholder="Tags (e.g. synth, bass)"
                            className="flex-1 px-2.5 py-1.5 bg-[#0A0B0E] border border-[#242834] rounded-lg text-xs text-[#F4F3EE] focus:border-[#F2B705] outline-none"
                          />
                          <button
                            type="submit"
                            disabled={isSavingTag}
                            className="px-3 py-1.5 bg-[#F2B705] text-[#0A0B0E] rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
                          >
                            {isSavingTag ? 'Saving...' : 'Tag'}
                          </button>
                        </div>
                      </form>
                    )}

                    <button
                      type="button"
                      onClick={() => onNavigate('creator-gear', track.title)}
                      className="text-[11px] font-medium text-[#9CA3AF] hover:text-[#F2B705] cursor-pointer"
                    >
                      Explore full toolkit &amp; Q&amp;A for {track.title} →
                    </button>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      </section>

      {/* Daily BTS & Creator Toolkit Two-Column Spotlight */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div className="lg:col-span-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-xl font-semibold text-[#F4F3EE]">
              Daily Behind-the-Scenes Feed
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('daily-feed')}
              className="text-xs font-semibold text-[#F2B705] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
            >
              View All Updates →
            </button>
          </div>
          <div className="space-y-3">
            {dailyUpdates.slice(0, 2).map((post) => (
              <article
                key={post.id}
                className="bg-[#12141A] border border-[#242834] rounded-xl p-4 flex gap-4 items-start"
              >
                {post.mediaUrl && (
                  <img
                    src={post.mediaUrl}
                    alt={`${post.authorName} studio update`}
                    referrerPolicy="no-referrer"
                    className="w-24 h-20 rounded-lg object-cover shrink-0 border border-[#242834]"
                  />
                )}
                <div className="min-w-0 flex-1 space-y-1.5">
                  <p className="text-xs text-[#9CA3AF]">
                    <button
                      type="button"
                      onClick={() => onOpenArtistProfile(post.authorName)}
                      className="font-semibold text-[#F4F3EE] hover:text-[#F2B705] hover:underline cursor-pointer"
                    >
                      {post.authorName}
                    </button>{' '}
                    <span aria-hidden="true">·</span> {post.authorCity}{' '}
                    <span aria-hidden="true">·</span> {post.createdAtLabel}
                  </p>
                  <p className="text-sm text-[#D1D5DB] line-clamp-2">{post.caption}</p>
                  <p className="text-xs text-[#9CA3AF] truncate">{post.setupSummary}</p>
                </div>
              </article>
            ))}
          </div>
        </div>

        <div className="lg:col-span-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-xl font-semibold text-[#F4F3EE]">
              Featured Creator Toolkit
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('creator-gear')}
              className="text-xs font-semibold text-[#F2B705] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
            >
              Open Toolkit Hub →
            </button>
          </div>
          <div className="space-y-3">
            {creatorTools.slice(0, 3).map((tool) => (
              <article
                key={tool.id}
                className="bg-[#12141A] border border-[#242834] rounded-xl p-4 flex items-center justify-between gap-4"
              >
                <div className="min-w-0">
                  <h3 className="text-sm font-semibold text-[#F4F3EE] truncate">
                    {tool.name}
                  </h3>
                  <p className="text-xs text-[#9CA3AF] mt-0.5 truncate">
                    <span className="uppercase tracking-wide">
                      {getToolCategoryLabel(tool.category)}
                    </span>{' '}
                    <span aria-hidden="true">·</span>{' '}
                    <button
                      type="button"
                      onClick={() => onOpenArtistProfile(tool.authorName)}
                      className="text-[#D1D5DB] hover:text-[#F2B705] hover:underline cursor-pointer"
                    >
                      {tool.authorName}
                    </button>{' '}
                    <span aria-hidden="true">·</span> {tool.priceLabel}
                  </p>
                </div>
                <a
                  href={tool.resourceUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-3 py-1.5 text-xs font-medium bg-[#1B1F29] border border-[#2C3242] text-[#F4F3EE] hover:border-[#F2B705]/60 rounded-lg flex items-center gap-1 whitespace-nowrap shrink-0"
                >
                  Link <ArrowUpRight className="w-3.5 h-3.5 text-[#F2B705]" />
                </a>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* Events & Industry News Row */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 pt-2">
        <div className="lg:col-span-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-xl font-semibold text-[#F4F3EE]">
              Upcoming Kasi &amp; Industry Events
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('events')}
              className="text-xs font-semibold text-[#F2B705] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
            >
              All Events →
            </button>
          </div>
          <div className="divide-y divide-[#1E222D] bg-[#12141A] border border-[#242834] rounded-xl">
            {SEED_EVENTS.map((ev) => (
              <div key={ev.id} className="p-4 flex items-center justify-between gap-4">
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-[#F4F3EE] truncate">{ev.title}</p>
                  <p className="text-xs text-[#9CA3AF] mt-0.5 truncate">
                    {ev.date} <span aria-hidden="true">·</span> {ev.venue} <span aria-hidden="true">·</span> {ev.city}
                  </p>
                </div>
                <span className="font-mono text-xs text-[#F2B705] whitespace-nowrap shrink-0 flex items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5" />
                  {ev.ticketZar}
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="lg:col-span-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-xl font-semibold text-[#F4F3EE]">
              Entertainment News &amp; Academy
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('news')}
              className="text-xs font-semibold text-[#F2B705] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
            >
              Read Dispatches →
            </button>
          </div>
          <div className="divide-y divide-[#1E222D] bg-[#12141A] border border-[#242834] rounded-xl">
            {SEED_NEWS.map((item) => (
              <div key={item.id} className="p-4 space-y-1">
                <p className="text-xs text-[#9CA3AF]">
                  {item.category} <span aria-hidden="true">·</span> {item.date}
                </p>
                <p className="text-sm font-semibold text-[#F4F3EE]">{item.title}</p>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
