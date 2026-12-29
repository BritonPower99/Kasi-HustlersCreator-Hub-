/**
 * Pure, testable planning logic and South African music-industry templates
 * for Google Workspace per-source features and automations.
 * Zero network calls, zero mocked Workspace records.
 */

export interface TriageRule {
  labelName: string;
  keywords: string[];
  archiveMatch?: boolean;
}

export interface GmailTriageSuggestion {
  messageId: string;
  subject: string;
  from: string;
  suggestedLabel: string;
  archive: boolean;
  matchedKeyword: string;
}

export const DEFAULT_GMAIL_TRIAGE_RULES: TriageRule[] = [
  { labelName: 'Bookings', keywords: ['booking', 'gig', 'show', 'lineup', 'festival', 'venue', 'performance'] },
  { labelName: 'Royalties', keywords: ['samro', 'capasso', 'sampra', 'royalt', 'payout', 'statement', 'split'] },
  { labelName: 'Sync & Licensing', keywords: ['sync', 'license', 'licensing', 'placement', 'commercial', 'brief'] },
  { labelName: 'Press & Promo', keywords: ['press', 'interview', 'radio', 'playlist', 'feature', 'epk'] },
  { labelName: 'Archive / Newsletters', keywords: ['unsubscribe', 'newsletter', 'weekly digest'], archiveMatch: true },
];

export function planGmailAutoTriage(
  messages: Array<{ id: string; subject: string; from: string; snippet: string }>,
  rules: TriageRule[] = DEFAULT_GMAIL_TRIAGE_RULES,
): GmailTriageSuggestion[] {
  const suggestions: GmailTriageSuggestion[] = [];
  for (const msg of messages) {
    const haystack = `${msg.subject} ${msg.from} ${msg.snippet}`.toLowerCase();
    for (const rule of rules) {
      const matched = rule.keywords.find((kw) => haystack.includes(kw.toLowerCase()));
      if (matched) {
        suggestions.push({
          messageId: msg.id,
          subject: msg.subject,
          from: msg.from,
          suggestedLabel: rule.labelName,
          archive: Boolean(rule.archiveMatch),
          matchedKeyword: matched,
        });
        break;
      }
    }
  }
  return suggestions;
}

export const GMAIL_OUTREACH_TEMPLATES: Array<{
  id: string;
  label: string;
  subject: string;
  body: string;
}> = [
  {
    id: 'booking-pitch',
    label: 'Booking Pitch',
    subject: 'Live Booking Inquiry — [Artist Name] ([City])',
    body: 'Sawubona / Hello,\n\nI am reaching out regarding upcoming live performance dates for [Artist Name]. Our latest single is out now and we would love to discuss booking availability, tech rider details, and fees.\n\nEPK & Audio Link: [Paste Drive/Slides link]\nPreferred Dates: [Insert dates]\n\nKind regards,\n[Your Name]',
  },
  {
    id: 'sync-followup',
    label: 'Sync License Follow-Up',
    subject: 'Sync Clearance Follow-Up — [Track Title]',
    body: 'Hello,\n\nFollowing up on our track submission "[Track Title]" (One-Stop / Master + Publishing cleared). Stems, instrumental, and split sheet documentation are ready in Google Drive upon request.\n\nBest,\n[Your Name]',
  },
  {
    id: 'split-sheet-req',
    label: 'Split-Sheet Request',
    subject: 'Action Required: Split Sheet for "[Track Title]"',
    body: 'Hey team,\n\nThanks for a great session on "[Track Title]". Please review and confirm your songwriter/producer split percentage, PRO affiliation (SAMRO / CAPASSO / SAMPRA), and full legal name in the linked Google Doc before we submit distribution metadata.\n\nDoc link: [Paste Google Doc link]\n\nSalute,\n[Your Name]',
  },
];

export function buildReleaseFolderNames(releaseTitle: string): {
  rootName: string;
  subfolders: string[];
} {
  const clean = releaseTitle.trim() || 'Untitled Release';
  return {
    rootName: `${clean} — Release Kit`,
    subfolders: [
      '01 Masters & Stems',
      '02 Cover Art & Visuals',
      '03 Split Sheets & Rights',
      '04 Press & EPK',
    ],
  };
}

export interface RolloutEventPlan {
  summary: string;
  description: string;
  startIso: string;
  endIso: string;
}

export function buildReleaseRolloutSchedule(
  releaseTitle: string,
  releaseDateYmd: string,
): RolloutEventPlan[] {
  const cleanTitle = releaseTitle.trim() || 'New Single';
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(releaseDateYmd.trim());
  if (!match) {
    throw new Error('Please choose a valid release date (YYYY-MM-DD).');
  }
  const baseYear = Number(match[1]);
  const baseMonth = Number(match[2]) - 1;
  const baseDay = Number(match[3]);

  const milestones: Array<{ offsetDays: number; hour: number; durationHrs: number; suffix: string; note: string }> = [
    {
      offsetDays: -14,
      hour: 10,
      durationHrs: 2,
      suffix: 'Teaser Shoot & Cover Art Lock',
      note: `Record 30s BTS studio reel and lock 1:1 sleeve artwork for "${cleanTitle}".`,
    },
    {
      offsetDays: -7,
      hour: 11,
      durationHrs: 1,
      suffix: 'Pre-Save & Radio Pitch Push',
      note: `Send EPK outreach emails and launch pre-save link for "${cleanTitle}".`,
    },
    {
      offsetDays: -1,
      hour: 14,
      durationHrs: 1,
      suffix: 'Final Master & Rights Check',
      note: `Verify WAV master, ISRC, SAMRO/CAPASSO split sheet, and DSP delivery for "${cleanTitle}".`,
    },
    {
      offsetDays: 0,
      hour: 18,
      durationHrs: 2,
      suffix: 'Release Day Listening Session',
      note: `Official drop day celebration & live listening room for "${cleanTitle}".`,
    },
  ];

  return milestones.map((m) => {
    const start = new Date(Date.UTC(baseYear, baseMonth, baseDay + m.offsetDays, m.hour, 0, 0));
    const end = new Date(start.getTime() + m.durationHrs * 60 * 60 * 1000);
    return {
      summary: `${cleanTitle}: ${m.suffix}`,
      description: m.note,
      startIso: start.toISOString(),
      endIso: end.toISOString(),
    };
  });
}

export interface BusyInterval {
  start: string;
  end: string;
}

export interface FreeSlot {
  startIso: string;
  endIso: string;
  durationMinutes: number;
}

export function findOpenStudioSlots(
  busy: BusyInterval[],
  windowStartIso: string,
  windowEndIso: string,
  minSlotMinutes = 60,
): FreeSlot[] {
  const winStart = new Date(windowStartIso).getTime();
  const winEnd = new Date(windowEndIso).getTime();
  if (Number.isNaN(winStart) || Number.isNaN(winEnd) || winEnd <= winStart) {
    return [];
  }

  const normalized = busy
    .map((b) => ({
      start: Math.max(winStart, new Date(b.start).getTime()),
      end: Math.min(winEnd, new Date(b.end).getTime()),
    }))
    .filter((b) => !Number.isNaN(b.start) && !Number.isNaN(b.end) && b.end > b.start)
    .sort((a, b) => a.start - b.start);

  const merged: Array<{ start: number; end: number }> = [];
  for (const iv of normalized) {
    const last = merged[merged.length - 1];
    if (last && iv.start <= last.end) {
      last.end = Math.max(last.end, iv.end);
    } else {
      merged.push({ ...iv });
    }
  }

  const slots: FreeSlot[] = [];
  let cursor = winStart;
  for (const block of merged) {
    const gapMin = Math.floor((block.start - cursor) / 60000);
    if (gapMin >= minSlotMinutes) {
      slots.push({
        startIso: new Date(cursor).toISOString(),
        endIso: new Date(block.start).toISOString(),
        durationMinutes: gapMin,
      });
    }
    cursor = Math.max(cursor, block.end);
  }
  const trailingMin = Math.floor((winEnd - cursor) / 60000);
  if (trailingMin >= minSlotMinutes) {
    slots.push({
      startIso: new Date(cursor).toISOString(),
      endIso: new Date(winEnd).toISOString(),
      durationMinutes: trailingMin,
    });
  }
  return slots;
}

export const DOC_INDUSTRY_TEMPLATES: Array<{
  id: string;
  label: string;
  defaultTitle: string;
  body: string;
}> = [
  {
    id: 'split-sheet',
    label: 'SA Split Sheet',
    defaultTitle: 'Split Sheet — [Track Title]',
    body: [
      'SOUTH AFRICAN MUSIC SPLIT SHEET AGREEMENT',
      'Track Title: __________________________',
      'Release Date: _________________________',
      'ISRC: _________________________________',
      'Master Recording Owner(s): ____________',
      '',
      'CONTRIBUTOR SPLITS (Must Total 100%)',
      '1. Legal Name: ____________ | Role: Composer/Producer | Split: ____% | PRO: SAMRO / CAPASSO / SAMPRA',
      '2. Legal Name: ____________ | Role: Lyricist/Vocalist | Split: ____% | PRO: SAMRO / CAPASSO / SAMPRA',
      '3. Legal Name: ____________ | Role: Feature/Session   | Split: ____% | PRO: SAMRO / CAPASSO / SAMPRA',
      '',
      'Signatures & Dates:',
      '______________________   ______________________',
    ].join('\n'),
  },
  {
    id: 'epk-bio',
    label: 'EPK Artist Bio',
    defaultTitle: 'EPK Bio — [Artist Name]',
    body: [
      'ELECTRONIC PRESS KIT (EPK)',
      'Artist / Act: _________________________',
      'City / Hub: ___________________________',
      'Genre / BPM Range: ____________________',
      '',
      'SHORT BIO (1 Paragraph)',
      '[Write a crisp 80-word story highlighting sound, township/city roots, and live energy.]',
      '',
      'KEY HIGHLIGHTS & CREDITS',
      '- Streaming / Radio Milestones:',
      '- Notable Shows / Festivals:',
      '- Studio Gear & Production Chain:',
      '',
      'BOOKING & PRESS CONTACT',
      'Email: ________________  Phone: ________________',
    ].join('\n'),
  },
  {
    id: 'video-treatment',
    label: 'Video Treatment',
    defaultTitle: 'Music Video Treatment — [Track Title]',
    body: [
      'VISUAL / MUSIC VIDEO TREATMENT',
      'Track: ________________   Director: ________________',
      'Locations: ____________________________',
      'Visual Mood & Palette: ________________',
      '',
      'STORYBOARD ACTS',
      'Intro (0:00–0:20):',
      'Verse 1 (0:20–0:55):',
      'Chorus Hook (0:55–1:25):',
      'Bridge / Climax:',
      'Outro & Credits:',
    ].join('\n'),
  },
  {
    id: 'sync-one-pager',
    label: 'Sync One-Pager',
    defaultTitle: 'Sync Licensing Sheet — [Track Title]',
    body: [
      'SYNC LICENSING ONE-PAGER',
      'Track: ______________ | BPM: ____ | Key: ____',
      'Clearance Status: [ ] One-Stop 100%  [ ] Split Clearance',
      'Mood / Tags: __________________________',
      'Available Stems: [ ] Full Mix  [ ] Instrumental  [ ] Acapella  [ ] 30s Cut',
      'Master & Publishing Contact: __________',
    ].join('\n'),
  },
];

export const SLIDES_DECK_TEMPLATES: Array<{
  id: string;
  label: string;
  defaultTitle: string;
  slides: Array<{ heading: string; body: string }>;
}> = [
  {
    id: 'epk-deck',
    label: 'EPK Pitch Deck',
    defaultTitle: 'EPK Pitch Deck — 2026',
    slides: [
      { heading: 'Artist Overview', body: 'Independent South African creator · Genre, City & Sonic Signature' },
      { heading: 'Sound & Discography', body: 'Featured singles, BPM/mood profile, and live streaming milestones' },
      { heading: 'Live Setup & Visuals', body: 'Stage rider highlights, recent shows, and behind-the-scenes production stack' },
      { heading: 'Bookings & Press Contact', body: 'Direct management email, social links, and upcoming release calendar' },
    ],
  },
  {
    id: 'sponsor-deck',
    label: 'Sponsor Proposal',
    defaultTitle: 'Event & Tour Sponsor Deck',
    slides: [
      { heading: 'Campaign Concept', body: 'Live experience & digital reach across township and metro hubs' },
      { heading: 'Audience Profile', body: 'Core listener demographics, cities, and community touchpoints' },
      { heading: 'Activation Packages', body: 'Headline stage branding, social reels, and VIP listening session access' },
    ],
  },
];

export const SHEET_TEMPLATES: Array<{
  id: string;
  label: string;
  defaultTitle: string;
  headers: string[];
  sampleNote?: string;
}> = [
  {
    id: 'royalty-tracker',
    label: 'SA Royalty & Split Tracker',
    defaultTitle: 'SA Release & Royalty Tracker',
    headers: ['Date', 'Release / Track', 'Source (SAMRO/CAPASSO/DSP)', 'Split %', 'Amount (ZAR)', 'Status', 'Notes'],
  },
  {
    id: 'booking-pipeline',
    label: 'Booking Pipeline Sheet',
    defaultTitle: 'Live Booking Pipeline',
    headers: ['Event Date', 'Event / Venue', 'City', 'Fee (ZAR)', 'Deposit Paid', 'Contact', 'Status'],
  },
  {
    id: 'release-budget',
    label: 'Release Budget Sheet',
    defaultTitle: 'Single / EP Budget Tracker',
    headers: ['Item', 'Category', 'Vendor / Studio', 'Planned (ZAR)', 'Actual (ZAR)', 'Paid?', 'Receipt Link'],
  },
];

export const SA_RELEASE_CHECKLIST: Array<{ title: string; notes: string }> = [
  { title: 'Lock 24-bit WAV Master & Clean Stems', notes: 'Export full mix, instrumental, acapella, and 30s social cut.' },
  { title: 'Finalize & Sign Split Sheet (100%)', notes: 'Confirm all producer, vocalist, and writer percentages in Google Docs.' },
  { title: 'Register Composition with SAMRO', notes: 'Submit writer/composer shares for performance royalties.' },
  { title: 'Register Mechanical Rights with CAPASSO', notes: 'Log publishing metadata for streaming & download mechanicals.' },
  { title: 'Assign ISRC & UPC Codes', notes: 'Attach codes to DSP delivery sheet before upload.' },
  { title: 'Approve 1:1 Cover Art & Press Bio', notes: 'Verify 3000x3000px sleeve and EPK pitch deck in Google Drive.' },
  { title: 'Publish 30s BTS Reel & Pre-Save Push', notes: 'Share studio setup breakdown on Daily BTS Feed + Gmail outreach.' },
];

export const FORM_TEMPLATES: Array<{
  id: string;
  label: string;
  defaultTitle: string;
  questions: Array<{ title: string; type: 'text' | 'paragraph' | 'choice'; options?: string[] }>;
}> = [
  {
    id: 'booking-inquiry',
    label: 'Booking Inquiry Form',
    defaultTitle: 'Live Booking Inquiry',
    questions: [
      { title: 'Promoter / Venue Name', type: 'text' },
      { title: 'Event City & Date', type: 'text' },
      { title: 'Performance Type', type: 'choice', options: ['DJ Set', 'Live Vocal Performance', 'Full Band', 'Hosting / Appearance'] },
      { title: 'Estimated Fee Range (ZAR) & Details', type: 'paragraph' },
    ],
  },
  {
    id: 'listening-rsvp',
    label: 'Listening Session RSVP',
    defaultTitle: 'Listening Session RSVP',
    questions: [
      { title: 'Full Name', type: 'text' },
      { title: 'Email or WhatsApp Contact', type: 'text' },
      { title: 'Attendance Mode', type: 'choice', options: ['In-Person Studio', 'Google Meet Live Stream'] },
      { title: 'Which sound are you most excited for?', type: 'paragraph' },
    ],
  },
  {
    id: 'fan-feedback',
    label: 'Fan Feedback Survey',
    defaultTitle: 'Release Feedback Survey',
    questions: [
      { title: 'Favourite Track on the Release', type: 'text' },
      { title: 'Would you buy limited merch or vinyl?', type: 'choice', options: ['Yes definitely', 'Maybe later', 'Digital streaming only'] },
      { title: 'Your City', type: 'text' },
      { title: 'Feedback or Collab Ideas', type: 'paragraph' },
    ],
  },
];

export const CONTACT_GROUP_KIT: string[] = [
  'Artists & Collabs',
  'Promoters & Venues',
  'Media & Radio',
  'Sync & Publishing',
];

export function classifyIndustryContactRole(contact: {
  displayName: string;
  email?: string;
  organization?: string;
  note?: string;
}): string {
  const text = `${contact.displayName} ${contact.email || ''} ${contact.organization || ''} ${contact.note || ''}`.toLowerCase();
  if (/samro|capasso|sampra|publish|sync|licens|legal/.test(text)) return 'Sync & Publishing';
  if (/radio|fm|press|media|blog|journal|pr\b|playlist/.test(text)) return 'Media & Radio';
  if (/venue|club|festival|promoter|booking|event|theatre|agent/.test(text)) return 'Promoters & Venues';
  if (/producer|vocal|artist|dj|singer|rapper|studio|engineer|mix/.test(text)) return 'Artists & Collabs';
  return 'General Industry';
}

