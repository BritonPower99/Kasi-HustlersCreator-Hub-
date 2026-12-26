import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildAgentSystemInstruction,
  buildOfflineAgentReply,
  calculateRoyaltySplits,
  filterCreatorTools,
  filterDailyUpdates,
  formatTimecode,
  getPersonalityLabel,
  getToolCategoryCounts,
  getToolCategoryLabel,
  getToolsForTrack,
  isValidHttpsUrl,
  isValidIsrc,
  parseTagList,
  validateCreatorToolInput,
  validateDailyUpdateInput,
  validateReleaseInput,
  validateToolAnswerInput,
  validateToolQuestionInput,
  type CreatorToolItem,
  type DailyUpdateItem,
} from './studioLogic';

test('URL and ISRC validators enforce strict security and format invariants', () => {
  assert.equal(isValidHttpsUrl('https://splice.com/packs/amapiano-log-drum'), true);
  assert.equal(isValidHttpsUrl('http://insecure.example.com'), false);
  assert.equal(isValidHttpsUrl('javascript:alert(1)'), false);

  assert.equal(isValidIsrc('ZA-PWR-26-00104'), true);
  assert.equal(isValidIsrc('ZA-12-00104'), false);
});

test('parseTagList strips hashes, trims whitespace, and caps at 6 tags', () => {
  const parsed = parseTagList(' #amapiano, log-drum, , mixing, eq, sub-bass, reverb, extra ');
  assert.deepEqual(parsed, ['amapiano', 'log-drum', 'mixing', 'eq', 'sub-bass', 'reverb']);
});

test('validateCreatorToolInput accepts daw category and rejects non-https links', () => {
  const badUrl = validateCreatorToolInput({
    name: 'LogDrum Pro VST',
    category: 'plugin',
    trackTitle: 'Orlando Dusk',
    description: 'Layered sub punch at 113 BPM.',
    resourceUrl: 'ftp://bad.link/vst',
    tags: ['amapiano'],
  });
  assert.equal(badUrl.valid, false);

  const ok = validateCreatorToolInput({
    name: 'LogDrum Pro VST',
    category: 'plugin',
    trackTitle: 'Orlando Dusk',
    description: 'Layered sub punch at 113 BPM.',
    resourceUrl: 'https://kasi-audio.co.za/logdrum-pro',
    tags: ['amapiano', 'bass'],
  });
  assert.equal(ok.valid, true);

  const okDaw = validateCreatorToolInput({
    name: 'FL Studio 24',
    category: 'daw',
    trackTitle: 'Orlando Dusk',
    description: 'Primary sequencer and piano roll for log-drum grooves.',
    resourceUrl: 'https://www.image-line.com/fl-studio/',
    tags: ['daw', 'amapiano'],
  });
  assert.equal(okDaw.valid, true);
  assert.equal(getToolCategoryLabel('daw'), 'DAW');
});

test('validateToolQuestionInput and validateToolAnswerInput enforce length bounds', () => {
  assert.equal(validateToolQuestionInput('hi').valid, false);
  assert.equal(validateToolQuestionInput('Which preset did you start with?').valid, true);
  assert.equal(validateToolAnswerInput('a').valid, false);
  assert.equal(validateToolAnswerInput('Started with E-Piano 1 and raised Attack to 28%.').valid, true);
});

test('filterCreatorTools filters by category, artist, tag, query, and sorts for discovery', () => {
  const tools: CreatorToolItem[] = [
    {
      id: 't1',
      authorId: 'u1',
      authorName: 'Kabelo M',
      name: 'Fruity DX10',
      category: 'plugin',
      trackTitle: 'Mamelodi Midnight',
      description: 'Classic log-drum transient shaping',
      resourceUrl: 'https://www.image-line.com',
      priceLabel: 'Included in DAW',
      tags: ['amapiano', 'log-drum'],
      savesCount: 42,
      createdAtLabel: '2h ago',
    },
    {
      id: 't2',
      authorId: 'u2',
      authorName: 'Nandi K',
      name: 'Audient iD14 MkII',
      category: 'hardware',
      trackTitle: 'Durban Harbour',
      description: 'Clean JFET DI and vocal preamps',
      resourceUrl: 'https://audient.com/products/audio-interfaces/id14',
      priceLabel: 'R 5,499',
      tags: ['interface', 'vocals'],
      savesCount: 88,
      createdAtLabel: '5h ago',
    },
    {
      id: 't3',
      authorId: 'u1',
      authorName: 'Kabelo M',
      name: 'FL Studio 24',
      category: 'daw',
      trackTitle: 'Mamelodi Midnight',
      description: 'Main production DAW',
      resourceUrl: 'https://www.image-line.com/fl-studio/',
      priceLabel: 'R 3,900',
      tags: ['daw', 'amapiano'],
      savesCount: 15,
      createdAtLabel: '1d ago',
    },
  ];

  assert.equal(filterCreatorTools(tools, { category: 'hardware' }).length, 1);
  assert.equal(filterCreatorTools(tools, { category: 'daw' })[0].id, 't3');
  assert.equal(filterCreatorTools(tools, { authorName: 'Kabelo M' }).length, 2);
  assert.equal(filterCreatorTools(tools, { tag: 'log-drum' })[0].id, 't1');
  assert.equal(filterCreatorTools(tools, { query: 'durban' })[0].id, 't2');
  assert.equal(filterCreatorTools(tools, { sortBy: 'most_saved' })[0].id, 't2');
  assert.equal(
    filterCreatorTools(tools, { sortBy: 'most_discussed', questionCounts: { t3: 5, t1: 1 } })[0].id,
    't3',
  );
  assert.deepEqual(getToolCategoryCounts(tools), {
    all: 3,
    plugin: 1,
    instrument: 0,
    daw: 1,
    hardware: 1,
    sample_pack: 0,
    software: 0,
  });
  assert.equal(getToolsForTrack(tools, 'mamelodi midnight').length, 2);
  assert.equal(getToolCategoryLabel('instrument'), 'Instrument');
  assert.equal(
    validateCreatorToolInput({
      name: 'Fender Rhodes MkI',
      category: 'instrument',
      trackTitle: 'Bo-Kaap Rain Rhodes',
      description: 'Warm electric piano chords miked through ribbon preamps.',
      resourceUrl: 'https://www.fender.com/',
      tags: ['instrument', 'keys'],
    }).valid,
    true,
  );
});

test('Studio AI Agent helpers build consistent instructions and offline previews', () => {
  assert.equal(getPersonalityLabel(20), 'Precise');
  assert.equal(getPersonalityLabel(58), 'Balanced');
  assert.equal(getPersonalityLabel(90), 'Creative');

  const config = {
    id: 'tpl-rapchat',
    name: 'Rapchat Agent',
    roleTitle: 'Music Creator Agent',
    category: 'music' as const,
    personality: 58,
    tone: 'bold' as const,
    voiceReplies: true,
    enabledTools: ['Music', 'Toolkit Lookup'],
    systemSummary: 'Helps draft hooks and tag plugins.',
  };

  const sys = buildAgentSystemInstruction(config);
  assert.match(sys, /Rapchat Agent/);
  assert.match(sys, /Balanced \(58% creativity\)/);
  assert.match(sys, /Toolkit Lookup/);

  const offline = buildOfflineAgentReply(config, 'Suggest Amapiano plugins for my toolkit');
  assert.match(offline, /FL Studio 24/);
  assert.match(offline, /Creator Toolkit/);
});

test('validateDailyUpdateInput and filterDailyUpdates handle BTS feed entries', () => {
  const invalid = validateDailyUpdateInput({
    postType: 'setup_photo',
    caption: 'Hi',
    authorCity: 'Soweto',
    tags: ['studio'],
  });
  assert.equal(invalid.valid, false);

  const posts: DailyUpdateItem[] = [
    {
      id: 'p1',
      authorId: 'u1',
      authorName: 'Thabo Keys',
      authorHandle: '@thabokeys',
      authorCity: 'Soweto',
      postType: 'setup_photo',
      caption: 'Late night acoustic treatment tweak in Orlando West.',
      setupSummary: 'AKG C214 + Akai MPK Mini + KRK Rokit 5',
      tags: ['setup', 'soweto'],
      likesCount: 24,
      commentsCount: 5,
      createdAtLabel: '1h ago',
    },
    {
      id: 'p2',
      authorId: 'u2',
      authorName: 'Lindiwe V',
      authorHandle: '@lindiwev',
      authorCity: 'Pretoria',
      postType: 'short_video',
      caption: 'Tracking backing harmonies before sunset load-shedding.',
      setupSummary: '30s reel from Mamelodi vocal booth',
      tags: ['vocals', 'pretoria'],
      likesCount: 61,
      commentsCount: 12,
      createdAtLabel: '3h ago',
    },
  ];

  assert.equal(filterDailyUpdates(posts, { postType: 'short_video' }).length, 1);
  assert.equal(filterDailyUpdates(posts, { city: 'Soweto' })[0].id, 'p1');
});

test('calculateRoyaltySplits and validateReleaseInput compute accurate ZAR splits', () => {
  const result = calculateRoyaltySplits(10000, [
    { name: 'Thabo Keys', role: 'Producer', percentage: 50 },
    { name: 'Naledi M', role: 'Vocalist', percentage: 50 },
  ]);
  assert.equal(result.valid, true);
  assert.equal(result.payouts[0].amountZar, 5000);
  assert.equal(result.streamsZar + result.samroPerformanceZar + result.capassoMechanicalZar + result.syncLicensingZar, 10000);

  const badRelease = validateReleaseInput({
    title: 'Kasi Gold',
    isrc: 'ZA-PWR-26-00104',
    masterOwner: 'Thabo Keys',
    splits: [{ name: 'Thabo Keys', role: 'Producer', percentage: 70 }],
  });
  assert.equal(badRelease.valid, false);
});

test('formatTimecode formats seconds into MM:SS', () => {
  assert.equal(formatTimecode(0), '00:00');
  assert.equal(formatTimecode(125), '02:05');
});
