import React, { useEffect, useState } from 'react';
import { Download, FileMusic, Mic, Music, Play, Sliders, Square, Upload, Wand2 } from 'lucide-react';
import { studioAudio, type MixerChannelState } from '../utils/audioSynth';
import type { CatalogTrack } from '../data/seedCatalog';
import { MidiPatternExporter } from './MidiPatternExporter';
import {
  buildMidiFile,
  CHORD_PROGRESSIONS,
  getDrumPresetForGenre,
  triggerMidiDownload,
  type DrumLane,
} from '../utils/midiExport';

const GENRES = [
  'Amapiano',
  'Afrobeat',
  'Hip-hop',
  'Kasi Rap',
  'Kwaito',
  'Gqom',
  'Deep House',
  'Afro House',
  'Gospel',
  'Maskandi',
  'Jazz',
  'R&B',
  'Trap',
  'Drill',
  'Electronic',
  'Traditional African Music',
  'Cinematic Soundtracks',
];

const INITIAL_CHANNELS: MixerChannelState[] = [
  { id: 'vocals', label: 'Vocals', volume: 82, muted: false, solo: false },
  { id: 'drums', label: 'Drums', volume: 90, muted: false, solo: false },
  { id: 'bass', label: 'Bass', volume: 88, muted: false, solo: false },
  { id: 'melody', label: 'Melody', volume: 74, muted: false, solo: false },
  { id: 'instruments', label: 'Instruments', volume: 78, muted: false, solo: false },
  { id: 'effects', label: 'Effects', volume: 65, muted: false, solo: false },
  { id: 'mastering', label: 'Mastering', volume: 92, muted: false, solo: false },
];

interface MusicStudioSectionProps {
  onSaveGeneratedTrack: (track: Omit<CatalogTrack, 'id' | 'plays' | 'likes' | 'usedGearCount'>) => void;
  userName: string;
}

export function MusicStudioSection({ onSaveGeneratedTrack, userName }: MusicStudioSectionProps) {
  const [modelMode, setModelMode] = useState<'lyria-4' | 'lyria-3.5' | 'lyria-3-clip-preview'>('lyria-4');
  const [genre, setGenre] = useState('Amapiano');
  const [mood, setMood] = useState('Warm sunset township groove');
  const [bpm, setBpm] = useState(113);
  const [musicalKey, setMusicalKey] = useState('F Minor');
  const [outputFormat, setOutputFormat] = useState<'audio/mpeg' | 'audio/wav'>('audio/mpeg');
  const [prompt, setPrompt] = useState(
    'A warm Soweto Private School Amapiano track with deep log-drum bass, shaker percussion, soulful Rhodes chords, and airy saxophone hooks.',
  );
  const [lyricsDraft, setLyricsDraft] = useState('');
  const [editInstruction, setEditInstruction] = useState('');

  const [refAudioBase64, setRefAudioBase64] = useState<string>('');
  const [refAudioMime, setRefAudioMime] = useState<string>('');
  const [refAudioName, setRefAudioName] = useState<string>('');
  const [refImageBase64, setRefImageBase64] = useState<string>('');
  const [refImageMime, setRefImageMime] = useState<string>('');

  const [isGenerating, setIsGenerating] = useState(false);
  const [genError, setGenError] = useState('');
  const [generatedAudioUrl, setGeneratedAudioUrl] = useState('');
  const [generatedInteractionId, setGeneratedInteractionId] = useState('');
  const [generatedLyrics, setGeneratedLyrics] = useState('');

  const [channels, setChannels] = useState<MixerChannelState[]>(INITIAL_CHANNELS);
  const [mixerPlaying, setMixerPlaying] = useState(false);
  const [activeStep, setActiveStep] = useState(0);
  const [micRecording, setMicRecording] = useState(false);
  const [recordedTakeUrl, setRecordedTakeUrl] = useState('');
  const [mediaRecorderRef, setMediaRecorderRef] = useState<MediaRecorder | null>(null);
  const [customChords, setCustomChords] = useState<string[]>(() => [...CHORD_PROGRESSIONS['F Minor']]);
  const [drumLanes, setDrumLanes] = useState<DrumLane[]>(() => getDrumPresetForGenre('Amapiano'));

  const handleGenreChange = (nextGenre: string) => {
    setGenre(nextGenre);
    setDrumLanes(getDrumPresetForGenre(nextGenre));
  };

  const handleMusicalKeyChange = (nextKey: string) => {
    setMusicalKey(nextKey);
    setCustomChords([...(CHORD_PROGRESSIONS[nextKey] ?? ['Fm9', 'DbMaj7', 'Bbm7', 'C7alt'])]);
  };

  useEffect(() => {
    studioAudio.setChannels(channels);
  }, [channels]);

  useEffect(() => {
    studioAudio.setBpm(bpm);
  }, [bpm]);

  const handleToggleMixerPlay = () => {
    if (mixerPlaying) {
      studioAudio.stop();
      setMixerPlaying(false);
      return;
    }
    setMixerPlaying(true);
    studioAudio.startSynthLoop(bpm, channels, (step) => {
      setActiveStep(step);
    });
  };

  const updateChannel = (id: string, patch: Partial<MixerChannelState>) => {
    setChannels((prev) => prev.map((ch) => (ch.id === id ? { ...ch, ...patch } : ch)));
  };

  const handleFileUpload = (
    e: React.ChangeEvent<HTMLInputElement>,
    kind: 'audio' | 'image',
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result !== 'string') return;
      const base64 = reader.result.split(',')[1] || '';
      if (kind === 'audio') {
        setRefAudioBase64(base64);
        setRefAudioMime(file.type || 'audio/mpeg');
        setRefAudioName(file.name);
      } else {
        setRefImageBase64(base64);
        setRefImageMime(file.type || 'image/jpeg');
      }
    };
    reader.readAsDataURL(file);
  };

  const handleGenerateMusic = async (isStemEdit = false) => {
    setGenError('');
    const activePrompt = isStemEdit ? editInstruction.trim() : prompt.trim();
    if (activePrompt.length < 4) {
      setGenError(
        isStemEdit
          ? 'Enter a timeline or stem edit instruction (e.g., "Between 0:30 and 0:50, swap the synth lead with live brass").'
          : 'Describe the song, instruments, tempo, and mood before generating.',
      );
      return;
    }

    const fullPrompt = isStemEdit
      ? activePrompt
      : `${activePrompt}\nGenre: ${genre}. Mood: ${mood}. Tempo: ${bpm} BPM. Key: ${musicalKey}.${
          lyricsDraft.trim() ? `\nLyrics:\n${lyricsDraft.trim()}` : ''
        }`;

    setIsGenerating(true);
    try {
      const response = await fetch('/api/music/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: fullPrompt,
          model: isStemEdit ? 'lyria-4' : modelMode,
          outputFormat,
          previousInteractionId: isStemEdit ? generatedInteractionId : undefined,
          imageBase64: !isStemEdit && modelMode !== 'lyria-4' ? refImageBase64 || undefined : undefined,
          imageMimeType: refImageMime || undefined,
          referenceAudioBase64: !isStemEdit && modelMode === 'lyria-4' ? refAudioBase64 || undefined : undefined,
          referenceAudioMimeType: refAudioMime || undefined,
        }),
      });

      const data = await response.json();
      if (!response.ok) {
        setGenError(data.error || 'Music generation failed.');
        return;
      }

      setGeneratedAudioUrl(data.audioUrl);
      if (data.interactionId) setGeneratedInteractionId(data.interactionId);
      if (data.lyrics) setGeneratedLyrics(data.lyrics);

      onSaveGeneratedTrack({
        title: `${genre} Studio Bounce (${bpm} BPM)`,
        artistName: userName || 'Studio Creator',
        handle: '@powerdevstudio',
        city: 'Soweto',
        genre,
        bpm,
        musicalKey,
        durationSec: modelMode === 'lyria-3-clip-preview' ? 30 : 90,
        audioUrl: data.audioUrl,
        accentHex: '#F2B705',
        lyricsExcerpt: (data.lyrics || prompt).slice(0, 120),
      });
    } catch (err) {
      setGenError(err instanceof Error ? err.message : 'Network error reaching music studio API.');
    } finally {
      setIsGenerating(false);
    }
  };

  const handleToggleMicRecord = async () => {
    setGenError('');
    if (micRecording && mediaRecorderRef) {
      mediaRecorderRef.stop();
      setMicRecording(false);
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      const chunks: BlobPart[] = [];
      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunks.push(ev.data);
      };
      recorder.onstop = () => {
        const blob = new Blob(chunks, { type: 'audio/webm' });
        setRecordedTakeUrl(URL.createObjectURL(blob));
        stream.getTracks().forEach((t) => t.stop());
      };
      recorder.start();
      setMediaRecorderRef(recorder);
      setMicRecording(true);
    } catch {
      setGenError('Microphone permission is required for authorised live vocal recording.');
    }
  };

  const handleExportProject = () => {
    const projectPayload = {
      platform: 'PowerDev Music & Entertainment Hub',
      genre,
      bpm,
      musicalKey,
      chords: customChords,
      drumLanes,
      channels,
      prompt,
      lyrics: generatedLyrics || lyricsDraft,
      exportedAt: new Date().toISOString(),
    };
    const blob = new Blob([JSON.stringify(projectPayload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `powerdev-${genre.toLowerCase().replace(/\s+/g, '-')}-${bpm}bpm.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleQuickExportChordsMidi = () => {
    const summary = buildMidiFile({
      scope: 'chords',
      genre,
      musicalKey,
      bpm,
      bars: 4,
      chords: customChords,
      voicing: 'closed',
      drumLanes,
      swingPercent: 0,
      humanize: true,
    });
    triggerMidiDownload(summary);
  };

  const chords = customChords;

  return (
    <div className="space-y-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-[#1E222D] pb-6">
        <div className="space-y-1.5">
          <p className="text-xs font-medium text-[#F2B705]">
            Lyria 4 Song Engine <span aria-hidden="true">·</span> 7-Track Console <span aria-hidden="true">·</span> WAV, MP3 &amp; MIDI Export
          </p>
          <h1 className="font-display text-3xl font-bold text-[#F4F3EE]">
            AI Music Production Studio
          </h1>
          <p className="text-sm text-[#9CA3AF] max-w-2xl">
            Generate full-length songs from text, lyrics, or instrumental audio references, edit
            specific time ranges or stems across turns, mix live 7-channel studio sessions, and
            export MIDI chord progressions &amp; drum loops to external DAWs.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => {
              document.getElementById('midi-pattern-exporter')?.scrollIntoView({ behavior: 'smooth' });
            }}
            className="px-4 py-2.5 text-xs font-semibold bg-[#F2B705] text-[#0A0B0E] hover:bg-[#e5ad04] rounded-lg flex items-center gap-2 whitespace-nowrap cursor-pointer"
          >
            <FileMusic className="w-4 h-4" />
            Export MIDI (.mid)
          </button>
          <button
            type="button"
            onClick={handleExportProject}
            className="px-4 py-2.5 text-xs font-semibold bg-[#1B1F29] border border-[#2C3242] text-[#F4F3EE] hover:border-[#F2B705]/60 rounded-lg flex items-center gap-2 whitespace-nowrap cursor-pointer"
          >
            <Download className="w-4 h-4 text-[#F2B705]" />
            Export Studio Project
          </button>
        </div>
      </div>

      {/* Generation Controls & Parameters */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        <div className="xl:col-span-7 bg-[#12141A] border border-[#242834] rounded-2xl p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-base font-semibold text-[#F4F3EE] flex items-center gap-2">
              <Wand2 className="w-4 h-4 text-[#F2B705]" />
              Song &amp; Arrangement Generator
            </h2>

            <div className="flex items-center gap-1 bg-[#0A0B0E] p-1 rounded-lg border border-[#242834]">
              {[
                { id: 'lyria-4', label: 'Full Song (Lyria 4)' },
                { id: 'lyria-3.5', label: 'Image-to-Song' },
                { id: 'lyria-3-clip-preview', label: '30s Loop' },
              ].map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setModelMode(m.id as typeof modelMode)}
                  className={`px-2.5 py-1 text-xs font-medium rounded transition-colors cursor-pointer ${
                    modelMode === m.id
                      ? 'bg-[#F2B705] text-[#0A0B0E] font-semibold'
                      : 'text-[#9CA3AF] hover:text-[#F4F3EE]'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </div>

          {genError && (
            <div role="alert" className="p-3 rounded-lg bg-[#E11D48]/15 border border-[#E11D48]/40 text-xs text-[#FDA4AF]">
              {genError}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <div>
              <label htmlFor="studio-genre" className="block text-xs text-[#9CA3AF] mb-1">
                Genre
              </label>
              <select
                id="studio-genre"
                value={genre}
                onChange={(e) => handleGenreChange(e.target.value)}
                className="w-full px-3 py-2 bg-[#0A0B0E] border border-[#242834] rounded-lg text-xs text-[#F4F3EE] outline-none focus:border-[#F2B705]"
              >
                {GENRES.map((g) => (
                  <option key={g} value={g}>
                    {g}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="studio-key" className="block text-xs text-[#9CA3AF] mb-1">
                Musical Key
              </label>
              <select
                id="studio-key"
                value={musicalKey}
                onChange={(e) => handleMusicalKeyChange(e.target.value)}
                className="w-full px-3 py-2 bg-[#0A0B0E] border border-[#242834] rounded-lg text-xs text-[#F4F3EE] outline-none focus:border-[#F2B705]"
              >
                {Object.keys(CHORD_PROGRESSIONS).map((k) => (
                  <option key={k} value={k}>
                    {k}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="studio-bpm" className="block text-xs text-[#9CA3AF] mb-1">
                Tempo ({bpm} BPM)
              </label>
              <input
                id="studio-bpm"
                type="range"
                min={70}
                max={160}
                value={bpm}
                onChange={(e) => setBpm(Number(e.target.value))}
                className="studio-fader w-full mt-2"
              />
            </div>

            <div>
              <label htmlFor="studio-format" className="block text-xs text-[#9CA3AF] mb-1">
                Master Format
              </label>
              <select
                id="studio-format"
                value={outputFormat}
                onChange={(e) => setOutputFormat(e.target.value as 'audio/mpeg' | 'audio/wav')}
                className="w-full px-3 py-2 bg-[#0A0B0E] border border-[#242834] rounded-lg text-xs text-[#F4F3EE] outline-none focus:border-[#F2B705]"
              >
                <option value="audio/mpeg">MP3 (Fast Stream)</option>
                <option value="audio/wav">WAV (Lossless Master)</option>
              </select>
            </div>
          </div>

          <div className="p-3 bg-[#0A0B0E] border border-[#242834] rounded-lg flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[#9CA3AF]">Chord Progression ({musicalKey}):</span>
              <span className="font-mono text-[#F2B705] font-medium">
                {chords.join('  →  ')}
              </span>
            </div>
            <button
              type="button"
              onClick={handleQuickExportChordsMidi}
              className="px-2.5 py-1 text-[11px] font-medium bg-[#161922] border border-[#2C3242] text-[#F4F3EE] hover:border-[#F2B705]/60 rounded-md flex items-center gap-1 cursor-pointer shrink-0"
            >
              <Download className="w-3 h-3 text-[#F2B705]" />
              Quick .mid
            </button>
          </div>

          <div>
            <label htmlFor="studio-mood" className="block text-xs text-[#9CA3AF] mb-1">
              Mood &amp; Instrumentation Direction
            </label>
            <input
              id="studio-mood"
              type="text"
              value={mood}
              onChange={(e) => setMood(e.target.value)}
              className="w-full px-3 py-2 bg-[#0A0B0E] border border-[#242834] rounded-lg text-sm text-[#F4F3EE] outline-none focus:border-[#F2B705]"
            />
          </div>

          <div>
            <label htmlFor="studio-prompt" className="block text-xs text-[#9CA3AF] mb-1">
              Production Prompt
            </label>
            <textarea
              id="studio-prompt"
              rows={3}
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              className="w-full px-3 py-2 bg-[#0A0B0E] border border-[#242834] rounded-lg text-sm text-[#F4F3EE] outline-none focus:border-[#F2B705]"
            />
          </div>

          <div>
            <label htmlFor="studio-lyrics" className="block text-xs text-[#9CA3AF] mb-1">
              Optional Lyrics (Lyrics-to-Song)
            </label>
            <textarea
              id="studio-lyrics"
              rows={2}
              value={lyricsDraft}
              onChange={(e) => setLyricsDraft(e.target.value)}
              placeholder="[Verse] From Soweto streets to the midnight booth..."
              className="w-full px-3 py-2 bg-[#0A0B0E] border border-[#242834] rounded-lg text-sm text-[#F4F3EE] outline-none focus:border-[#F2B705]"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            {modelMode === 'lyria-4' ? (
              <label className="px-3 py-2 text-xs font-medium bg-[#1B1F29] border border-[#2C3242] text-[#D1D5DB] hover:border-[#F2B705]/60 rounded-lg cursor-pointer flex items-center gap-2">
                <Upload className="w-3.5 h-3.5 text-[#F2B705]" />
                {refAudioName ? `Ref: ${refAudioName}` : 'Attach Instrumental Ref (MP3/WAV)'}
                <input
                  type="file"
                  accept="audio/mpeg,audio/mp3,audio/wav"
                  onChange={(e) => handleFileUpload(e, 'audio')}
                  className="sr-only"
                />
              </label>
            ) : (
              <label className="px-3 py-2 text-xs font-medium bg-[#1B1F29] border border-[#2C3242] text-[#D1D5DB] hover:border-[#F2B705]/60 rounded-lg cursor-pointer flex items-center gap-2">
                <Upload className="w-3.5 h-3.5 text-[#F2B705]" />
                {refImageBase64 ? 'Cover Image Attached' : 'Attach Mood Image'}
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => handleFileUpload(e, 'image')}
                  className="sr-only"
                />
              </label>
            )}

            <button
              type="button"
              onClick={() => void handleGenerateMusic(false)}
              disabled={isGenerating}
              className="px-5 py-2.5 text-xs font-semibold bg-[#F2B705] text-[#0A0B0E] rounded-lg hover:bg-[#e5ad04] transition-colors disabled:opacity-60 cursor-pointer"
            >
              {isGenerating ? 'Synthesizing Audio...' : 'Generate Studio Track'}
            </button>
          </div>
        </div>

        {/* Output Preview, Multi-Turn Stem Edit & Vocal Booth */}
        <div className="xl:col-span-5 space-y-6">
          <div className="bg-[#12141A] border border-[#242834] rounded-2xl p-6 space-y-4">
            <h2 className="text-base font-semibold text-[#F4F3EE] flex items-center gap-2">
              <Music className="w-4 h-4 text-[#F2B705]" />
              Master Output &amp; Multi-Turn Stem Edit
            </h2>

            {generatedAudioUrl ? (
              <div className="space-y-4">
                <audio controls src={generatedAudioUrl} className="w-full" />
                <div className="flex items-center justify-between text-xs text-[#9CA3AF]">
                  <span>Session ready for download or stem editing</span>
                  <a
                    href={generatedAudioUrl}
                    download={`powerdev-track.${outputFormat === 'audio/wav' ? 'wav' : 'mp3'}`}
                    className="text-[#F2B705] hover:underline font-medium"
                  >
                    Download {outputFormat === 'audio/wav' ? 'WAV' : 'MP3'}
                  </a>
                </div>
                {generatedLyrics && (
                  <pre className="p-3 bg-[#0A0B0E] border border-[#242834] rounded-lg text-xs text-[#D1D5DB] whitespace-pre-wrap max-h-36 overflow-y-auto">
                    {generatedLyrics}
                  </pre>
                )}

                {generatedInteractionId && (
                  <div className="pt-3 border-t border-[#1E222D] space-y-2.5">
                    <label htmlFor="stem-edit-input" className="block text-xs font-medium text-[#D1D5DB]">
                      Multi-Turn Section / Stem Edit (Lyria 4)
                    </label>
                    <input
                      id="stem-edit-input"
                      type="text"
                      value={editInstruction}
                      onChange={(e) => setEditInstruction(e.target.value)}
                      placeholder="e.g., Between 0:30 and 0:50, isolate drums and add brass stabs"
                      className="w-full px-3 py-2 bg-[#0A0B0E] border border-[#242834] rounded-lg text-xs text-[#F4F3EE] outline-none focus:border-[#F2B705]"
                    />
                    <button
                      type="button"
                      onClick={() => void handleGenerateMusic(true)}
                      disabled={isGenerating}
                      className="w-full py-2 text-xs font-semibold bg-[#1B1F29] border border-[#2C3242] text-[#F4F3EE] hover:border-[#F2B705]/60 rounded-lg cursor-pointer"
                    >
                      Apply Multi-Turn Edit
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <p className="text-sm text-[#9CA3AF] leading-relaxed">
                Generated MP3 or lossless WAV tracks will appear here with multi-turn timeline
                inpainting, stem isolation, and direct export.
              </p>
            )}
          </div>

          {/* Authorised Live Vocal Booth */}
          <div className="bg-[#12141A] border border-[#242834] rounded-2xl p-6 space-y-4">
            <h2 className="text-base font-semibold text-[#F4F3EE] flex items-center gap-2">
              <Mic className="w-4 h-4 text-[#E11D48]" />
              Authorised Vocal Take Recorder
            </h2>
            <p className="text-xs text-[#9CA3AF]">
              Record live vocals, ad-libs, or acoustic guitar takes straight from your audio
              interface into the session.
            </p>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => void handleToggleMicRecord()}
                className={`px-4 py-2 text-xs font-semibold rounded-lg flex items-center gap-2 cursor-pointer ${
                  micRecording
                    ? 'bg-[#E11D48] text-white'
                    : 'bg-[#1B1F29] border border-[#2C3242] text-[#F4F3EE] hover:border-[#E11D48]/60'
                }`}
              >
                {micRecording ? <Square className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5" />}
                {micRecording ? 'Stop Recording' : 'Record Vocal Take'}
              </button>
            </div>
            {recordedTakeUrl && (
              <audio controls src={recordedTakeUrl} className="w-full pt-1" />
            )}
          </div>
        </div>
      </div>

      {/* MIDI Pattern & Loop Exporter */}
      <MidiPatternExporter
        genre={genre}
        musicalKey={musicalKey}
        bpm={bpm}
        chords={customChords}
        onChordsChange={setCustomChords}
        drumLanes={drumLanes}
        onDrumLanesChange={setDrumLanes}
        activeStep={activeStep}
        mixerPlaying={mixerPlaying}
      />

      {/* Interactive 7-Track Multitrack Console */}
      <section className="bg-[#12141A] border border-[#242834] rounded-2xl p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#1E222D] pb-4">
          <div>
            <h2 className="text-base font-semibold text-[#F4F3EE] flex items-center gap-2">
              <Sliders className="w-4 h-4 text-[#F2B705]" />
              Interactive 7-Track Console
            </h2>
            <p className="text-xs text-[#9CA3AF] mt-0.5">
              Audition live groove stems at {bpm} BPM with real mute, solo, and channel faders.
            </p>
          </div>

          <div className="flex items-center gap-3">
            <span className="font-mono text-xs text-[#9CA3AF] tabular-nums">
              Step {String(activeStep + 1).padStart(2, '0')} / 16
            </span>
            <button
              type="button"
              onClick={handleToggleMixerPlay}
              className={`px-4 py-2 text-xs font-semibold rounded-lg flex items-center gap-2 cursor-pointer ${
                mixerPlaying
                  ? 'bg-[#E11D48] text-white'
                  : 'bg-[#F2B705] text-[#0A0B0E]'
              }`}
            >
              {mixerPlaying ? <Square className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
              {mixerPlaying ? 'Stop Console' : 'Play Multitrack'}
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3">
          {channels.map((ch) => (
            <div
              key={ch.id}
              className="bg-[#0A0B0E] border border-[#242834] rounded-xl p-3.5 flex flex-col justify-between gap-3"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[#F4F3EE]">{ch.label}</span>
                <span className="font-mono text-[11px] text-[#9CA3AF] tabular-nums">
                  {ch.volume}%
                </span>
              </div>

              <input
                type="range"
                aria-label={`${ch.label} volume`}
                min={0}
                max={100}
                value={ch.volume}
                onChange={(e) => updateChannel(ch.id, { volume: Number(e.target.value) })}
                className="studio-fader w-full"
              />

              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={() => updateChannel(ch.id, { muted: !ch.muted })}
                  aria-pressed={ch.muted}
                  className={`py-1 text-[11px] font-mono rounded border cursor-pointer ${
                    ch.muted
                      ? 'bg-[#E11D48]/20 border-[#E11D48] text-[#FDA4AF]'
                      : 'bg-[#161922] border-[#242834] text-[#9CA3AF]'
                  }`}
                >
                  MUTE
                </button>
                <button
                  type="button"
                  onClick={() => updateChannel(ch.id, { solo: !ch.solo })}
                  aria-pressed={ch.solo}
                  className={`py-1 text-[11px] font-mono rounded border cursor-pointer ${
                    ch.solo
                      ? 'bg-[#F2B705]/20 border-[#F2B705] text-[#F2B705]'
                      : 'bg-[#161922] border-[#242834] text-[#9CA3AF]'
                  }`}
                >
                  SOLO
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
