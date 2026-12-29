export type MidiExportScope = 'both' | 'chords' | 'drums';
export type ChordVoicingMode = 'closed' | 'spread' | 'root7';

export interface MidiNoteEvent {
  tick: number;
  durationTicks: number;
  note: number; // 0..127
  velocity: number; // 1..127
  channel: number; // 0..15 (9 = GM drums)
}

export interface DrumLane {
  id: 'kick' | 'snare' | 'clap' | 'closedHat' | 'openHat' | 'shaker';
  label: string;
  midiNote: number; // General MIDI Drum Map (Channel 10 / index 9)
  defaultVelocity: number;
  steps: boolean[]; // Length 16 (1 bar of 16th notes)
}

export interface MidiExportOptions {
  scope: MidiExportScope;
  genre: string;
  musicalKey: string;
  bpm: number;
  bars: number;
  chords: string[];
  voicing: ChordVoicingMode;
  drumLanes: DrumLane[];
  swingPercent: number; // 0..66
  humanize: boolean;
}

export interface MidiExportSummary {
  bytes: Uint8Array;
  byteLength: number;
  filename: string;
  format: 0 | 1;
  trackCount: number;
  ppq: number;
  bpm: number;
  bars: number;
  chordNoteCount: number;
  drumNoteCount: number;
  totalNoteCount: number;
  durationSec: number;
}

export const MIDI_PPQ = 480;
export const TICKS_PER_BAR = MIDI_PPQ * 4;
export const TICKS_PER_STEP = MIDI_PPQ / 4; // 120 ticks per 16th note

export const CHORD_PROGRESSIONS: Record<string, string[]> = {
  'F Minor': ['Fm9', 'DbMaj7', 'Bbm7', 'C7alt'],
  'A Minor': ['Am9', 'FMaj7', 'Dm9', 'E7sus4'],
  'C Minor': ['Cm9', 'AbMaj7', 'Fm7', 'G7b9'],
  'G Minor': ['Gm9', 'EbMaj7', 'Cm9', 'D7'],
  'Eb Major': ['EbMaj9', 'Cm9', 'AbMaj7', 'Bb13'],
  'D Minor': ['Dm9', 'BbMaj7', 'Gm9', 'A7b9'],
  'Bb Major': ['BbMaj9', 'Gm9', 'EbMaj7', 'F13'],
};

export const CHORD_OPTIONS = [
  'Fm9', 'DbMaj7', 'Bbm7', 'C7alt',
  'Am9', 'FMaj7', 'Dm9', 'E7sus4',
  'Cm9', 'AbMaj7', 'Fm7', 'G7b9',
  'Gm9', 'EbMaj7', 'D7', 'EbMaj9',
  'Bb13', 'BbMaj9', 'A7b9', 'F13',
  'C7', 'Gm7', 'AbMaj9', 'DbMaj9',
];

const CHORD_MIDI_VOICINGS: Record<string, number[]> = {
  Fm9: [53, 56, 60, 63, 67],
  Fm7: [53, 56, 60, 63],
  DbMaj7: [49, 53, 56, 60],
  DbMaj9: [49, 53, 56, 60, 63],
  Bbm7: [46, 49, 53, 56],
  BbMaj7: [46, 50, 53, 57],
  BbMaj9: [46, 50, 53, 57, 60],
  Bb13: [46, 50, 56, 60, 67],
  C7alt: [48, 52, 58, 63, 68],
  C7: [48, 52, 55, 58],
  Cm9: [48, 51, 55, 58, 62],
  Am9: [45, 48, 52, 55, 59],
  FMaj7: [53, 57, 60, 64],
  Dm9: [50, 53, 57, 60, 64],
  E7sus4: [52, 57, 59, 62],
  AbMaj7: [44, 48, 51, 55],
  AbMaj9: [44, 48, 51, 55, 58],
  G7b9: [43, 47, 53, 56],
  Gm9: [43, 46, 50, 53, 57],
  Gm7: [43, 46, 50, 53],
  EbMaj7: [51, 55, 58, 62],
  EbMaj9: [51, 55, 58, 62, 65],
  D7: [50, 54, 57, 60],
  A7b9: [45, 49, 55, 58],
  F13: [53, 57, 63, 67, 74],
};

const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];

export function midiNoteToName(note: number): string {
  const safe = clampMidi(note, 0, 127);
  const name = NOTE_NAMES[safe % 12];
  const octave = Math.floor(safe / 12) - 1;
  return `${name}${octave}`;
}

export function midiNoteToFreq(note: number): number {
  return 440 * Math.pow(2, (note - 69) / 12);
}

export function getChordMidiNotes(symbol: string, voicing: ChordVoicingMode = 'closed'): number[] {
  const base = CHORD_MIDI_VOICINGS[symbol] ?? [48, 52, 55, 59];
  if (voicing === 'spread') {
    return base.map((note, idx) => {
      if (idx === 0) return clampMidi(note - 12, 24, 108);
      if (idx === 2 || idx === 4) return clampMidi(note + 12, 24, 108);
      return note;
    });
  }
  if (voicing === 'root7') {
    // Keep root bass, third, and seventh for tight piano-roll layering
    const root = base[0];
    const third = base[1] ?? root + 4;
    const seventh = base[3] ?? base[2] ?? root + 10;
    return [clampMidi(root - 12, 24, 108), third, seventh];
  }
  return [...base];
}

function makeSteps(activeIndices: number[]): boolean[] {
  const arr = Array.from({ length: 16 }, () => false);
  for (const idx of activeIndices) {
    if (idx >= 0 && idx < 16) arr[idx] = true;
  }
  return arr;
}

export function getDrumPresetForGenre(genre: string): DrumLane[] {
  const g = genre.toLowerCase();

  let kick = [0, 4, 8, 12];
  let snare: number[] = [];
  let clap = [4, 12];
  let closedHat = [0, 2, 4, 6, 8, 10, 12, 14];
  let openHat = [6, 14];
  let shaker = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15];

  if (g.includes('amapiano')) {
    kick = [0, 4, 8, 12];
    snare = [11, 15];
    clap = [4, 12];
    closedHat = [2, 6, 10, 14];
    openHat = [14];
    shaker = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15];
  } else if (g.includes('afrobeat') || g.includes('afro house')) {
    kick = [0, 3, 6, 10, 12];
    snare = [3, 6, 11, 14];
    clap = [4, 12];
    closedHat = [0, 2, 4, 6, 8, 10, 12, 14];
    openHat = [7, 15];
    shaker = [0, 2, 3, 5, 6, 8, 10, 11, 13, 14];
  } else if (g.includes('trap') || g.includes('drill')) {
    kick = g.includes('drill') ? [0, 3, 6, 10, 14] : [0, 7, 10];
    snare = g.includes('drill') ? [4, 11] : [4, 12];
    clap = g.includes('drill') ? [11] : [12];
    closedHat = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15];
    openHat = [2, 10];
    shaker = [];
  } else if (g.includes('hip-hop') || g.includes('kasi rap')) {
    kick = [0, 7, 10];
    snare = [4, 12];
    clap = [4, 12];
    closedHat = [0, 2, 4, 6, 8, 10, 12, 14];
    openHat = [14];
    shaker = [2, 6, 10, 14];
  } else if (g.includes('gqom') || g.includes('kwaito')) {
    kick = [0, 3, 6, 9, 12, 14];
    snare = [5, 13];
    clap = [4, 11];
    closedHat = [2, 6, 10, 14];
    openHat = [7, 15];
    shaker = [0, 4, 8, 12];
  } else if (g.includes('deep house') || g.includes('electronic')) {
    kick = [0, 4, 8, 12];
    snare = [];
    clap = [4, 12];
    closedHat = [0, 2, 4, 6, 8, 10, 12, 14];
    openHat = [2, 6, 10, 14];
    shaker = [1, 3, 5, 7, 9, 11, 13, 15];
  } else if (g.includes('jazz') || g.includes('r&b') || g.includes('gospel')) {
    kick = [0, 6, 10];
    snare = [4, 12];
    clap = [];
    closedHat = [0, 3, 4, 7, 8, 11, 12, 15];
    openHat = [14];
    shaker = [0, 4, 8, 12];
  }

  return [
    { id: 'kick', label: 'Kick', midiNote: 36, defaultVelocity: 112, steps: makeSteps(kick) },
    { id: 'snare', label: 'Snare / Rim', midiNote: 38, defaultVelocity: 94, steps: makeSteps(snare) },
    { id: 'clap', label: 'Clap', midiNote: 39, defaultVelocity: 100, steps: makeSteps(clap) },
    { id: 'closedHat', label: 'Closed Hat', midiNote: 42, defaultVelocity: 78, steps: makeSteps(closedHat) },
    { id: 'openHat', label: 'Open Hat', midiNote: 46, defaultVelocity: 84, steps: makeSteps(openHat) },
    { id: 'shaker', label: 'Shaker', midiNote: 70, defaultVelocity: 66, steps: makeSteps(shaker) },
  ];
}

export function clampMidi(val: number, min = 0, max = 127): number {
  return Math.max(min, Math.min(max, Math.round(val)));
}

export function encodeVlq(value: number): number[] {
  let v = Math.max(0, Math.floor(value));
  const bytes: number[] = [v & 0x7f];
  v >>= 7;
  while (v > 0) {
    bytes.unshift((v & 0x7f) | 0x80);
    v >>= 7;
  }
  return bytes;
}

function uint16BE(value: number): number[] {
  return [(value >> 8) & 0xff, value & 0xff];
}

function uint32BE(value: number): number[] {
  return [
    (value >> 24) & 0xff,
    (value >> 16) & 0xff,
    (value >> 8) & 0xff,
    value & 0xff,
  ];
}

function asciiBytes(text: string): number[] {
  const bytes: number[] = [];
  for (let i = 0; i < text.length; i++) {
    const code = text.charCodeAt(i);
    bytes.push(code <= 0x7f ? code : 0x3f);
  }
  return bytes;
}

function makeTrackNameMeta(name: string): number[] {
  const textBytes = asciiBytes(name.slice(0, 64));
  return [0x00, 0xff, 0x03, ...encodeVlq(textBytes.length), ...textBytes];
}

function makeTempoMeta(bpm: number): number[] {
  const safeBpm = Math.max(30, Math.min(300, bpm));
  const usPerQuarter = Math.max(1, Math.min(0xffffff, Math.round(60_000_000 / safeBpm)));
  return [
    0x00,
    0xff,
    0x51,
    0x03,
    (usPerQuarter >> 16) & 0xff,
    (usPerQuarter >> 8) & 0xff,
    usPerQuarter & 0xff,
  ];
}

function makeTimeSignatureMeta(): number[] {
  // 4/4 time, 24 MIDI clocks per metronome click, 8 32nd-notes per quarter
  return [0x00, 0xff, 0x58, 0x04, 0x04, 0x02, 0x18, 0x08];
}

function deterministicHumanizeOffset(seed: number, amplitude: number): number {
  const x = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
  const frac = x - Math.floor(x); // 0..1
  return Math.round((frac * 2 - 1) * amplitude);
}

export function buildChordNoteEvents(options: {
  chords: string[];
  bars: number;
  voicing: ChordVoicingMode;
  humanize: boolean;
}): MidiNoteEvent[] {
  const safeBars = Math.max(1, Math.min(16, Math.round(options.bars)));
  const chordList = options.chords.length > 0 ? options.chords : ['Fm9', 'DbMaj7', 'Bbm7', 'C7alt'];
  const events: MidiNoteEvent[] = [];

  for (let bar = 0; bar < safeBars; bar++) {
    const chordSymbol = chordList[bar % chordList.length];
    const notes = getChordMidiNotes(chordSymbol, options.voicing);
    const barStartTick = bar * TICKS_PER_BAR;

    notes.forEach((note, noteIdx) => {
      const strumTicks = options.humanize ? noteIdx * 12 : 0;
      const velJitter = options.humanize
        ? deterministicHumanizeOffset(bar * 31 + noteIdx * 17, 10)
        : 0;
      const baseVel = noteIdx === 0 ? 96 : 84;
      events.push({
        tick: barStartTick + strumTicks,
        durationTicks: Math.max(MIDI_PPQ, TICKS_PER_BAR - strumTicks - 40),
        note: clampMidi(note, 24, 108),
        velocity: clampMidi(baseVel + velJitter, 20, 127),
        channel: 0,
      });
    });
  }

  return events;
}

export function buildDrumNoteEvents(options: {
  drumLanes: DrumLane[];
  bars: number;
  swingPercent: number;
  humanize: boolean;
}): MidiNoteEvent[] {
  const safeBars = Math.max(1, Math.min(16, Math.round(options.bars)));
  const safeSwing = Math.max(0, Math.min(66, options.swingPercent));
  const swingDelayTicks = Math.round((safeSwing / 100) * TICKS_PER_STEP * 0.66);
  const events: MidiNoteEvent[] = [];

  for (let bar = 0; bar < safeBars; bar++) {
    const barStartTick = bar * TICKS_PER_BAR;
    options.drumLanes.forEach((lane, laneIdx) => {
      for (let step = 0; step < 16; step++) {
        if (!lane.steps[step]) continue;
        const swingOffset = step % 2 === 1 ? swingDelayTicks : 0;
        const timingJitter = options.humanize
          ? Math.max(0, deterministicHumanizeOffset(bar * 97 + laneIdx * 19 + step, 6))
          : 0;
        const isAccent = step % 4 === 0;
        const velJitter = options.humanize
          ? deterministicHumanizeOffset(bar * 53 + laneIdx * 11 + step * 7, 12)
          : 0;
        const velocity = clampMidi(
          lane.defaultVelocity + (isAccent ? 8 : -6) + velJitter,
          28,
          127,
        );
        events.push({
          tick: barStartTick + step * TICKS_PER_STEP + swingOffset + timingJitter,
          durationTicks: lane.id === 'openHat' ? TICKS_PER_STEP * 2 - 20 : TICKS_PER_STEP - 24,
          note: clampMidi(lane.midiNote, 27, 87),
          velocity,
          channel: 9, // General MIDI Drum Channel (10 in 1-indexed DAWs)
        });
      }
    });
  }

  return events;
}

interface RawMidiEvent {
  tick: number;
  order: number; // 0 = noteOff, 1 = program/meta, 2 = noteOn
  bytes: number[];
}

function encodeTrackChunk(params: {
  name: string;
  includeTimingMeta?: boolean;
  bpm?: number;
  programChange?: { channel: number; program: number };
  notes: MidiNoteEvent[];
}): number[] {
  const trackData: number[] = [...makeTrackNameMeta(params.name)];

  if (params.includeTimingMeta) {
    trackData.push(...makeTempoMeta(params.bpm ?? 113));
    trackData.push(...makeTimeSignatureMeta());
  }

  if (params.programChange) {
    const ch = params.programChange.channel & 0x0f;
    const prog = clampMidi(params.programChange.program, 0, 127);
    trackData.push(0x00, 0xc0 | ch, prog);
  }

  const raw: RawMidiEvent[] = [];
  for (const ev of params.notes) {
    const ch = ev.channel & 0x0f;
    const startTick = Math.max(0, Math.round(ev.tick));
    const endTick = Math.max(startTick + 1, Math.round(ev.tick + ev.durationTicks));

    raw.push({
      tick: startTick,
      order: 2,
      bytes: [0x90 | ch, clampMidi(ev.note), clampMidi(ev.velocity, 1, 127)],
    });
    raw.push({
      tick: endTick,
      order: 0,
      bytes: [0x80 | ch, clampMidi(ev.note), 0x00],
    });
  }

  raw.sort((a, b) => a.tick - b.tick || a.order - b.order);

  let lastTick = 0;
  for (const item of raw) {
    const delta = Math.max(0, item.tick - lastTick);
    trackData.push(...encodeVlq(delta), ...item.bytes);
    lastTick = item.tick;
  }

  // End of track meta event
  trackData.push(0x00, 0xff, 0x2f, 0x00);

  return [...asciiBytes('MTrk'), ...uint32BE(trackData.length), ...trackData];
}

export function getMidiFilename(params: {
  scope: MidiExportScope;
  genre: string;
  musicalKey: string;
  bpm: number;
  bars: number;
}): string {
  const safeGenre = params.genre.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'studio';
  const safeKey = params.musicalKey.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'key';
  const safeBpm = Math.max(30, Math.min(300, Math.round(params.bpm)));
  const safeBars = Math.max(1, Math.min(16, Math.round(params.bars)));
  const suffix = params.scope === 'both' ? 'chords-and-drums' : params.scope;
  return `powerdev-${safeGenre}-${safeKey}-${safeBpm}bpm-${safeBars}bars-${suffix}.mid`;
}

export function buildMidiFile(options: MidiExportOptions): MidiExportSummary {
  const safeBpm = Math.max(30, Math.min(300, Math.round(options.bpm)));
  const safeBars = Math.max(1, Math.min(16, Math.round(options.bars)));

  const includeChords = options.scope === 'chords' || options.scope === 'both';
  const includeDrums = options.scope === 'drums' || options.scope === 'both';

  const chordNotes = includeChords
    ? buildChordNoteEvents({
        chords: options.chords,
        bars: safeBars,
        voicing: options.voicing,
        humanize: options.humanize,
      })
    : [];

  const drumNotes = includeDrums
    ? buildDrumNoteEvents({
        drumLanes: options.drumLanes,
        bars: safeBars,
        swingPercent: options.swingPercent,
        humanize: options.humanize,
      })
    : [];

  const trackChunks: number[][] = [];
  let format: 0 | 1 = 0;

  if (options.scope === 'both') {
    format = 1;
    // Track 0: Conductor / Tempo & Time Signature map (standard for FL Studio & Ableton)
    trackChunks.push(
      encodeTrackChunk({
        name: `PowerDev ${options.genre} ${safeBpm} BPM`,
        includeTimingMeta: true,
        bpm: safeBpm,
        notes: [],
      }),
    );
    // Track 1: Chord Progression (GM Electric Piano 1 / Rhodes = program 4)
    trackChunks.push(
      encodeTrackChunk({
        name: `Chords - ${options.musicalKey}`,
        programChange: { channel: 0, program: 4 },
        notes: chordNotes,
      }),
    );
    // Track 2: Drum Loop (GM Percussion Channel 10 / index 9)
    trackChunks.push(
      encodeTrackChunk({
        name: `Drums - ${options.genre}`,
        notes: drumNotes,
      }),
    );
  } else if (options.scope === 'chords') {
    format = 0;
    trackChunks.push(
      encodeTrackChunk({
        name: `Chords - ${options.musicalKey} (${safeBpm} BPM)`,
        includeTimingMeta: true,
        bpm: safeBpm,
        programChange: { channel: 0, program: 4 },
        notes: chordNotes,
      }),
    );
  } else {
    format = 0;
    trackChunks.push(
      encodeTrackChunk({
        name: `Drums - ${options.genre} (${safeBpm} BPM)`,
        includeTimingMeta: true,
        bpm: safeBpm,
        notes: drumNotes,
      }),
    );
  }

  const headerChunk = [
    ...asciiBytes('MThd'),
    ...uint32BE(6),
    ...uint16BE(format),
    ...uint16BE(trackChunks.length),
    ...uint16BE(MIDI_PPQ),
  ];

  const allBytes = [...headerChunk, ...trackChunks.flat()];
  const bytes = new Uint8Array(allBytes);
  const filename = getMidiFilename({
    scope: options.scope,
    genre: options.genre,
    musicalKey: options.musicalKey,
    bpm: safeBpm,
    bars: safeBars,
  });

  const durationSec = Number(((safeBars * 4 * 60) / safeBpm).toFixed(2));

  return {
    bytes,
    byteLength: bytes.byteLength,
    filename,
    format,
    trackCount: trackChunks.length,
    ppq: MIDI_PPQ,
    bpm: safeBpm,
    bars: safeBars,
    chordNoteCount: chordNotes.length,
    drumNoteCount: drumNotes.length,
    totalNoteCount: chordNotes.length + drumNotes.length,
    durationSec,
  };
}

export function triggerMidiDownload(summary: MidiExportSummary): void {
  const buffer = summary.bytes.slice().buffer;
  const blob = new Blob([buffer], { type: 'audio/midi' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = summary.filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

/**
 * Lightweight SMF header inspector used by unit tests to guarantee valid binary headers.
 */
export function parseMidiHeader(bytes: Uint8Array): {
  magic: string;
  headerLength: number;
  format: number;
  trackCount: number;
  ppq: number;
  trackMagics: string[];
} {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const magic = String.fromCharCode(bytes[0], bytes[1], bytes[2], bytes[3]);
  const headerLength = view.getUint32(4, false);
  const format = view.getUint16(8, false);
  const trackCount = view.getUint16(10, false);
  const ppq = view.getUint16(12, false);

  const trackMagics: string[] = [];
  let offset = 8 + headerLength;
  while (offset + 8 <= bytes.byteLength) {
    const chunkMagic = String.fromCharCode(
      bytes[offset],
      bytes[offset + 1],
      bytes[offset + 2],
      bytes[offset + 3],
    );
    const chunkLen = view.getUint32(offset + 4, false);
    trackMagics.push(chunkMagic);
    offset += 8 + chunkLen;
  }

  return { magic, headerLength, format, trackCount, ppq, trackMagics };
}
