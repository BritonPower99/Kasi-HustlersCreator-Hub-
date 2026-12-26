export type ToolCategory = 'plugin' | 'instrument' | 'daw' | 'hardware' | 'sample_pack' | 'software';
export type DailyPostType = 'setup_photo' | 'short_video' | 'lifestyle_note';
export type ToolSortMode = 'newest' | 'most_saved' | 'most_discussed';
export type AgentCategory = 'assistant' | 'social' | 'community' | 'music';
export type AgentTone = 'elegant' | 'playful' | 'bold';

export interface StudioAgentConfig {
  id: string;
  name: string;
  roleTitle: string;
  category: AgentCategory;
  personality: number; // 0 (precise) .. 100 (creative)
  tone: AgentTone;
  voiceReplies: boolean;
  enabledTools: string[];
  systemSummary: string;
}

export interface CreatorToolItem {
  id: string;
  authorId: string;
  authorName: string;
  name: string;
  category: ToolCategory;
  trackTitle: string;
  description: string;
  resourceUrl: string;
  priceLabel: string;
  tags: string[];
  savesCount: number;
  createdAtLabel: string;
}

export interface ToolQuestionItem {
  id: string;
  toolId: string;
  authorId: string;
  authorName: string;
  question: string;
  answer?: string;
  answeredByName?: string;
  createdAtLabel: string;
  answeredAtLabel?: string;
}

export interface DailyUpdateItem {
  id: string;
  authorId: string;
  authorName: string;
  authorHandle: string;
  authorCity: string;
  postType: DailyPostType;
  caption: string;
  setupSummary: string;
  mediaUrl?: string;
  tags: string[];
  likesCount: number;
  commentsCount: number;
  createdAtLabel: string;
}

export interface SplitContributor {
  name: string;
  role: string;
  percentage: number;
}

export interface RoyaltyBreakdownResult {
  valid: boolean;
  totalPercentage: number;
  error?: string;
  grossZar: number;
  streamsZar: number;
  samroPerformanceZar: number;
  capassoMechanicalZar: number;
  syncLicensingZar: number;
  payouts: Array<{ name: string; role: string; percentage: number; amountZar: number }>;
}

export function isValidHttpsUrl(url: string): boolean {
  const trimmed = url.trim();
  if (!trimmed.startsWith('https://')) return false;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' && parsed.hostname.includes('.');
  } catch {
    return false;
  }
}

export function isValidIsrc(isrc: string): boolean {
  return /^[A-Z]{2}-[A-Z0-9]{3}-[0-9]{2}-[0-9]{5}$/.test(isrc.trim());
}

export function parseTagList(raw: string): string[] {
  return raw
    .split(',')
    .map((t) => t.trim().replace(/^#/, ''))
    .filter((t) => t.length > 0 && t.length <= 32)
    .slice(0, 6);
}

export function validateCreatorToolInput(input: {
  name: string;
  category: string;
  trackTitle: string;
  description: string;
  resourceUrl: string;
  tags: string[];
}): { valid: boolean; error?: string } {
  if (input.name.trim().length < 2 || input.name.trim().length > 100) {
    return { valid: false, error: 'Resource name must be between 2 and 100 characters.' };
  }
  if (!['plugin', 'instrument', 'daw', 'hardware', 'sample_pack', 'software'].includes(input.category)) {
    return { valid: false, error: 'Select a valid gear category (Plugin, Instrument, DAW, Hardware, Sample Pack, or Software).' };
  }
  if (input.trackTitle.trim().length < 1 || input.trackTitle.trim().length > 120) {
    return { valid: false, error: 'Specify the original track title this tool was used on.' };
  }
  if (input.description.trim().length < 4 || input.description.trim().length > 500) {
    return { valid: false, error: 'Provide a short note on how you used it (4–500 characters).' };
  }
  if (!isValidHttpsUrl(input.resourceUrl)) {
    return { valid: false, error: 'Resource link must be a valid https:// URL.' };
  }
  if (input.tags.length > 6) {
    return { valid: false, error: 'Use up to 6 tags.' };
  }
  return { valid: true };
}

export function validateToolQuestionInput(question: string): { valid: boolean; error?: string } {
  const trimmed = question.trim();
  if (trimmed.length < 4) {
    return { valid: false, error: 'Ask a question with at least 4 characters.' };
  }
  if (trimmed.length > 500) {
    return { valid: false, error: 'Questions must be 500 characters or fewer.' };
  }
  return { valid: true };
}

export function validateToolAnswerInput(answer: string): { valid: boolean; error?: string } {
  const trimmed = answer.trim();
  if (trimmed.length < 2) {
    return { valid: false, error: 'Reply must be at least 2 characters.' };
  }
  if (trimmed.length > 800) {
    return { valid: false, error: 'Reply must be 800 characters or fewer.' };
  }
  return { valid: true };
}

export function getToolCategoryLabel(category: ToolCategory): string {
  switch (category) {
    case 'instrument':
      return 'Instrument';
    case 'daw':
      return 'DAW';
    case 'plugin':
      return 'Plugin';
    case 'hardware':
      return 'Hardware';
    case 'sample_pack':
      return 'Sample Pack';
    case 'software':
      return 'Software';
  }
}

export function getToolCategoryCounts(tools: CreatorToolItem[]): Record<ToolCategory | 'all', number> {
  const counts: Record<ToolCategory | 'all', number> = {
    all: tools.length,
    plugin: 0,
    instrument: 0,
    daw: 0,
    hardware: 0,
    sample_pack: 0,
    software: 0,
  };
  for (const tool of tools) {
    counts[tool.category] = (counts[tool.category] ?? 0) + 1;
  }
  return counts;
}

export function getToolsForTrack(tools: CreatorToolItem[], trackTitle: string): CreatorToolItem[] {
  const key = trackTitle.trim().toLowerCase();
  if (!key) return [];
  return tools.filter((t) => t.trackTitle.trim().toLowerCase() === key);
}

export function getPersonalityLabel(value: number): string {
  const clamped = Math.max(0, Math.min(100, Math.round(value)));
  if (clamped < 35) return 'Precise';
  if (clamped > 65) return 'Creative';
  return 'Balanced';
}

export function buildAgentSystemInstruction(config: StudioAgentConfig): string {
  const styleLabel = getPersonalityLabel(config.personality);
  const toolsList = config.enabledTools.length > 0 ? config.enabledTools.join(', ') : 'Core Studio Knowledge';
  return (
    `You are ${config.name}, a ${config.roleTitle} inside South Africa's PowerDev Music & Entertainment Hub. ` +
    `Tone: ${config.tone}. Style: ${styleLabel} (${Math.round(config.personality)}% creativity). ` +
    `Active studio tools: ${toolsList}. ` +
    `Core mission: ${config.systemSummary} ` +
    `Respond concisely and helpfully for independent South African artists, producers, filmmakers, and fans.`
  );
}

export function buildOfflineAgentReply(config: StudioAgentConfig, prompt: string): string {
  const lower = prompt.toLowerCase();
  const tonePrefix =
    config.tone === 'bold'
      ? `[${config.name} · Direct Brief]`
      : config.tone === 'playful'
        ? `[${config.name} · Let’s build]`
        : `[${config.name}]`;
  const style = getPersonalityLabel(config.personality);
  const activeTools = config.enabledTools.length > 0 ? config.enabledTools.join(' · ') : 'Studio Notes';

  if (lower.includes('caption') || lower.includes('bts') || lower.includes('post')) {
    return `${tonePrefix} Draft BTS caption (${style}): "Late session rewiring the monitors and dialing in our log-drum bounce before export. Drop a question if you want our plugin chain or synth patch." Tools active: ${activeTools}.`;
  }
  if (lower.includes('plugin') || lower.includes('toolkit') || lower.includes('gear') || lower.includes('daw')) {
    return `${tonePrefix} Starter toolkit suggestion (${style}): Pair FL Studio 24 or REAPER 7 with Vital (free wavetable synth), Fruity DX10 for log-drum transients, and Audient iD14 MkII for clean vocals. Tag every item inside your Creator Toolkit so fans can discover it.`;
  }
  if (lower.includes('hook') || lower.includes('verse') || lower.includes('lyric') || lower.includes('song')) {
    return `${tonePrefix} Hook spark (${style}): "From Orlando nights to the global stream / Every split locked tight, chasing the dream / Sub rolling deep under midnight gold / Independent masters, story untold." Use the AI Writers' Room for full verses.`;
  }
  return `${tonePrefix} Plan (${style} · ${activeTools}): 1) Outline your session goal for "${prompt.trim().slice(0, 60)}". 2) Tag the exact plugins, instruments, and software on the track post. 3) Share a 30s BTS setup update and prep your ISRC & split sheet before release.`;
}

export function validateDailyUpdateInput(input: {
  postType: string;
  caption: string;
  authorCity: string;
  tags: string[];
  mediaUrl?: string;
}): { valid: boolean; error?: string } {
  if (!['setup_photo', 'short_video', 'lifestyle_note'].includes(input.postType)) {
    return { valid: false, error: 'Select a valid update format.' };
  }
  if (input.caption.trim().length < 4 || input.caption.trim().length > 800) {
    return { valid: false, error: 'Update caption must be between 4 and 800 characters.' };
  }
  if (input.authorCity.trim().length < 2 || input.authorCity.trim().length > 60) {
    return { valid: false, error: 'Include your city or township hub.' };
  }
  if (input.mediaUrl && input.mediaUrl.trim().length > 0) {
    const trimmed = input.mediaUrl.trim();
    const isSafeRelativeAsset = trimmed.startsWith('/src/assets/images/') || trimmed.startsWith('/api/media/');
    if (!isSafeRelativeAsset && !isValidHttpsUrl(trimmed)) {
      return { valid: false, error: 'Media URL must start with https:// or select a studio preset.' };
    }
  }
  if (input.tags.length > 6) {
    return { valid: false, error: 'Limit tags to 6 items.' };
  }
  return { valid: true };
}

export function validateReleaseInput(input: {
  title: string;
  isrc: string;
  masterOwner: string;
  splits: SplitContributor[];
}): { valid: boolean; error?: string } {
  if (input.title.trim().length < 2 || input.title.trim().length > 120) {
    return { valid: false, error: 'Release title must be at least 2 characters.' };
  }
  if (!isValidIsrc(input.isrc)) {
    return { valid: false, error: 'ISRC must follow ZA-XXX-YY-NNNNN format (e.g. ZA-PWR-26-00104).' };
  }
  if (input.masterOwner.trim().length < 2) {
    return { valid: false, error: 'Enter the master recording rights holder.' };
  }
  const splitSum = input.splits.reduce((acc, s) => acc + Number(s.percentage || 0), 0);
  if (Math.abs(splitSum - 100) > 0.01) {
    return { valid: false, error: `Collaborator splits must total 100% (currently ${splitSum}%).` };
  }
  return { valid: true };
}

export function filterCreatorTools(
  tools: CreatorToolItem[],
  options: {
    category?: ToolCategory | 'all';
    query?: string;
    tag?: string;
    authorName?: string;
    sortBy?: ToolSortMode;
    questionCounts?: Record<string, number>;
  },
): CreatorToolItem[] {
  const q = (options.query ?? '').trim().toLowerCase();
  const tag = (options.tag ?? '').trim().toLowerCase();
  const author = (options.authorName ?? '').trim().toLowerCase();

  const matched = tools.filter((tool) => {
    if (options.category && options.category !== 'all' && tool.category !== options.category) {
      return false;
    }
    if (author && author !== 'all artists' && tool.authorName.trim().toLowerCase() !== author) {
      return false;
    }
    if (tag && !tool.tags.some((t) => t.toLowerCase() === tag)) {
      return false;
    }
    if (q) {
      const hay = `${tool.name} ${tool.category} ${tool.trackTitle} ${tool.authorName} ${tool.description} ${tool.tags.join(' ')}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  if (options.sortBy === 'most_saved') {
    return [...matched].sort((a, b) => b.savesCount - a.savesCount);
  }
  if (options.sortBy === 'most_discussed' && options.questionCounts) {
    const qCounts = options.questionCounts;
    return [...matched].sort((a, b) => (qCounts[b.id] ?? 0) - (qCounts[a.id] ?? 0) || b.savesCount - a.savesCount);
  }
  return matched;
}

export function filterDailyUpdates(
  posts: DailyUpdateItem[],
  options: { postType?: DailyPostType | 'all'; city?: string; query?: string },
): DailyUpdateItem[] {
  const q = (options.query ?? '').trim().toLowerCase();
  const city = (options.city ?? 'All Hubs').trim().toLowerCase();

  return posts.filter((post) => {
    if (options.postType && options.postType !== 'all' && post.postType !== options.postType) {
      return false;
    }
    if (city !== 'all hubs' && post.authorCity.toLowerCase() !== city) {
      return false;
    }
    if (q) {
      const hay = `${post.authorName} ${post.authorCity} ${post.caption} ${post.setupSummary} ${post.tags.join(' ')}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}

export function calculateRoyaltySplits(grossZar: number, splits: SplitContributor[]): RoyaltyBreakdownResult {
  const safeGross = Number.isFinite(grossZar) && grossZar >= 0 ? grossZar : 0;
  const totalPercentage = splits.reduce((sum, item) => sum + Number(item.percentage || 0), 0);
  const valid = Math.abs(totalPercentage - 100) <= 0.01 && splits.length > 0;

  const streamsZar = Number((safeGross * 0.48).toFixed(2));
  const samroPerformanceZar = Number((safeGross * 0.22).toFixed(2));
  const capassoMechanicalZar = Number((safeGross * 0.16).toFixed(2));
  const syncLicensingZar = Number((safeGross - streamsZar - samroPerformanceZar - capassoMechanicalZar).toFixed(2));

  const payouts = splits.map((s) => ({
    name: s.name,
    role: s.role,
    percentage: s.percentage,
    amountZar: Number(((safeGross * s.percentage) / 100).toFixed(2)),
  }));

  return {
    valid,
    totalPercentage,
    error: valid ? undefined : `Splits must equal 100% (currently ${totalPercentage}%).`,
    grossZar: safeGross,
    streamsZar,
    samroPerformanceZar,
    capassoMechanicalZar,
    syncLicensingZar,
    payouts,
  };
}

export function formatTimecode(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(Number.isFinite(totalSeconds) ? totalSeconds : 0));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function formatZar(amount: number): string {
  return `R ${amount.toLocaleString('en-ZA', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}
