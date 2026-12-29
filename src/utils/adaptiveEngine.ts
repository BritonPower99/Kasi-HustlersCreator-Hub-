import type { ArtistProfile, CatalogTrack } from '../data/seedCatalog';
import type { CreatorToolItem, DailyUpdateItem, ToolCategory } from './studioLogic';

export type InterestDimension = 'genre' | 'tool_category' | 'city' | 'department' | 'tag';

export type InterestSignalType =
  | 'visit_dept'
  | 'play_track'
  | 'save_tool'
  | 'tag_tool'
  | 'view_artist'
  | 'like_post'
  | 'search_query'
  | 'ask_question'
  | 'agent_prompt'
  | 'accept_suggestion';

export interface InterestSignal {
  type: InterestSignalType;
  label: string;
  genres?: string[];
  toolCategories?: ToolCategory[];
  cities?: string[];
  department?: string;
  tags?: string[];
  text?: string;
  timestampMs?: number;
}

export interface LoggedSignal {
  type: InterestSignalType;
  label: string;
  timestampMs: number;
}

export interface InterestProfile {
  genres: Record<string, number>;
  toolCategories: Record<string, number>;
  cities: Record<string, number>;
  departments: Record<string, number>;
  tags: Record<string, number>;
  recentSignals: LoggedSignal[];
  totalInteractions: number;
  updatedAtMs: number;
}

export interface RankedInterest {
  key: string;
  label: string;
  dimension: InterestDimension;
  dimensionLabel: string;
  score: number;
  percentage: number;
}

export type SuggestionKind = 'track' | 'tool' | 'artist' | 'workflow';

export interface AdaptiveSuggestion {
  id: string;
  kind: SuggestionKind;
  title: string;
  subtitle: string;
  reason: string;
  actionLabel: string;
  score: number;
  targetId?: string;
  targetDept: string;
  targetQuery?: string;
}

const SIGNAL_WEIGHTS: Record<InterestSignalType, number> = {
  visit_dept: 1.5,
  play_track: 4.0,
  save_tool: 4.0,
  tag_tool: 5.0,
  view_artist: 2.5,
  like_post: 3.0,
  search_query: 2.5,
  ask_question: 3.0,
  agent_prompt: 3.0,
  accept_suggestion: 4.0,
};

const KNOWN_GENRES = [
  'amapiano',
  'deep house',
  'gqom',
  'kasi rap',
  'hip-hop',
  'afro house',
  'afro tech',
  'jazz',
  'r&b',
  '3-step',
  'private school',
];

const KNOWN_CITIES = [
  'soweto',
  'pretoria',
  'mamelodi',
  'alexandra',
  'tembisa',
  'durban',
  'cape town',
  'polokwane',
];

const KNOWN_TOOL_KEYWORDS: Array<{ term: string; category: ToolCategory }> = [
  { term: 'plugin', category: 'plugin' },
  { term: 'vst', category: 'plugin' },
  { term: 'synth', category: 'plugin' },
  { term: 'reverb', category: 'plugin' },
  { term: 'instrument', category: 'instrument' },
  { term: 'guitar', category: 'instrument' },
  { term: 'piano', category: 'instrument' },
  { term: 'rhodes', category: 'instrument' },
  { term: 'trumpet', category: 'instrument' },
  { term: 'daw', category: 'daw' },
  { term: 'fl studio', category: 'daw' },
  { term: 'ableton', category: 'daw' },
  { term: 'reaper', category: 'daw' },
  { term: 'logic', category: 'daw' },
  { term: 'hardware', category: 'hardware' },
  { term: 'midi', category: 'hardware' },
  { term: 'interface', category: 'hardware' },
  { term: 'mic', category: 'hardware' },
  { term: 'sample', category: 'sample_pack' },
  { term: 'pack', category: 'sample_pack' },
  { term: 'loop', category: 'sample_pack' },
  { term: 'software', category: 'software' },
  { term: 'mastering', category: 'software' },
  { term: 'ozone', category: 'software' },
];

export const DEPARTMENT_LABELS: Record<string, string> = {
  home: 'Home Hub',
  'artist-profile': 'Artist Profiles',
  'ai-agents': 'AI Agents',
  'music-studio': 'AI Music Studio',
  'daily-feed': 'Daily BTS Feed',
  'creator-gear': 'Creator Toolkit',
  'video-studio': 'Video Studio',
  'graphics-studio': 'Graphics & Design',
  'writers-room': "AI Writers' Room",
  community: 'Artist Community',
  distribution: 'Music Distribution',
  copyright: 'Copyright & Royalties',
  licensing: 'Licensing Marketplace',
  marketing: 'Marketing & Ads',
  academy: 'Learning Academy',
  events: 'Events & Bookings',
  marketplace: 'Marketplace',
  workspace: 'Google Workspace',
  news: 'Entertainment News',
  dashboard: 'Creator Dashboard',
};

const WORKFLOW_ACTIONS: Array<{
  id: string;
  dept: string;
  title: string;
  subtitle: string;
  actionLabel: string;
  pairsWith: string[];
  defaultReason: string;
}> = [
  {
    id: 'wf-music-studio',
    dept: 'music-studio',
    title: 'Generate & Stem-Mix in AI Music Studio',
    subtitle: 'Lyria 4 multi-turn beats & live synth loop playback',
    actionLabel: 'Open Studio',
    pairsWith: ['home', 'writers-room', 'creator-gear', 'ai-agents'],
    defaultReason: 'Next step for active track production',
  },
  {
    id: 'wf-toolkit',
    dept: 'creator-gear',
    title: 'Explore Creator Toolkit & Q&A Threads',
    subtitle: 'Discover plugins, instruments, DAWs, and ask artists directly',
    actionLabel: 'Open Toolkit',
    pairsWith: ['home', 'music-studio', 'artist-profile', 'daily-feed'],
    defaultReason: 'Recommended to refine your production chain',
  },
  {
    id: 'wf-writers',
    dept: 'writers-room',
    title: "Draft Hooks & Scripts in AI Writers' Room",
    subtitle: 'isiZulu, Sepedi, and English lyrics tailored to your BPM',
    actionLabel: 'Open Writers',
    pairsWith: ['music-studio', 'video-studio', 'ai-agents'],
    defaultReason: 'Pairs cleanly with song arrangement sessions',
  },
  {
    id: 'wf-copyright',
    dept: 'copyright',
    title: 'Lock Splits & SAMRO / CAPASSO Metadata',
    subtitle: 'Protect masters and verify 100% collaborator splits before release',
    actionLabel: 'Protect Rights',
    pairsWith: ['distribution', 'music-studio', 'marketplace'],
    defaultReason: 'Essential before publishing your next release',
  },
  {
    id: 'wf-distribution',
    dept: 'distribution',
    title: 'Prep ISRC & Release Rollout Plan',
    subtitle: 'Stage singles, EPs, and DSP deliverables cleanly',
    actionLabel: 'Stage Release',
    pairsWith: ['copyright', 'marketing', 'graphics-studio', 'home'],
    defaultReason: 'Recommended when tracks move toward release',
  },
  {
    id: 'wf-graphics',
    dept: 'graphics-studio',
    title: 'Create Cover Art & Visual Identity',
    subtitle: 'Generate 1:1 album sleeves and event posters',
    actionLabel: 'Design Cover',
    pairsWith: ['distribution', 'music-studio', 'video-studio', 'marketing'],
    defaultReason: 'High-impact asset before sharing on Daily BTS',
  },
  {
    id: 'wf-daily-feed',
    dept: 'daily-feed',
    title: 'Post a Behind-the-Scenes Setup Update',
    subtitle: 'Share studio photos, short videos, and gear stories',
    actionLabel: 'Open Feed',
    pairsWith: ['home', 'creator-gear', 'artist-profile', 'marketing'],
    defaultReason: 'Boosts fan discovery around your creative workflow',
  },
  {
    id: 'wf-video',
    dept: 'video-studio',
    title: 'Storyboard a 30s Performance Visual',
    subtitle: 'Turn track hooks into short vertical reels or music videos',
    actionLabel: 'Open Video',
    pairsWith: ['writers-room', 'marketing', 'daily-feed', 'music-studio'],
    defaultReason: 'Matches strong visual rollout momentum',
  },
];

export function getDepartmentDisplayName(dept: string): string {
  return DEPARTMENT_LABELS[dept] ?? 'Studio Hub';
}

function titleCaseLabel(raw: string): string {
  return raw
    .split(/[\s-_]+/)
    .filter(Boolean)
    .map((part) => {
      const lower = part.toLowerCase();
      if (lower === 'daw') return 'DAW';
      if (lower === 'r&b') return 'R&B';
      if (lower === 'ai') return 'AI';
      if (lower === 'bts') return 'BTS';
      return part.charAt(0).toUpperCase() + part.slice(1).toLowerCase();
    })
    .join(' ');
}

export function createEmptyInterestProfile(nowMs = Date.now()): InterestProfile {
  return {
    genres: {},
    toolCategories: {},
    cities: {},
    departments: {},
    tags: {},
    recentSignals: [],
    totalInteractions: 0,
    updatedAtMs: nowMs,
  };
}

function decayMap(map: Record<string, number>, factor: number): Record<string, number> {
  const next: Record<string, number> = {};
  for (const [k, v] of Object.entries(map)) {
    const decayed = Number((v * factor).toFixed(4));
    if (decayed >= 0.05) {
      next[k] = decayed;
    }
  }
  return next;
}

export function applyInterestDecay(
  profile: InterestProfile,
  nowMs = Date.now(),
  halfLifeHours = 48,
): InterestProfile {
  const elapsedHours = Math.max(0, (nowMs - profile.updatedAtMs) / (1000 * 60 * 60));
  if (elapsedHours <= 0.01) return profile;

  const factor = Math.pow(0.5, elapsedHours / Math.max(1, halfLifeHours));
  return {
    ...profile,
    genres: decayMap(profile.genres, factor),
    toolCategories: decayMap(profile.toolCategories, factor),
    cities: decayMap(profile.cities, factor),
    departments: decayMap(profile.departments, factor),
    tags: decayMap(profile.tags, factor),
    updatedAtMs: nowMs,
  };
}

function addWeight(target: Record<string, number>, key: string, weight: number): void {
  const normalized = key.trim().toLowerCase();
  if (!normalized || normalized.length < 2) return;
  target[normalized] = Number(((target[normalized] ?? 0) + weight).toFixed(4));
}

export function extractKeywordsFromText(text: string): {
  genres: string[];
  toolCategories: ToolCategory[];
  cities: string[];
} {
  const lower = text.toLowerCase();
  const genres = KNOWN_GENRES.filter((g) => lower.includes(g));
  const cities = KNOWN_CITIES.filter((c) => lower.includes(c));
  const toolCatSet = new Set<ToolCategory>();
  for (const item of KNOWN_TOOL_KEYWORDS) {
    if (lower.includes(item.term)) {
      toolCatSet.add(item.category);
    }
  }
  return { genres, toolCategories: Array.from(toolCatSet), cities };
}

export function recordInterestSignal(
  current: InterestProfile,
  signal: InterestSignal,
  nowMs = signal.timestampMs ?? Date.now(),
): InterestProfile {
  const decayed = applyInterestDecay(current, nowMs);
  const weight = SIGNAL_WEIGHTS[signal.type] ?? 1.5;

  const nextGenres = { ...decayed.genres };
  const nextToolCats = { ...decayed.toolCategories };
  const nextCities = { ...decayed.cities };
  const nextDepts = { ...decayed.departments };
  const nextTags = { ...decayed.tags };

  for (const g of signal.genres ?? []) addWeight(nextGenres, g, weight);
  for (const tc of signal.toolCategories ?? []) addWeight(nextToolCats, tc, weight);
  for (const c of signal.cities ?? []) addWeight(nextCities, c, weight * 0.75);
  for (const t of signal.tags ?? []) addWeight(nextTags, t, weight * 0.6);
  if (signal.department) addWeight(nextDepts, signal.department, weight);

  if (signal.text && signal.text.trim().length > 1) {
    const extracted = extractKeywordsFromText(signal.text);
    for (const g of extracted.genres) addWeight(nextGenres, g, weight * 0.85);
    for (const tc of extracted.toolCategories) addWeight(nextToolCats, tc, weight * 0.85);
    for (const c of extracted.cities) addWeight(nextCities, c, weight * 0.65);
  }

  const nextRecent: LoggedSignal[] = [
    { type: signal.type, label: signal.label.slice(0, 80), timestampMs: nowMs },
    ...decayed.recentSignals,
  ].slice(0, 16);

  return {
    genres: nextGenres,
    toolCategories: nextToolCats,
    cities: nextCities,
    departments: nextDepts,
    tags: nextTags,
    recentSignals: nextRecent,
    totalInteractions: decayed.totalInteractions + 1,
    updatedAtMs: nowMs,
  };
}

function dimensionLabelFor(dim: InterestDimension): string {
  switch (dim) {
    case 'genre':
      return 'Genre';
    case 'tool_category':
      return 'Toolkit';
    case 'city':
      return 'Hub';
    case 'department':
      return 'Workflow';
    case 'tag':
      return 'Tag';
  }
}

export function getTopInterests(profile: InterestProfile, limit = 6): RankedInterest[] {
  const candidates: Array<{ key: string; label: string; dimension: InterestDimension; score: number }> = [];

  for (const [k, v] of Object.entries(profile.genres)) {
    candidates.push({ key: `genre:${k}`, label: titleCaseLabel(k), dimension: 'genre', score: v });
  }
  for (const [k, v] of Object.entries(profile.toolCategories)) {
    candidates.push({
      key: `tool_category:${k}`,
      label: titleCaseLabel(k),
      dimension: 'tool_category',
      score: v,
    });
  }
  for (const [k, v] of Object.entries(profile.cities)) {
    candidates.push({ key: `city:${k}`, label: titleCaseLabel(k), dimension: 'city', score: v });
  }
  for (const [k, v] of Object.entries(profile.departments)) {
    if (k === 'home') continue;
    candidates.push({
      key: `department:${k}`,
      label: getDepartmentDisplayName(k),
      dimension: 'department',
      score: v,
    });
  }
  for (const [k, v] of Object.entries(profile.tags)) {
    candidates.push({ key: `tag:${k}`, label: `#${k}`, dimension: 'tag', score: v });
  }

  candidates.sort((a, b) => b.score - a.score);
  const top = candidates.slice(0, limit);
  const maxScore = top[0]?.score ?? 1;

  return top.map((item) => ({
    ...item,
    dimensionLabel: dimensionLabelFor(item.dimension),
    percentage: Math.max(8, Math.min(100, Math.round((item.score / maxScore) * 100))),
  }));
}

export function buildAdaptiveSuggestions(params: {
  profile: InterestProfile;
  activeDept: string;
  tracks: CatalogTrack[];
  tools: CreatorToolItem[];
  artists: ArtistProfile[];
  dailyUpdates?: DailyUpdateItem[];
  limit?: number;
}): AdaptiveSuggestion[] {
  const { profile, activeDept, tracks, tools, artists, limit = 5 } = params;

  const trackCandidates: AdaptiveSuggestion[] = tracks.map((track) => {
    const gKey = track.genre.toLowerCase();
    const cKey = track.city.toLowerCase();
    const genreAff = profile.genres[gKey] ?? 0;
    const cityAff = profile.cities[cKey] ?? 0;
    const popularityBase = Math.min(2.5, track.likes / 2500);
    const contextBonus = activeDept === 'music-studio' || activeDept === 'home' ? 1.5 : 0.4;
    const score = Number((genreAff * 2.2 + cityAff * 1.4 + popularityBase + contextBonus).toFixed(2));

    let reason = `Trending ${track.genre} from ${track.city}`;
    if (genreAff > 0 && cityAff > 0) {
      reason = `Matches your interest in ${track.genre} & ${track.city}`;
    } else if (genreAff > 0) {
      reason = `Based on your interest in ${track.genre}`;
    } else if (cityAff > 0) {
      reason = `Popular in ${track.city}, a hub you follow`;
    }

    return {
      id: `sug-track-${track.id}`,
      kind: 'track',
      title: track.title,
      subtitle: `${track.artistName} · ${track.genre} · ${track.bpm} BPM`,
      reason,
      actionLabel: 'Stream',
      score,
      targetId: track.id,
      targetDept: 'home',
      targetQuery: track.title,
    };
  });

  const toolCandidates: AdaptiveSuggestion[] = tools.map((tool) => {
    const catAff = profile.toolCategories[tool.category] ?? 0;
    const tagAff = tool.tags.reduce((acc, tag) => acc + (profile.tags[tag.toLowerCase()] ?? 0), 0);
    const genreMatch = tool.tags.reduce((acc, tag) => acc + (profile.genres[tag.toLowerCase()] ?? 0), 0);
    const popBase = Math.min(2.2, tool.savesCount / 180);
    const contextBonus =
      activeDept === 'creator-gear' || activeDept === 'music-studio' || activeDept === 'artist-profile'
        ? 1.8
        : 0.4;
    const score = Number((catAff * 2.4 + tagAff * 1.2 + genreMatch * 1.3 + popBase + contextBonus).toFixed(2));

    const catLabel = titleCaseLabel(tool.category);
    let reason = `Saved by ${tool.savesCount} creators for ${tool.trackTitle}`;
    if (catAff > 0 && genreMatch > 0) {
      reason = `Matches your ${catLabel} & sound preferences`;
    } else if (catAff > 0) {
      reason = `Tailored to your interest in ${catLabel} tools`;
    } else if (tagAff > 0 || genreMatch > 0) {
      reason = `Tagged to match sounds you explored`;
    }

    return {
      id: `sug-tool-${tool.id}`,
      kind: 'tool',
      title: tool.name,
      subtitle: `${catLabel} · Used on ${tool.trackTitle}`,
      reason,
      actionLabel: 'Inspect',
      score,
      targetId: tool.id,
      targetDept: 'creator-gear',
      targetQuery: tool.name,
    };
  });

  const artistCandidates: AdaptiveSuggestion[] = artists.map((artist) => {
    const gAff = artist.genres.reduce((acc, g) => acc + (profile.genres[g.toLowerCase()] ?? 0), 0);
    const cAff = profile.cities[artist.city.toLowerCase()] ?? 0;
    const contextBonus = activeDept === 'artist-profile' || activeDept === 'community' ? 1.8 : 0.3;
    const score = Number((gAff * 1.8 + cAff * 1.5 + contextBonus + 0.8).toFixed(2));

    const reason =
      gAff > 0
        ? `Creates ${artist.genres.join(' / ')} matching your taste`
        : cAff > 0
          ? `Active creator in ${artist.city}`
          : `Featured ${artist.city} creator · ${artist.primaryDaw}`;

    return {
      id: `sug-artist-${artist.id}`,
      kind: 'artist',
      title: artist.name,
      subtitle: `${artist.role} · ${artist.city}`,
      reason,
      actionLabel: 'Profile',
      score,
      targetId: artist.id,
      targetDept: 'artist-profile',
      targetQuery: artist.id,
    };
  });

  const workflowCandidates: AdaptiveSuggestion[] = WORKFLOW_ACTIONS.filter(
    (wf) => wf.dept !== activeDept,
  ).map((wf) => {
    const deptAff = profile.departments[wf.dept] ?? 0;
    const pairsHere = wf.pairsWith.includes(activeDept) ? 2.4 : 0.3;
    const score = Number((pairsHere + deptAff * 0.9 + 1.0).toFixed(2));

    return {
      id: `sug-${wf.id}`,
      kind: 'workflow',
      title: wf.title,
      subtitle: wf.subtitle,
      reason: wf.pairsWith.includes(activeDept)
        ? `Smart next step from ${getDepartmentDisplayName(activeDept)}`
        : wf.defaultReason,
      actionLabel: wf.actionLabel,
      score,
      targetDept: wf.dept,
    };
  });

  trackCandidates.sort((a, b) => b.score - a.score);
  toolCandidates.sort((a, b) => b.score - a.score);
  artistCandidates.sort((a, b) => b.score - a.score);
  workflowCandidates.sort((a, b) => b.score - a.score);

  // Diversity-aware selection: pick best representative from each dimension first, then fill by highest score
  const picked: AdaptiveSuggestion[] = [];
  const usedIds = new Set<string>();
  const addIfPresent = (item?: AdaptiveSuggestion) => {
    if (!item || usedIds.has(item.id)) return;
    picked.push(item);
    usedIds.add(item.id);
  };

  if (activeDept === 'creator-gear') {
    addIfPresent(toolCandidates[0]);
    addIfPresent(workflowCandidates[0]);
    addIfPresent(artistCandidates[0]);
    addIfPresent(trackCandidates[0]);
  } else if (activeDept === 'copyright' || activeDept === 'distribution' || activeDept === 'marketing') {
    addIfPresent(workflowCandidates[0]);
    addIfPresent(trackCandidates[0]);
    addIfPresent(toolCandidates[0]);
    addIfPresent(artistCandidates[0]);
  } else {
    addIfPresent(trackCandidates[0]);
    addIfPresent(toolCandidates[0]);
    addIfPresent(workflowCandidates[0]);
    addIfPresent(artistCandidates[0]);
  }

  const remainder = [...trackCandidates, ...toolCandidates, ...artistCandidates, ...workflowCandidates]
    .filter((item) => !usedIds.has(item.id))
    .sort((a, b) => b.score - a.score);

  for (const item of remainder) {
    if (picked.length >= limit) break;
    addIfPresent(item);
  }

  return picked.slice(0, limit);
}

export function buildAdaptiveAgentContext(params: {
  profile: InterestProfile;
  activeDept: string;
  currentTrackTitle?: string | null;
  suggestions: AdaptiveSuggestion[];
}): string {
  const { profile, activeDept, currentTrackTitle, suggestions } = params;
  const top = getTopInterests(profile, 5);
  const topSummary =
    top.length > 0
      ? top.map((t) => `${t.label} (${t.dimensionLabel})`).join(', ')
      : 'No strong signals yet (cold-start discovery mode)';
  const sugSummary = suggestions
    .slice(0, 3)
    .map((s) => `${s.title} [${s.kind}]`)
    .join('; ');
  const recent = profile.recentSignals
    .slice(0, 4)
    .map((s) => s.label)
    .join('; ');

  return [
    `Active user workflow: ${getDepartmentDisplayName(activeDept)}.`,
    currentTrackTitle ? `Currently loaded track: ${currentTrackTitle}.` : '',
    `Learned adaptive interests (${profile.totalInteractions} signals): ${topSummary}.`,
    recent ? `Recent actions: ${recent}.` : '',
    sugSummary ? `Top adaptive suggestions right now: ${sugSummary}.` : '',
    'Use this context naturally to guide their current workflow and proactively offer 1 relevant next step inside PowerDev Hub when helpful. Keep answers crisp and practical.',
  ]
    .filter(Boolean)
    .join(' ');
}

export function getContextualQuickPrompts(
  activeDept: string,
  topInterests: RankedInterest[],
): string[] {
  const topLabel = topInterests[0]?.label;
  const interestPrompt = topLabel
    ? `Suggest tracks & tools for ${topLabel}`
    : 'Recommend trending SA tools for me';

  switch (activeDept) {
    case 'music-studio':
      return ['Suggest BPM & synth patch', interestPrompt, 'Checklist before exporting stems'];
    case 'creator-gear':
      return ['Best free plugins for my sound', interestPrompt, 'How to tag my track toolkit'];
    case 'daily-feed':
      return ['Write a BTS setup caption', '3 short-video studio hook ideas', interestPrompt];
    case 'copyright':
    case 'distribution':
      return ['Explain SAMRO vs CAPASSO splits', 'Release checklist with ISRC', interestPrompt];
    case 'writers-room':
      return ['Write an Amapiano chorus hook', 'Structure my verse & bridge', interestPrompt];
    case 'artist-profile':
      return ['How to showcase my Creator Toolkit', 'Draft a short artist bio', interestPrompt];
    default:
      return [interestPrompt, 'Guide my next release step', 'Compare free vs paid DAW plugins'];
  }
}

export function buildMainCopilotFallbackReply(params: {
  message: string;
  activeDept: string;
  profile: InterestProfile;
  suggestions: AdaptiveSuggestion[];
}): string {
  const { message, activeDept, profile, suggestions } = params;
  const top = getTopInterests(profile, 3);
  const interestText =
    top.length > 0 ? top.map((i) => i.label).join(', ') : 'Amapiano, Plugins, and Studio Setup';
  const nextPick = suggestions[0];
  const deptName = getDepartmentDisplayName(activeDept);

  return (
    `In ${deptName}, here is your adaptive suggestion based on ${interestText}: ` +
    (nextPick
      ? `check out **${nextPick.title}** (${nextPick.reason}). `
      : 'explore the Creator Toolkit and AI Music Studio. ') +
    `For "${message.trim().slice(0, 60)}", outline your immediate milestone, tag the exact plugins/instruments you use, and share a short BTS update to build discovery.`
  );
}
