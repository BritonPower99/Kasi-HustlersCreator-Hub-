import React, { useState } from 'react';
import { Camera, Film, Heart, MessageSquare, Plus, Search, Send } from 'lucide-react';
import {
  BTS_DURBAN_IMAGE,
  BTS_SETUP_IMAGE,
  HERO_STUDIO_IMAGE,
  SA_HUB_CITIES,
} from '../data/seedCatalog';
import {
  filterDailyUpdates,
  parseTagList,
  validateDailyUpdateInput,
  type DailyPostType,
  type DailyUpdateItem,
} from '../utils/studioLogic';

interface DailyFeedSectionProps {
  posts: DailyUpdateItem[];
  userName: string;
  isSignedIn: boolean;
  onCreatePost: (post: Omit<DailyUpdateItem, 'id' | 'likesCount' | 'commentsCount' | 'createdAtLabel'>) => Promise<void>;
  onLikePost: (postId: string) => void;
  onOpenArtistProfile?: (artistNameOrId: string) => void;
}

const STUDIO_MEDIA_PRESETS = [
  { label: 'Mamelodi Desk Rig Photo', url: BTS_SETUP_IMAGE },
  { label: 'Durban Vocal Booth Session', url: BTS_DURBAN_IMAGE },
  { label: 'Soweto Console Dusk Shot', url: HERO_STUDIO_IMAGE },
];

export function DailyFeedSection({
  posts,
  userName,
  isSignedIn,
  onCreatePost,
  onLikePost,
  onOpenArtistProfile,
}: DailyFeedSectionProps) {
  const [postTypeFilter, setPostTypeFilter] = useState<DailyPostType | 'all'>('all');
  const [cityFilter, setCityFilter] = useState<string>('All Hubs');
  const [searchQuery, setSearchQuery] = useState('');
  const [showComposer, setShowComposer] = useState(false);

  const [newPostType, setNewPostType] = useState<DailyPostType>('setup_photo');
  const [newCity, setNewCity] = useState('Soweto');
  const [newCaption, setNewCaption] = useState('');
  const [newSetupSummary, setNewSetupSummary] = useState('');
  const [newMediaUrl, setNewMediaUrl] = useState(BTS_SETUP_IMAGE);
  const [newTagsRaw, setNewTagsRaw] = useState('studio-setup, behind-the-scenes');
  const [formError, setFormError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [openCommentsId, setOpenCommentsId] = useState<string | null>(null);
  const [commentMap, setCommentMap] = useState<Record<string, Array<{ author: string; text: string }>>>({
    'bts-1': [{ author: 'Thuli Nkosi', text: 'That 80 Hz crossover adjustment made a huge difference on my monitors too.' }],
    'bts-2': [{ author: 'Bongani Verse', text: 'Harmonies sound tight! Send the stems when you lock the split sheet.' }],
  });
  const [commentDraft, setCommentDraft] = useState('');

  const visiblePosts = filterDailyUpdates(posts, {
    postType: postTypeFilter,
    city: cityFilter,
    query: searchQuery,
  });

  const handleLocalFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setNewMediaUrl(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handlePublish = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    const parsedTags = parseTagList(newTagsRaw);
    const mediaToSave = newPostType === 'lifestyle_note' ? '' : newMediaUrl.trim();
    const isDataUrl = mediaToSave.startsWith('data:');

    const validation = validateDailyUpdateInput({
      postType: newPostType,
      caption: newCaption,
      authorCity: newCity,
      tags: parsedTags,
      mediaUrl: isDataUrl ? '' : mediaToSave,
    });

    if (!validation.valid) {
      setFormError(validation.error || 'Please check your post fields.');
      return;
    }

    setIsSubmitting(true);
    try {
      await onCreatePost({
        authorId: 'current-user',
        authorName: userName || 'Independent Creator',
        authorHandle: `@${(userName || 'creator').toLowerCase().replace(/[^a-z0-9]/g, '')}`,
        authorCity: newCity.trim(),
        postType: newPostType,
        caption: newCaption.trim(),
        setupSummary: newSetupSummary.trim() || 'Daily creative session',
        mediaUrl: mediaToSave || undefined,
        tags: parsedTags,
      });
      setNewCaption('');
      setNewSetupSummary('');
      setShowComposer(false);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to publish update.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleAddComment = (postId: string) => {
    const text = commentDraft.trim();
    if (!text) return;
    setCommentMap((prev) => ({
      ...prev,
      [postId]: [...(prev[postId] ?? []), { author: userName || 'Guest Creator', text }],
    }));
    setCommentDraft('');
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-[#1E222D] pb-6">
        <div className="space-y-1.5">
          <p className="text-xs font-medium text-[#F2B705]">
            Behind-the-Scenes Creative Lifestyle
          </p>
          <h1 className="font-display text-3xl font-bold text-[#F4F3EE]">
            Daily Studio &amp; Session Feed
          </h1>
          <p className="text-sm text-[#9CA3AF] max-w-2xl">
            Share short-form rehearsal videos, photos of your physical studio rig, and daily notes
            on how independent artists build original work across South Africa.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowComposer((prev) => !prev)}
          className="px-4 py-2.5 text-xs font-semibold bg-[#F2B705] text-[#0A0B0E] rounded-lg hover:bg-[#e5ad04] transition-colors flex items-center gap-2 whitespace-nowrap shrink-0 self-start md:self-auto cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          {showComposer ? 'Close Composer' : 'Post Daily Update'}
        </button>
      </div>

      {/* Interactive BTS Composer */}
      {showComposer && (
        <form
          onSubmit={handlePublish}
          className="bg-[#12141A] border border-[#2C3242] rounded-2xl p-6 space-y-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-base font-semibold text-[#F4F3EE]">
              New Behind-the-Scenes Update
            </h2>
            {!isSignedIn && (
              <span className="text-xs text-[#9CA3AF]">
                Posting in session preview — sign in with Google to save permanently to cloud feed.
              </span>
            )}
          </div>

          {formError && (
            <div role="alert" className="p-3 rounded-lg bg-[#E11D48]/15 border border-[#E11D48]/40 text-xs text-[#FDA4AF]">
              {formError}
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label htmlFor="bts-post-type" className="block text-xs font-medium text-[#D1D5DB] mb-1.5">
                Update Format
              </label>
              <select
                id="bts-post-type"
                value={newPostType}
                onChange={(e) => setNewPostType(e.target.value as DailyPostType)}
                className="w-full px-3 py-2 bg-[#0A0B0E] border border-[#242834] rounded-lg text-sm text-[#F4F3EE] focus:border-[#F2B705] outline-none"
              >
                <option value="setup_photo">Physical Setup Photo</option>
                <option value="short_video">Short-Form Studio Video</option>
                <option value="lifestyle_note">Creative Lifestyle Note</option>
              </select>
            </div>

            <div>
              <label htmlFor="bts-city" className="block text-xs font-medium text-[#D1D5DB] mb-1.5">
                City / Township Hub
              </label>
              <select
                id="bts-city"
                value={newCity}
                onChange={(e) => setNewCity(e.target.value)}
                className="w-full px-3 py-2 bg-[#0A0B0E] border border-[#242834] rounded-lg text-sm text-[#F4F3EE] focus:border-[#F2B705] outline-none"
              >
                {SA_HUB_CITIES.filter((c) => c !== 'All Hubs').map((city) => (
                  <option key={city} value={city}>
                    {city}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="bts-tags" className="block text-xs font-medium text-[#D1D5DB] mb-1.5">
                Tags (comma-separated, max 6)
              </label>
              <input
                id="bts-tags"
                type="text"
                value={newTagsRaw}
                onChange={(e) => setNewTagsRaw(e.target.value)}
                placeholder="studio-setup, vocals, soweto"
                className="w-full px-3 py-2 bg-[#0A0B0E] border border-[#242834] rounded-lg text-sm text-[#F4F3EE] focus:border-[#F2B705] outline-none"
              />
            </div>
          </div>

          <div>
            <label htmlFor="bts-caption" className="block text-xs font-medium text-[#D1D5DB] mb-1.5">
              What are you working on today?
            </label>
            <textarea
              id="bts-caption"
              rows={3}
              value={newCaption}
              onChange={(e) => setNewCaption(e.target.value)}
              placeholder="Share your daily creative routine, room acoustics tweak, vocal take, or writing breakthrough..."
              className="w-full px-3 py-2 bg-[#0A0B0E] border border-[#242834] rounded-lg text-sm text-[#F4F3EE] focus:border-[#F2B705] outline-none"
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label htmlFor="bts-setup-summary" className="block text-xs font-medium text-[#D1D5DB] mb-1.5">
                Physical Setup / Signal Chain Summary
              </label>
              <input
                id="bts-setup-summary"
                type="text"
                value={newSetupSummary}
                onChange={(e) => setNewSetupSummary(e.target.value)}
                placeholder="e.g., Akai MPK Mini · Rode NT1 · FL Studio 24"
                className="w-full px-3 py-2 bg-[#0A0B0E] border border-[#242834] rounded-lg text-sm text-[#F4F3EE] focus:border-[#F2B705] outline-none"
              />
            </div>

            {newPostType !== 'lifestyle_note' && (
              <div>
                <label htmlFor="bts-media-preset" className="block text-xs font-medium text-[#D1D5DB] mb-1.5">
                  Media Attachment (Studio Shot or Upload)
                </label>
                <div className="flex gap-2">
                  <select
                    id="bts-media-preset"
                    value={STUDIO_MEDIA_PRESETS.some((p) => p.url === newMediaUrl) ? newMediaUrl : ''}
                    onChange={(e) => {
                      if (e.target.value) setNewMediaUrl(e.target.value);
                    }}
                    className="flex-1 px-3 py-2 bg-[#0A0B0E] border border-[#242834] rounded-lg text-sm text-[#F4F3EE] focus:border-[#F2B705] outline-none"
                  >
                    {STUDIO_MEDIA_PRESETS.map((preset) => (
                      <option key={preset.url} value={preset.url}>
                        {preset.label}
                      </option>
                    ))}
                    <option value="">Custom Uploaded Media</option>
                  </select>
                  <label className="px-3 py-2 text-xs font-medium bg-[#1B1F29] border border-[#2C3242] text-[#F4F3EE] rounded-lg hover:border-[#F2B705]/60 cursor-pointer whitespace-nowrap shrink-0 flex items-center">
                    Upload File
                    <input
                      type="file"
                      accept={newPostType === 'short_video' ? 'video/*,image/*' : 'image/*'}
                      onChange={handleLocalFileChange}
                      className="sr-only"
                    />
                  </label>
                </div>
              </div>
            )}
          </div>

          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={() => setShowComposer(false)}
              className="px-4 py-2 text-xs font-medium text-[#9CA3AF] hover:text-[#F4F3EE] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="px-5 py-2 text-xs font-semibold bg-[#F2B705] text-[#0A0B0E] rounded-lg hover:bg-[#e5ad04] transition-colors disabled:opacity-60 cursor-pointer"
            >
              {isSubmitting ? 'Publishing...' : 'Publish Update'}
            </button>
          </div>
        </form>
      )}

      {/* Filter Toolbar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-1.5 bg-[#12141A] p-1 rounded-lg border border-[#242834]">
          {[
            { id: 'all', label: 'All Updates' },
            { id: 'setup_photo', label: 'Setup Photos' },
            { id: 'short_video', label: 'Short Videos' },
            { id: 'lifestyle_note', label: 'Lifestyle Notes' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setPostTypeFilter(tab.id as DailyPostType | 'all')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                postTypeFilter === tab.id
                  ? 'bg-[#F2B705] text-[#0A0B0E] font-semibold'
                  : 'text-[#9CA3AF] hover:text-[#F4F3EE]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <select
            aria-label="Filter by South African city hub"
            value={cityFilter}
            onChange={(e) => setCityFilter(e.target.value)}
            className="px-3 py-2 bg-[#12141A] border border-[#242834] rounded-lg text-xs text-[#F4F3EE] focus:border-[#F2B705] outline-none"
          >
            {SA_HUB_CITIES.map((city) => (
              <option key={city} value={city}>
                {city}
              </option>
            ))}
          </select>

          <div className="relative flex-1 sm:w-64">
            <Search className="w-4 h-4 text-[#9CA3AF] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              aria-label="Search behind-the-scenes updates"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search sessions, rigs, cities..."
              className="w-full pl-9 pr-3 py-2 bg-[#12141A] border border-[#242834] rounded-lg text-xs text-[#F4F3EE] focus:border-[#F2B705] outline-none"
            />
          </div>
        </div>
      </div>

      {/* Feed Grid */}
      {visiblePosts.length === 0 ? (
        <div className="bg-[#12141A] border border-[#242834] rounded-2xl p-10 text-center space-y-3">
          <p className="text-base font-semibold text-[#F4F3EE]">No matching studio updates</p>
          <p className="text-sm text-[#9CA3AF]">
            Try clearing your city or format filters, or share the first update for this hub.
          </p>
          <button
            type="button"
            onClick={() => {
              setPostTypeFilter('all');
              setCityFilter('All Hubs');
              setSearchQuery('');
            }}
            className="px-4 py-2 text-xs font-semibold bg-[#1B1F29] border border-[#2C3242] text-[#F4F3EE] rounded-lg cursor-pointer"
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {visiblePosts.map((post) => {
            const comments = commentMap[post.id] ?? [];
            const commentsOpen = openCommentsId === post.id;
            const isVideo = post.postType === 'short_video';
            const formatLabel =
              post.postType === 'setup_photo'
                ? 'Setup Photo'
                : post.postType === 'short_video'
                  ? 'Short Video Reel'
                  : 'Creative Lifestyle';

            return (
              <article
                key={post.id}
                className="bg-[#12141A] border border-[#242834] rounded-2xl overflow-hidden flex flex-col justify-between"
              >
                <div>
                  {post.mediaUrl && (
                    <div className="relative aspect-[16/10] bg-[#0A0B0E] border-b border-[#242834]">
                      {post.mediaUrl.startsWith('data:video/') ? (
                        <video
                          src={post.mediaUrl}
                          controls
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <img
                          src={post.mediaUrl}
                          alt={`${post.authorName} behind the scenes`}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      )}
                      <div className="absolute bottom-3 left-3 px-2.5 py-1 rounded bg-[#0A0B0E]/85 border border-[#2C3242] text-xs font-medium text-[#F4F3EE] flex items-center gap-1.5">
                        {isVideo ? (
                          <Film className="w-3.5 h-3.5 text-[#3B82F6]" />
                        ) : (
                          <Camera className="w-3.5 h-3.5 text-[#F2B705]" />
                        )}
                        {formatLabel}
                      </div>
                    </div>
                  )}

                  <div className="p-5 space-y-3">
                    <div className="flex items-center justify-between gap-2 text-xs text-[#9CA3AF]">
                      <span>
                        {onOpenArtistProfile ? (
                          <button
                            type="button"
                            onClick={() => onOpenArtistProfile(post.authorName)}
                            className="text-[#F4F3EE] hover:text-[#F2B705] hover:underline font-semibold cursor-pointer"
                          >
                            {post.authorName}
                          </button>
                        ) : (
                          <strong className="text-[#F4F3EE] font-semibold">{post.authorName}</strong>
                        )}{' '}
                        {post.authorHandle} <span aria-hidden="true">·</span> {post.authorCity}
                      </span>
                      <span className="font-mono tabular-nums">{post.createdAtLabel}</span>
                    </div>

                    <p className="text-sm text-[#E5E7EB] leading-relaxed">{post.caption}</p>

                    {post.setupSummary && (
                      <p className="text-xs text-[#9CA3AF]">
                        <span className="text-[#F2B705] font-medium">Rig &amp; Context:</span>{' '}
                        {post.setupSummary}
                      </p>
                    )}

                    {post.tags.length > 0 && (
                      <p className="font-mono text-xs text-[#9CA3AF]">
                        {post.tags.map((t, idx) => (
                          <span key={t}>
                            {idx > 0 && <span aria-hidden="true"> · </span>}#{t}
                          </span>
                        ))}
                      </p>
                    )}
                  </div>
                </div>

                <div className="px-5 py-3.5 border-t border-[#1E222D] space-y-3">
                  <div className="flex items-center justify-between text-xs">
                    <div className="flex items-center gap-4">
                      <button
                        type="button"
                        onClick={() => onLikePost(post.id)}
                        className="flex items-center gap-1.5 text-[#D1D5DB] hover:text-[#E11D48] transition-colors tabular-nums cursor-pointer"
                      >
                        <Heart className="w-4 h-4 text-[#E11D48]" />
                        {post.likesCount}
                      </button>
                      <button
                        type="button"
                        onClick={() => setOpenCommentsId(commentsOpen ? null : post.id)}
                        className="flex items-center gap-1.5 text-[#D1D5DB] hover:text-[#F2B705] transition-colors tabular-nums cursor-pointer"
                      >
                        <MessageSquare className="w-4 h-4" />
                        {post.commentsCount + comments.length} Comments
                      </button>
                    </div>
                    {!post.mediaUrl && (
                      <span className="text-xs text-[#9CA3AF]">{formatLabel}</span>
                    )}
                  </div>

                  {commentsOpen && (
                    <div className="pt-3 border-t border-[#1E222D] space-y-2.5">
                      {comments.map((c, idx) => (
                        <p key={idx} className="text-xs text-[#D1D5DB]">
                          <span className="font-semibold text-[#F4F3EE]">{c.author}:</span> {c.text}
                        </p>
                      ))}
                      <div className="flex gap-2">
                        <input
                          type="text"
                          value={commentDraft}
                          onChange={(e) => setCommentDraft(e.target.value)}
                          placeholder="Leave feedback or ask about their setup..."
                          className="flex-1 px-3 py-1.5 bg-[#0A0B0E] border border-[#242834] rounded-lg text-xs text-[#F4F3EE] focus:border-[#F2B705] outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => handleAddComment(post.id)}
                          aria-label="Send comment"
                          className="px-3 py-1.5 bg-[#F2B705] text-[#0A0B0E] rounded-lg text-xs font-semibold flex items-center gap-1 cursor-pointer"
                        >
                          <Send className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
