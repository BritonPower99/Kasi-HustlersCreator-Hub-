import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Download,
  FileMusic,
  Play,
  RotateCcw,
  Trash2,
  Volume2,
} from 'lucide-react';
import { studioAudio } from '../utils/audioSynth';
import {
  buildMidiFile,
  CHORD_OPTIONS,
  getChordMidiNotes,
  getDrumPresetForGenre,
  MIDI_PPQ,
  midiNoteToName,
  triggerMidiDownload,
  type ChordVoicingMode,
  type DrumLane,
  type MidiExportScope,
  type MidiExportSummary,
} from '../utils/midiExport';

interface MidiPatternExporterProps {
  genre: string;
  musicalKey: string;
  bpm: number;
  chords: string[];
  onChordsChange: (nextChords: string[]) => void;
  drumLanes: DrumLane[];
  onDrumLanesChange: (nextLanes: DrumLane[]) => void;
  activeStep: number;
  mixerPlaying: boolean;
}

const BAR_OPTIONS = [1, 2, 4, 8];

export function MidiPatternExporter({
  genre,
  musicalKey,
  bpm,
  chords,
  onChordsChange,
  drumLanes,
  onDrumLanesChange,
  activeStep,
  mixerPlaying,
}: MidiPatternExporterProps) {
  const [scope, setScope] = useState<MidiExportScope>('both');
  const [bars, setBars] = useState<number>(4);
  const [voicing, setVoicing] = useState<ChordVoicingMode>('closed');
  const [swingPercent, setSwingPercent] = useState<number>(16);
  const [humanize, setHumanize] = useState<boolean>(true);
  const [lastExport, setLastExport] = useState<MidiExportSummary | null>(null);
  const [auditioningLoop, setAuditioningLoop] = useState<boolean>(false);

  const previewSummary = useMemo(
    () =>
      buildMidiFile({
        scope,
        genre,
        musicalKey,
        bpm,
        bars,
        chords,
        voicing,
        drumLanes,
        swingPercent,
        humanize,
      }),
    [scope, genre, musicalKey, bpm, bars, chords, voicing, drumLanes, swingPercent, humanize],
  );

  const activeStepCount = useMemo(
    () => drumLanes.reduce((sum, lane) => sum + lane.steps.filter(Boolean).length, 0),
    [drumLanes],
  );

  const handleToggleStep = (laneId: DrumLane['id'], stepIndex: number) => {
    const next = drumLanes.map((lane) => {
      if (lane.id !== laneId) return lane;
      const updatedSteps = [...lane.steps];
      const nextVal = !updatedSteps[stepIndex];
      updatedSteps[stepIndex] = nextVal;
      if (nextVal) {
        studioAudio.auditionDrumHit(lane.midiNote);
      }
      return { ...lane, steps: updatedSteps };
    });
    onDrumLanesChange(next);
  };

  const handleChordSlotChange = (index: number, symbol: string) => {
    const next = [...chords];
    next[index] = symbol;
    onChordsChange(next);
    studioAudio.auditionChord(getChordMidiNotes(symbol, voicing));
  };

  const handleLoadGenrePreset = () => {
    onDrumLanesChange(getDrumPresetForGenre(genre));
  };

  const handleClearDrums = () => {
    onDrumLanesChange(
      drumLanes.map((lane) => ({
        ...lane,
        steps: Array.from({ length: 16 }, () => false),
      })),
    );
  };

  const handleExport = (targetScope: MidiExportScope) => {
    const summary = buildMidiFile({
      scope: targetScope,
      genre,
      musicalKey,
      bpm,
      bars,
      chords,
      voicing,
      drumLanes,
      swingPercent,
      humanize,
    });
    triggerMidiDownload(summary);
    setLastExport(summary);
  };

  const handleAuditionProgression = () => {
    if (auditioningLoop) return;
    setAuditioningLoop(true);
    const beatMs = Math.max(420, Math.min(950, (60 / bpm) * 1000 * 1.4));
    chords.forEach((symbol, idx) => {
      window.setTimeout(() => {
        studioAudio.auditionChord(getChordMidiNotes(symbol, voicing));
        if (idx === chords.length - 1) {
          window.setTimeout(() => setAuditioningLoop(false), beatMs);
        }
      }, idx * beatMs);
    });
  };

  const noStepsSelected = activeStepCount === 0;

  return (
    <section
      id="midi-pattern-exporter"
      aria-labelledby="midi-exporter-heading"
      className="bg-[#12141A] border border-[#242834] rounded-2xl p-6 space-y-6"
    >
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-[#1E222D] pb-4">
        <div className="space-y-1">
          <h2
            id="midi-exporter-heading"
            className="text-base font-semibold text-[#F4F3EE] flex items-center gap-2"
          >
            <FileMusic className="w-4 h-4 text-[#F2B705]" />
            MIDI Pattern &amp; Loop Exporter (.mid)
          </h2>
          <p className="text-xs text-[#9CA3AF]">
            Build chord voicings and GM-mapped drum patterns ready to drag into FL Studio, Ableton
            Live, Logic Pro, or any external DAW ({bpm} BPM · {musicalKey} · {MIDI_PPQ} PPQ).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => handleExport('chords')}
            className="px-3 py-2 text-xs font-medium bg-[#1B1F29] border border-[#2C3242] text-[#F4F3EE] hover:border-[#F2B705]/60 rounded-lg flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
          >
            <Download className="w-3.5 h-3.5 text-[#F2B705]" />
            Chords .mid
          </button>
          <button
            type="button"
            onClick={() => handleExport('drums')}
            disabled={noStepsSelected}
            className="px-3 py-2 text-xs font-medium bg-[#1B1F29] border border-[#2C3242] text-[#F4F3EE] hover:border-[#F2B705]/60 rounded-lg flex items-center gap-1.5 whitespace-nowrap cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
          >
            <Download className="w-3.5 h-3.5 text-[#F2B705]" />
            Drums .mid
          </button>
          <button
            type="button"
            onClick={() => handleExport(scope)}
            disabled={scope !== 'chords' && noStepsSelected}
            className="px-4 py-2 text-xs font-semibold bg-[#F2B705] text-[#0A0B0E] hover:bg-[#e5ad04] rounded-lg flex items-center gap-1.5 whitespace-nowrap cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
          >
            <Download className="w-3.5 h-3.5" />
            Export MIDI (.mid)
          </button>
        </div>
      </div>

      {/* Export Options Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-[1.25fr_0.85fr_1.1fr_1fr_1.15fr] gap-3">
        <div>
          <label htmlFor="midi-scope" className="block text-xs text-[#9CA3AF] mb-1">
            Export Scope
          </label>
          <select
            id="midi-scope"
            value={scope}
            onChange={(e) => setScope(e.target.value as MidiExportScope)}
            className="w-full h-[34px] px-3 bg-[#0A0B0E] border border-[#242834] rounded-lg text-xs text-[#F4F3EE] outline-none focus:border-[#F2B705]"
          >
            <option value="both">Chords + Drums (Multi)</option>
            <option value="chords">Chords Only (Format 0)</option>
            <option value="drums">Drums Only (GM Ch. 10)</option>
          </select>
        </div>

        <div>
          <label htmlFor="midi-bars" className="block text-xs text-[#9CA3AF] mb-1">
            Loop Length
          </label>
          <select
            id="midi-bars"
            value={bars}
            onChange={(e) => setBars(Number(e.target.value))}
            className="w-full h-[34px] px-3 bg-[#0A0B0E] border border-[#242834] rounded-lg text-xs text-[#F4F3EE] outline-none focus:border-[#F2B705]"
          >
            {BAR_OPTIONS.map((b) => (
              <option key={b} value={b}>
                {b} {b === 1 ? 'Bar' : 'Bars'}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="midi-voicing" className="block text-xs text-[#9CA3AF] mb-1">
            Chord Voicing
          </label>
          <select
            id="midi-voicing"
            value={voicing}
            onChange={(e) => setVoicing(e.target.value as ChordVoicingMode)}
            className="w-full h-[34px] px-3 bg-[#0A0B0E] border border-[#242834] rounded-lg text-xs text-[#F4F3EE] outline-none focus:border-[#F2B705]"
          >
            <option value="closed">Closed (Rhodes Keys)</option>
            <option value="spread">Spread (Wide Pad)</option>
            <option value="root7">Root + 3rd + 7th</option>
          </select>
        </div>

        <div>
          <label htmlFor="midi-swing" className="block text-xs text-[#9CA3AF] mb-1">
            Groove Swing ({swingPercent}%)
          </label>
          <div className="h-[34px] flex items-center px-3 bg-[#0A0B0E] border border-[#242834] rounded-lg">
            <input
              id="midi-swing"
              type="range"
              min={0}
              max={66}
              value={swingPercent}
              onChange={(e) => setSwingPercent(Number(e.target.value))}
              className="studio-fader w-full"
            />
          </div>
        </div>

        <div className="flex flex-col justify-end">
          <label className="flex items-center gap-2 h-[34px] px-3 bg-[#0A0B0E] border border-[#242834] rounded-lg text-xs text-[#D1D5DB] cursor-pointer hover:border-[#F2B705]/40 whitespace-nowrap">
            <input
              type="checkbox"
              checked={humanize}
              onChange={(e) => setHumanize(e.target.checked)}
              className="accent-[#F2B705]"
            />
            <span>Humanize Velocity</span>
          </label>
        </div>
      </div>

      {/* Live SMF Metadata Summary */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-3.5 py-2.5 bg-[#0A0B0E] border border-[#1E222D] rounded-lg text-xs">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 font-mono text-[#D1D5DB] tabular-nums">
          <span>SMF Format {previewSummary.format}</span>
          <span>{previewSummary.trackCount} {previewSummary.trackCount === 1 ? 'Track' : 'Tracks'}</span>
          <span>{previewSummary.totalNoteCount} MIDI Notes</span>
          <span>{previewSummary.bars} Bars ({previewSummary.durationSec}s)</span>
          <span>{previewSummary.byteLength} bytes</span>
        </div>
        <span className="font-mono text-[11px] text-[#9CA3AF] truncate max-w-full">
          {previewSummary.filename}
        </span>
      </div>

      {/* Export Confirmation */}
      {lastExport && (
        <div
          role="status"
          aria-live="polite"
          className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 px-4 py-3 rounded-lg bg-[#10B981]/10 border border-[#10B981]/40 text-xs text-[#A7F3D0]"
        >
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>
              Exported <strong className="font-mono text-[#F4F3EE]">{lastExport.filename}</strong>{' '}
              ({lastExport.totalNoteCount} notes, {lastExport.trackCount}{' '}
              {lastExport.trackCount === 1 ? 'track' : 'tracks'}, {lastExport.byteLength} bytes)
            </span>
          </div>
          <span className="text-[11px] text-[#6EE7B7] whitespace-nowrap">
            Ready for FL Studio / Ableton
          </span>
        </div>
      )}

      {/* Chord Progression Builder */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-[#9CA3AF]">
            Chord Progression (Click Chord to Audition)
          </h3>
          <button
            type="button"
            onClick={handleAuditionProgression}
            disabled={auditioningLoop}
            className="px-2.5 py-1 text-xs font-medium bg-[#1B1F29] border border-[#2C3242] text-[#F4F3EE] hover:border-[#F2B705]/60 rounded-lg flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <Play className="w-3 h-3 text-[#F2B705]" />
            {auditioningLoop ? 'Playing Chords...' : 'Audition Chords'}
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {chords.map((symbol, idx) => {
            const notes = getChordMidiNotes(symbol, voicing);
            const noteNames = notes.map(midiNoteToName).join(' ');
            return (
              <div
                key={`chord-slot-${idx}`}
                className="bg-[#0A0B0E] border border-[#242834] rounded-xl p-3 space-y-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-mono text-[#6B7280]">
                    Bar {idx + 1}
                  </span>
                  <button
                    type="button"
                    onClick={() => studioAudio.auditionChord(notes)}
                    aria-label={`Audition bar ${idx + 1} chord ${symbol}`}
                    className="p-1 rounded bg-[#161922] border border-[#242834] text-[#F2B705] hover:border-[#F2B705]/60 cursor-pointer"
                  >
                    <Volume2 className="w-3.5 h-3.5" />
                  </button>
                </div>

                <label htmlFor={`chord-select-${idx}`} className="sr-only">
                  Bar {idx + 1} chord
                </label>
                <select
                  id={`chord-select-${idx}`}
                  value={symbol}
                  onChange={(e) => handleChordSlotChange(idx, e.target.value)}
                  className="w-full px-2.5 py-1.5 bg-[#12141A] border border-[#242834] rounded-lg text-sm font-mono font-semibold text-[#F2B705] outline-none focus:border-[#F2B705]"
                >
                  {!CHORD_OPTIONS.includes(symbol) && (
                    <option value={symbol}>{symbol}</option>
                  )}
                  {CHORD_OPTIONS.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>

                <p className="font-mono text-[11px] text-[#9CA3AF] truncate" title={noteNames}>
                  {noteNames}
                </p>
              </div>
            );
          })}
        </div>
      </div>

      {/* 16-Step GM Drum Loop Sequencer */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="space-y-0.5">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[#9CA3AF]">
              16-Step Drum Loop (General MIDI Channel 10)
            </h3>
            <p className="text-[11px] text-[#6B7280]">
              {activeStepCount} active hits · Preset matched to {genre}
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleLoadGenrePreset}
              className="px-2.5 py-1 text-xs font-medium bg-[#1B1F29] border border-[#2C3242] text-[#F4F3EE] hover:border-[#F2B705]/60 rounded-lg flex items-center gap-1.5 cursor-pointer"
            >
              <RotateCcw className="w-3 h-3 text-[#F2B705]" />
              Load {genre} Preset
            </button>
            <button
              type="button"
              onClick={handleClearDrums}
              className="px-2.5 py-1 text-xs font-medium bg-[#1B1F29] border border-[#2C3242] text-[#9CA3AF] hover:text-[#FDA4AF] hover:border-[#E11D48]/50 rounded-lg flex items-center gap-1.5 cursor-pointer"
            >
              <Trash2 className="w-3 h-3" />
              Clear Grid
            </button>
          </div>
        </div>

        <div className="overflow-x-auto pb-1">
          <div className="min-w-[660px] space-y-1.5">
            {/* Step Number Ruler */}
            <div className="grid grid-cols-[136px_repeat(16,minmax(0,1fr))] gap-1 items-center text-[10px] font-mono text-[#6B7280]">
              <span className="px-1">Instrument / Note</span>
              {Array.from({ length: 16 }, (_, s) => (
                <span
                  key={`hdr-${s}`}
                  className={`text-center py-0.5 rounded ${
                    mixerPlaying && activeStep === s
                      ? 'bg-[#F2B705]/25 text-[#F2B705] font-bold'
                      : s % 4 === 0
                        ? 'text-[#D1D5DB] font-semibold'
                        : ''
                  }`}
                >
                  {s + 1}
                </span>
              ))}
            </div>

            {drumLanes.map((lane) => (
              <div
                key={lane.id}
                className="grid grid-cols-[136px_repeat(16,minmax(0,1fr))] gap-1 items-center"
              >
                <button
                  type="button"
                  onClick={() => studioAudio.auditionDrumHit(lane.midiNote)}
                  className="text-left px-2 py-1.5 rounded-lg bg-[#0A0B0E] border border-[#242834] hover:border-[#F2B705]/50 flex items-center justify-between gap-1 cursor-pointer"
                  aria-label={`Audition ${lane.label} (MIDI ${lane.midiNote})`}
                >
                  <span className="text-xs font-medium text-[#F4F3EE] truncate">{lane.label}</span>
                  <span className="font-mono text-[10px] text-[#6B7280] shrink-0">
                    {midiNoteToName(lane.midiNote)}
                  </span>
                </button>

                {lane.steps.map((isOn, sIdx) => {
                  const isBeatStart = sIdx % 4 === 0;
                  const isPlayhead = mixerPlaying && activeStep === sIdx;
                  return (
                    <button
                      key={`${lane.id}-${sIdx}`}
                      type="button"
                      aria-pressed={isOn}
                      aria-label={`Toggle ${lane.label} step ${sIdx + 1}`}
                      onClick={() => handleToggleStep(lane.id, sIdx)}
                      className={`h-8 rounded-md border transition-colors cursor-pointer ${
                        isOn
                          ? isPlayhead
                            ? 'bg-[#FDE047] border-[#FDE047]'
                            : 'bg-[#F2B705] border-[#F2B705]'
                          : isPlayhead
                            ? 'bg-[#1F2533] border-[#F2B705]/60'
                            : isBeatStart
                              ? 'bg-[#161922] border-[#2C3242] hover:border-[#F2B705]/50'
                              : 'bg-[#0A0B0E] border-[#1E222D] hover:border-[#F2B705]/50'
                      }`}
                    />
                  );
                })}
              </div>
            ))}
          </div>
        </div>

        {noStepsSelected && (
          <p className="text-xs text-[#FDA4AF]">
            Drum grid is empty — toggle steps above or click “Load {genre} Preset” to enable drum
            MIDI export.
          </p>
        )}
      </div>
    </section>
  );
}
