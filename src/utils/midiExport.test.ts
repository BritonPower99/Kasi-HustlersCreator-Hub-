import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildChordNoteEvents,
  buildDrumNoteEvents,
  buildMidiFile,
  CHORD_PROGRESSIONS,
  encodeVlq,
  getChordMidiNotes,
  getDrumPresetForGenre,
  getMidiFilename,
  MIDI_PPQ,
  midiNoteToFreq,
  midiNoteToName,
  parseMidiHeader,
  TICKS_PER_STEP,
} from './midiExport';

test('encodeVlq encodes single and multi-byte MIDI delta times accurately', () => {
  assert.deepEqual(encodeVlq(0), [0x00]);
  assert.deepEqual(encodeVlq(127), [0x7f]);
  assert.deepEqual(encodeVlq(128), [0x81, 0x00]);
  assert.deepEqual(encodeVlq(480), [0x83, 0x60]);
  assert.deepEqual(encodeVlq(1920), [0x8f, 0x00]);
  assert.deepEqual(encodeVlq(16384), [0x81, 0x80, 0x00]);
});

test('midiNoteToName and midiNoteToFreq map standard pitches accurately', () => {
  assert.equal(midiNoteToName(60), 'C4');
  assert.equal(midiNoteToName(69), 'A4');
  assert.equal(midiNoteToName(36), 'C2');
  assert.equal(Math.round(midiNoteToFreq(69)), 440);
  assert.equal(Math.round(midiNoteToFreq(57)), 220);
});

test('getChordMidiNotes supports closed, spread, and root7 voicings', () => {
  const closed = getChordMidiNotes('Fm9', 'closed');
  const spread = getChordMidiNotes('Fm9', 'spread');
  const root7 = getChordMidiNotes('Fm9', 'root7');

  assert.deepEqual(closed, [53, 56, 60, 63, 67]);
  assert.equal(spread[0], 41); // bass dropped an octave
  assert.equal(spread[2], 72); // 5th lifted an octave
  assert.equal(root7.length, 3);
  assert.equal(root7[0], 41);
});

test('getDrumPresetForGenre returns 6 GM-mapped 16-step lanes per genre', () => {
  const amapiano = getDrumPresetForGenre('Amapiano');
  const trap = getDrumPresetForGenre('Trap');
  const drill = getDrumPresetForGenre('Drill');

  for (const preset of [amapiano, trap, drill]) {
    assert.equal(preset.length, 6);
    assert.equal(preset[0].midiNote, 36); // GM Kick
    assert.equal(preset[1].midiNote, 38); // GM Snare
    assert.equal(preset[2].midiNote, 39); // GM Clap
    assert.equal(preset[3].midiNote, 42); // GM Closed Hat
    assert.equal(preset[4].midiNote, 46); // GM Open Hat
    assert.equal(preset[5].midiNote, 70); // GM Shaker
    for (const lane of preset) {
      assert.equal(lane.steps.length, 16);
    }
  }

  // Amapiano uses 4-on-the-floor kick & full 16th shaker
  assert.equal(amapiano[0].steps.filter(Boolean).length, 4);
  assert.equal(amapiano[5].steps.filter(Boolean).length, 16);
  // Trap has dense hats and sparse shaker
  assert.equal(trap[3].steps.filter(Boolean).length, 16);
  assert.equal(trap[5].steps.filter(Boolean).length, 0);
});

test('buildDrumNoteEvents delays odd steps when swing is applied', () => {
  const lanes = [
    {
      id: 'closedHat' as const,
      label: 'Closed Hat',
      midiNote: 42,
      defaultVelocity: 80,
      steps: [true, true, ...Array.from({ length: 14 }, () => false)],
    },
  ];

  const straight = buildDrumNoteEvents({
    drumLanes: lanes,
    bars: 1,
    swingPercent: 0,
    humanize: false,
  });
  const swung = buildDrumNoteEvents({
    drumLanes: lanes,
    bars: 1,
    swingPercent: 50,
    humanize: false,
  });

  assert.equal(straight[0].tick, 0);
  assert.equal(straight[1].tick, TICKS_PER_STEP);
  assert.equal(swung[0].tick, 0);
  assert.ok(swung[1].tick > TICKS_PER_STEP);
  assert.ok(swung.every((ev) => ev.channel === 9));
});

test('buildMidiFile writes valid Format 1 multi-track SMF with exact tempo and End-of-Track markers', () => {
  const drums = getDrumPresetForGenre('Amapiano');
  const chords = CHORD_PROGRESSIONS['F Minor'];

  const summary4 = buildMidiFile({
    scope: 'both',
    genre: 'Amapiano',
    musicalKey: 'F Minor',
    bpm: 113,
    bars: 4,
    chords,
    voicing: 'closed',
    drumLanes: drums,
    swingPercent: 18,
    humanize: true,
  });

  const summary8 = buildMidiFile({
    scope: 'both',
    genre: 'Amapiano',
    musicalKey: 'F Minor',
    bpm: 113,
    bars: 8,
    chords,
    voicing: 'closed',
    drumLanes: drums,
    swingPercent: 18,
    humanize: true,
  });

  const header = parseMidiHeader(summary4.bytes);
  assert.equal(header.magic, 'MThd');
  assert.equal(header.headerLength, 6);
  assert.equal(header.format, 1);
  assert.equal(header.trackCount, 3); // Tempo + Chords + Drums
  assert.equal(header.ppq, MIDI_PPQ);
  assert.deepEqual(header.trackMagics, ['MTrk', 'MTrk', 'MTrk']);

  // Verify exact End-of-Track marker at tail
  const len = summary4.bytes.byteLength;
  assert.equal(summary4.bytes[len - 3], 0xff);
  assert.equal(summary4.bytes[len - 2], 0x2f);
  assert.equal(summary4.bytes[len - 1], 0x00);

  // Verify 113 BPM tempo bytes (Math.round(60_000_000 / 113) = 530973 = 0x081A1D)
  const expectedUs = Math.round(60_000_000 / 113);
  let foundTempo = false;
  for (let i = 0; i < summary4.bytes.byteLength - 6; i++) {
    if (
      summary4.bytes[i] === 0xff &&
      summary4.bytes[i + 1] === 0x51 &&
      summary4.bytes[i + 2] === 0x03
    ) {
      const actualUs =
        (summary4.bytes[i + 3] << 16) |
        (summary4.bytes[i + 4] << 8) |
        summary4.bytes[i + 5];
      assert.equal(actualUs, expectedUs);
      foundTempo = true;
      break;
    }
  }
  assert.equal(foundTempo, true);

  // 8 bars doubles note count compared to 4 bars
  assert.equal(summary8.chordNoteCount, summary4.chordNoteCount * 2);
  assert.equal(summary8.drumNoteCount, summary4.drumNoteCount * 2);
  assert.ok(summary8.byteLength > summary4.byteLength);
  assert.equal(
    summary4.filename,
    'powerdev-amapiano-f-minor-113bpm-4bars-chords-and-drums.mid',
  );
});

test('buildMidiFile writes Format 0 single-track SMF for chords-only and drums-only exports', () => {
  const chordsOnly = buildMidiFile({
    scope: 'chords',
    genre: 'Afrobeat',
    musicalKey: 'C Minor',
    bpm: 108,
    bars: 4,
    chords: CHORD_PROGRESSIONS['C Minor'],
    voicing: 'spread',
    drumLanes: getDrumPresetForGenre('Afrobeat'),
    swingPercent: 0,
    humanize: false,
  });

  const cHeader = parseMidiHeader(chordsOnly.bytes);
  assert.equal(cHeader.format, 0);
  assert.equal(cHeader.trackCount, 1);
  assert.equal(chordsOnly.drumNoteCount, 0);
  assert.ok(chordsOnly.chordNoteCount > 0);
  assert.equal(
    chordsOnly.filename,
    'powerdev-afrobeat-c-minor-108bpm-4bars-chords.mid',
  );

  const drumsOnly = buildMidiFile({
    scope: 'drums',
    genre: 'Trap',
    musicalKey: 'C Minor',
    bpm: 140,
    bars: 2,
    chords: CHORD_PROGRESSIONS['C Minor'],
    voicing: 'closed',
    drumLanes: getDrumPresetForGenre('Trap'),
    swingPercent: 12,
    humanize: false,
  });

  const dHeader = parseMidiHeader(drumsOnly.bytes);
  assert.equal(dHeader.format, 0);
  assert.equal(dHeader.trackCount, 1);
  assert.equal(drumsOnly.chordNoteCount, 0);
  assert.ok(drumsOnly.drumNoteCount > 0);
  assert.equal(
    getMidiFilename({ scope: 'drums', genre: 'Trap', musicalKey: 'C Minor', bpm: 140, bars: 2 }),
    'powerdev-trap-c-minor-140bpm-2bars-drums.mid',
  );
});

test('buildChordNoteEvents keeps humanize deterministic and within valid MIDI bounds', () => {
  const a = buildChordNoteEvents({
    chords: ['Fm9', 'DbMaj7'],
    bars: 4,
    voicing: 'closed',
    humanize: true,
  });
  const b = buildChordNoteEvents({
    chords: ['Fm9', 'DbMaj7'],
    bars: 4,
    voicing: 'closed',
    humanize: true,
  });
  assert.deepEqual(a, b);
  for (const ev of a) {
    assert.ok(ev.note >= 24 && ev.note <= 108);
    assert.ok(ev.velocity >= 1 && ev.velocity <= 127);
    assert.ok(ev.durationTicks > 0);
  }
});
