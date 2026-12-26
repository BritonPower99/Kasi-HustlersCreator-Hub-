import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyInterestDecay,
  buildAdaptiveAgentContext,
  buildAdaptiveSuggestions,
  createEmptyInterestProfile,
  extractKeywordsFromText,
  getContextualQuickPrompts,
  getTopInterests,
  recordInterestSignal,
} from './adaptiveEngine';
import {
  SEED_ARTIST_PROFILES,
  SEED_CREATOR_TOOLS,
  SEED_TRACKS,
} from '../data/seedCatalog';

test('adaptive engine records weighted signals and extracts interest keywords from text', () => {
  const now = 1_700_000_000_000;
  let profile = createEmptyInterestProfile(now);

  profile = recordInterestSignal(
    profile,
    {
      type: 'play_track',
      label: 'Played Point Road Bassline',
      genres: ['Gqom'],
      cities: ['Durban'],
      department: 'home',
    },
    now,
  );
  profile = recordInterestSignal(
    profile,
    {
      type: 'search_query',
      label: 'Searched reverb plugins',
      text: 'best reverb plugin for gqom in durban',
    },
    now + 1000,
  );

  assert.equal(profile.totalInteractions, 2);
  const top = getTopInterests(profile, 5);
  assert.ok(top.length >= 3);
  assert.equal(top[0].label, 'Gqom');
  assert.equal(top[0].percentage, 100);

  const extracted = extractKeywordsFromText('Need a Fender Rhodes instrument or FL Studio DAW in Cape Town');
  assert.ok(extracted.toolCategories.includes('instrument'));
  assert.ok(extracted.toolCategories.includes('daw'));
  assert.ok(extracted.cities.includes('cape town'));
});

test('applyInterestDecay reduces older signal weights relative to newer interactions', () => {
  const t0 = 1_700_000_000_000;
  const twoDaysMs = 48 * 60 * 60 * 1000;

  let profile = createEmptyInterestProfile(t0);
  profile = recordInterestSignal(profile, { type: 'play_track', label: 'Amapiano track', genres: ['Amapiano'] }, t0);
  assert.equal(profile.genres['amapiano'], 4);

  const decayed = applyInterestDecay(profile, t0 + twoDaysMs, 48);
  assert.ok(decayed.genres['amapiano'] >= 1.9 && decayed.genres['amapiano'] <= 2.1);

  const fresh = recordInterestSignal(
    decayed,
    { type: 'play_track', label: 'Gqom track', genres: ['Gqom'] },
    t0 + twoDaysMs,
  );
  const top = getTopInterests(fresh, 2);
  assert.equal(top[0].label, 'Gqom');
  assert.equal(top[1].label, 'Amapiano');
});

test('buildAdaptiveSuggestions re-ranks tracks and tools in real time based on learned profile', () => {
  const now = 1_700_000_000_000;
  let profile = createEmptyInterestProfile(now);

  // Cold start returns diverse suggestions without crashing
  const cold = buildAdaptiveSuggestions({
    profile,
    activeDept: 'home',
    tracks: SEED_TRACKS,
    tools: SEED_CREATOR_TOOLS,
    artists: SEED_ARTIST_PROFILES,
    limit: 5,
  });
  assert.equal(cold.length, 5);
  assert.ok(new Set(cold.map((c) => c.kind)).size >= 3);

  // Strong Jazz + Instrument + Cape Town signals
  profile = recordInterestSignal(
    profile,
    {
      type: 'play_track',
      label: 'Played Bo-Kaap Rain Rhodes',
      genres: ['Jazz'],
      cities: ['Cape Town'],
    },
    now,
  );
  profile = recordInterestSignal(
    profile,
    {
      type: 'save_tool',
      label: 'Saved Fender Rhodes Mark I Electric Piano',
      toolCategories: ['instrument'],
      tags: ['instrument', 'rhodes', 'jazz'],
    },
    now + 500,
  );

  const adapted = buildAdaptiveSuggestions({
    profile,
    activeDept: 'home',
    tracks: SEED_TRACKS,
    tools: SEED_CREATOR_TOOLS,
    artists: SEED_ARTIST_PROFILES,
    limit: 4,
  });
  assert.equal(adapted[0].kind, 'track');
  assert.equal(adapted[0].title, 'Bo-Kaap Rain Rhodes');
  assert.match(adapted[0].reason, /Jazz/i);
  assert.equal(adapted[1].kind, 'tool');
  assert.equal(adapted[1].title, 'Fender Rhodes Mark I Electric Piano');
});

test('buildAdaptiveAgentContext and workflow prompts adapt to active department', () => {
  const now = 1_700_000_000_000;
  let profile = createEmptyInterestProfile(now);
  profile = recordInterestSignal(
    profile,
    { type: 'save_tool', label: 'Saved Vital Synth', toolCategories: ['plugin'], tags: ['afro-house'] },
    now,
  );

  const suggestions = buildAdaptiveSuggestions({
    profile,
    activeDept: 'copyright',
    tracks: SEED_TRACKS,
    tools: SEED_CREATOR_TOOLS,
    artists: SEED_ARTIST_PROFILES,
    limit: 3,
  });
  assert.equal(suggestions[0].kind, 'workflow');

  const ctx = buildAdaptiveAgentContext({
    profile,
    activeDept: 'copyright',
    currentTrackTitle: 'Limpopo Dawn Strings',
    suggestions,
  });
  assert.match(ctx, /Copyright & Royalties/);
  assert.match(ctx, /Limpopo Dawn Strings/);
  assert.match(ctx, /Plugin/);

  const prompts = getContextualQuickPrompts('copyright', getTopInterests(profile, 2));
  assert.ok(prompts.some((p) => p.includes('SAMRO')));
  assert.ok(prompts.some((p) => p.includes('Plugin')));
});
