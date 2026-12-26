import React, { useState } from 'react';
import { Clapperboard, Image as ImageIcon, PenTool, Upload, UserCheck } from 'lucide-react';

interface VisualAndWritersSectionProps {
  mode: 'video-studio' | 'graphics-studio' | 'writers-room';
}

export function VisualAndWritersSection({ mode }: VisualAndWritersSectionProps) {
  // Video studio state
  const [videoPrompt, setVideoPrompt] = useState(
    'Golden-hour tracking shot following a South African dancer through Vilakazi Street in Soweto, warm film grain, 35mm cinema lens, vibrant energy.',
  );
  const [videoAspect, setVideoAspect] = useState<'16:9' | '9:16'>('16:9');
  const [videoDuration, setVideoDuration] = useState('8s');
  const [videoRefBase64, setVideoRefBase64] = useState('');
  const [videoRefMime, setVideoRefMime] = useState('');
  const [videoUrl, setVideoUrl] = useState('');
  const [videoLoading, setVideoLoading] = useState(false);
  const [videoError, setVideoError] = useState('');
  const [storyboardScenes, setStoryboardScenes] = useState([
    { shot: 'Scene 01 · Establishing', angle: 'Wide 24mm Low Angle', lighting: 'Amber dusk backlight', notes: 'Producer opens studio window overlooking Soweto towers.' },
    { shot: 'Scene 02 · Performance', angle: '35mm Handheld Push', lighting: 'Tungsten key + cool blue fill', notes: 'Vocalist delivers chorus hook in vocal booth.' },
  ]);

  // Graphics & character studio state
  const [gfxCategory, setGfxCategory] = useState('Album Cover');
  const [gfxAspect, setGfxAspect] = useState<'1:1' | '4:3' | '16:9' | '3:4'>('1:1');
  const [characterProfile, setCharacterProfile] = useState('Kabelo — 25yo Soweto producer, braided hair, mustard utility jacket, round gold frames');
  const [gfxPrompt, setGfxPrompt] = useState(
    'Minimalist luxury vinyl album cover art inspired by Johannesburg concrete architecture and warm gold geometric foil.',
  );
  const [gfxRefBase64, setGfxRefBase64] = useState('');
  const [gfxRefMime, setGfxRefMime] = useState('');
  const [gfxResultUrl, setGfxResultUrl] = useState('');
  const [gfxLoading, setGfxLoading] = useState(false);
  const [gfxError, setGfxError] = useState('');

  // Writers room state
  const [writerMode, setWriterMode] = useState('Songwriting & Hook');
  const [writerGenre, setWriterGenre] = useState('Amapiano / Kasi Rap');
  const [writerLang, setWriterLang] = useState('English + isiZulu + Pretoria Slang');
  const [writerBrief, setWriterBrief] = useState(
    'Write a triumphant 16-bar verse and hypnotic chorus about turning a bedroom studio in Mamelodi into an independent master-owning label.',
  );
  const [writerOutput, setWriterOutput] = useState('');
  const [writerHistory, setWriterHistory] = useState<Array<{ title: string; snippet: string; date: string }>>([]);
  const [writerLoading, setWriterLoading] = useState(false);
  const [writerError, setWriterError] = useState('');

  const handleImageAttach = (
    e: React.ChangeEvent<HTMLInputElement>,
    target: 'video' | 'gfx',
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result !== 'string') return;
      const b64 = reader.result.split(',')[1] || '';
      if (target === 'video') {
        setVideoRefBase64(b64);
        setVideoRefMime(file.type || 'image/jpeg');
      } else {
        setGfxRefBase64(b64);
        setGfxRefMime(file.type || 'image/jpeg');
      }
    };
    reader.readAsDataURL(file);
  };

  const handleGenerateVideo = async () => {
    setVideoError('');
    setVideoLoading(true);
    try {
      const res = await fetch('/api/video/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: videoPrompt,
          aspectRatio: videoAspect,
          duration: videoDuration,
          imageBase64: videoRefBase64 || undefined,
          imageMimeType: videoRefMime || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setVideoError(data.error || 'Video generation failed.');
        return;
      }
      setVideoUrl(data.videoUrl);
    } catch (err) {
      setVideoError(err instanceof Error ? err.message : 'Network error generating video.');
    } finally {
      setVideoLoading(false);
    }
  };

  const handleGenerateGraphic = async () => {
    setGfxError('');
    setGfxLoading(true);
    try {
      const composedPrompt =
        gfxCategory === 'Consistent Character Concept'
          ? `${gfxPrompt}\nCharacter Sheet Reference: ${characterProfile}`
          : `${gfxCategory}: ${gfxPrompt}`;

      const res = await fetch('/api/graphics/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: composedPrompt,
          aspectRatio: gfxAspect,
          referenceImageBase64: gfxRefBase64 || undefined,
          referenceImageMimeType: gfxRefMime || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setGfxError(data.error || 'Artwork generation failed.');
        return;
      }
      setGfxResultUrl(data.imageUrl);
    } catch (err) {
      setGfxError(err instanceof Error ? err.message : 'Network error generating artwork.');
    } finally {
      setGfxLoading(false);
    }
  };

  const handleGenerateWriting = async () => {
    setWriterError('');
    setWriterLoading(true);
    try {
      const res = await fetch('/api/writers/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: writerMode,
          genre: writerGenre,
          language: writerLang,
          prompt: writerBrief,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setWriterError(data.error || 'Writers room request failed.');
        return;
      }
      setWriterOutput(data.text || '');
      setWriterHistory((prev) => [
        {
          title: `${writerMode} · ${writerGenre}`,
          snippet: (data.text || '').slice(0, 140),
          date: new Date().toLocaleTimeString(),
        },
        ...prev.slice(0, 5),
      ]);
    } catch (err) {
      setWriterError(err instanceof Error ? err.message : 'Network error in AI Writers Room.');
    } finally {
      setWriterLoading(false);
    }
  };

  if (mode === 'video-studio') {
    return (
      <div className="space-y-8">
        <div className="border-b border-[#1E222D] pb-6 space-y-1.5">
          <p className="text-xs font-medium text-[#F2B705]">
            Omni Flash Video Engine <span aria-hidden="true">·</span> Storyboards &amp; Reels
          </p>
          <h1 className="font-display text-3xl font-bold text-[#F4F3EE]">
            AI Video &amp; Film Production Studio
          </h1>
          <p className="text-sm text-[#9CA3AF] max-w-2xl">
            Produce music-video scenes, short-form township reels, and animated visualisers from
            text or reference stills, plus structured shot lists and lighting direction.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-6 bg-[#12141A] border border-[#242834] rounded-2xl p-6 space-y-4">
            <h2 className="text-base font-semibold text-[#F4F3EE] flex items-center gap-2">
              <Clapperboard className="w-4 h-4 text-[#F2B705]" />
              Text-to-Video &amp; Image-to-Video
            </h2>
            {videoError && (
              <div role="alert" className="p-3 rounded-lg bg-[#E11D48]/15 border border-[#E11D48]/40 text-xs text-[#FDA4AF]">
                {videoError}
              </div>
            )}

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="vid-aspect" className="block text-xs text-[#9CA3AF] mb-1">
                  Aspect Ratio
                </label>
                <select
                  id="vid-aspect"
                  value={videoAspect}
                  onChange={(e) => setVideoAspect(e.target.value as '16:9' | '9:16')}
                  className="w-full px-3 py-2 bg-[#0A0B0E] border border-[#242834] rounded-lg text-xs text-[#F4F3EE]"
                >
                  <option value="16:9">16:9 Cinema / Music Video</option>
                  <option value="9:16">9:16 Vertical Reel</option>
                </select>
              </div>
              <div>
                <label htmlFor="vid-duration" className="block text-xs text-[#9CA3AF] mb-1">
                  Clip Duration
                </label>
                <select
                  id="vid-duration"
                  value={videoDuration}
                  onChange={(e) => setVideoDuration(e.target.value)}
                  className="w-full px-3 py-2 bg-[#0A0B0E] border border-[#242834] rounded-lg text-xs text-[#F4F3EE]"
                >
                  <option value="5s">5 seconds</option>
                  <option value="8s">8 seconds</option>
                  <option value="12s">12 seconds</option>
                </select>
              </div>
            </div>

            <div>
              <label htmlFor="vid-prompt" className="block text-xs text-[#9CA3AF] mb-1">
                Scene &amp; Cinematography Prompt
              </label>
              <textarea
                id="vid-prompt"
                rows={4}
                value={videoPrompt}
                onChange={(e) => setVideoPrompt(e.target.value)}
                className="w-full px-3 py-2 bg-[#0A0B0E] border border-[#242834] rounded-lg text-sm text-[#F4F3EE]"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <label className="px-3 py-2 text-xs font-medium bg-[#1B1F29] border border-[#2C3242] text-[#D1D5DB] rounded-lg cursor-pointer flex items-center gap-2">
                <Upload className="w-3.5 h-3.5 text-[#F2B705]" />
                {videoRefBase64 ? 'Keyframe Attached' : 'Attach Keyframe (Optional)'}
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => handleImageAttach(e, 'video')}
                  className="sr-only"
                />
              </label>

              <button
                type="button"
                onClick={() => void handleGenerateVideo()}
                disabled={videoLoading}
                className="px-5 py-2.5 text-xs font-semibold bg-[#F2B705] text-[#0A0B0E] rounded-lg hover:bg-[#e5ad04] disabled:opacity-60 cursor-pointer"
              >
                {videoLoading ? 'Rendering Scene...' : 'Generate Video Scene'}
              </button>
            </div>
          </div>

          <div className="lg:col-span-6 bg-[#12141A] border border-[#242834] rounded-2xl p-6 space-y-4">
            <h2 className="text-base font-semibold text-[#F4F3EE]">Production Preview &amp; Storyboard</h2>
            {videoUrl ? (
              <video controls src={videoUrl} className="w-full rounded-xl border border-[#242834]" />
            ) : (
              <div className="aspect-video rounded-xl bg-[#0A0B0E] border border-[#242834] flex items-center justify-center p-6 text-center text-sm text-[#9CA3AF]">
                Generated 720p MP4 scenes appear here ready for audio sync, colour grading, and reel export.
              </div>
            )}

            <div className="space-y-2.5 pt-2">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-semibold text-[#F2B705]">Active Storyboard Sheet</h3>
                <button
                  type="button"
                  onClick={() =>
                    setStoryboardScenes((prev) => [
                      ...prev,
                      {
                        shot: `Scene 0${prev.length + 1} · Cutaway`,
                        angle: '50mm Close-Up',
                        lighting: 'Natural window key',
                        notes: 'Hands playing MIDI pads and lyric sheet.',
                      },
                    ])
                  }
                  className="text-xs text-[#D1D5DB] hover:text-[#F2B705] cursor-pointer"
                >
                  + Add Shot
                </button>
              </div>
              {storyboardScenes.map((sc, i) => (
                <div key={i} className="p-3 rounded-lg bg-[#0A0B0E] border border-[#242834] text-xs space-y-1">
                  <p className="font-semibold text-[#F4F3EE]">
                    {sc.shot} <span aria-hidden="true">·</span> {sc.angle} <span aria-hidden="true">·</span> {sc.lighting}
                  </p>
                  <p className="text-[#9CA3AF]">{sc.notes}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (mode === 'graphics-studio') {
    return (
      <div className="space-y-8">
        <div className="border-b border-[#1E222D] pb-6 space-y-1.5">
          <p className="text-xs font-medium text-[#F2B705]">
            Cover Art <span aria-hidden="true">·</span> Event Posters <span aria-hidden="true">·</span> Character Continuity
          </p>
          <h1 className="font-display text-3xl font-bold text-[#F4F3EE]">
            Graphics, Character &amp; Visual Design Studio
          </h1>
          <p className="text-sm text-[#9CA3AF] max-w-2xl">
            Design album covers, Kasi festival flyers, merchandise mockups, and consistent
            cinematic character profiles using reference-image locks.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-6 bg-[#12141A] border border-[#242834] rounded-2xl p-6 space-y-4">
            <h2 className="text-base font-semibold text-[#F4F3EE] flex items-center gap-2">
              <ImageIcon className="w-4 h-4 text-[#F2B705]" />
              Visual Asset Generator
            </h2>
            {gfxError && (
              <div role="alert" className="p-3 rounded-lg bg-[#E11D48]/15 border border-[#E11D48]/40 text-xs text-[#FDA4AF]">
                {gfxError}
              </div>
            )}

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="gfx-cat" className="block text-xs text-[#9CA3AF] mb-1">
                  Department Deliverable
                </label>
                <select
                  id="gfx-cat"
                  value={gfxCategory}
                  onChange={(e) => setGfxCategory(e.target.value)}
                  className="w-full px-3 py-2 bg-[#0A0B0E] border border-[#242834] rounded-lg text-xs text-[#F4F3EE]"
                >
                  <option>Album Cover</option>
                  <option>Event Poster &amp; Flyer</option>
                  <option>Artist Branding &amp; Logo</option>
                  <option>Consistent Character Concept</option>
                  <option>Merchandise Design</option>
                </select>
              </div>
              <div>
                <label htmlFor="gfx-ratio" className="block text-xs text-[#9CA3AF] mb-1">
                  Aspect Ratio
                </label>
                <select
                  id="gfx-ratio"
                  value={gfxAspect}
                  onChange={(e) => setGfxAspect(e.target.value as '1:1' | '4:3' | '16:9' | '3:4')}
                  className="w-full px-3 py-2 bg-[#0A0B0E] border border-[#242834] rounded-lg text-xs text-[#F4F3EE]"
                >
                  <option value="1:1">1:1 Album / Avatar</option>
                  <option value="3:4">3:4 Poster / Flyer</option>
                  <option value="4:3">4:3 Editorial Card</option>
                  <option value="16:9">16:9 Video Thumbnail</option>
                </select>
              </div>
            </div>

            {gfxCategory === 'Consistent Character Concept' && (
              <div>
                <label htmlFor="gfx-char" className="block text-xs text-[#9CA3AF] mb-1 flex items-center gap-1.5">
                  <UserCheck className="w-3.5 h-3.5 text-[#F2B705]" />
                  Locked Character Appearance Profile
                </label>
                <input
                  id="gfx-char"
                  type="text"
                  value={characterProfile}
                  onChange={(e) => setCharacterProfile(e.target.value)}
                  className="w-full px-3 py-2 bg-[#0A0B0E] border border-[#242834] rounded-lg text-xs text-[#F4F3EE]"
                />
              </div>
            )}

            <div>
              <label htmlFor="gfx-prompt" className="block text-xs text-[#9CA3AF] mb-1">
                Art Direction Prompt
              </label>
              <textarea
                id="gfx-prompt"
                rows={3}
                value={gfxPrompt}
                onChange={(e) => setGfxPrompt(e.target.value)}
                className="w-full px-3 py-2 bg-[#0A0B0E] border border-[#242834] rounded-lg text-sm text-[#F4F3EE]"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <label className="px-3 py-2 text-xs font-medium bg-[#1B1F29] border border-[#2C3242] text-[#D1D5DB] rounded-lg cursor-pointer flex items-center gap-2">
                <Upload className="w-3.5 h-3.5 text-[#F2B705]" />
                {gfxRefBase64 ? 'Reference Image Locked' : 'Attach Character Reference'}
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => handleImageAttach(e, 'gfx')}
                  className="sr-only"
                />
              </label>

              <button
                type="button"
                onClick={() => void handleGenerateGraphic()}
                disabled={gfxLoading}
                className="px-5 py-2.5 text-xs font-semibold bg-[#F2B705] text-[#0A0B0E] rounded-lg hover:bg-[#e5ad04] disabled:opacity-60 cursor-pointer"
              >
                {gfxLoading ? 'Designing Artwork...' : 'Generate Visual Asset'}
              </button>
            </div>
          </div>

          <div className="lg:col-span-6 bg-[#12141A] border border-[#242834] rounded-2xl p-6 flex flex-col justify-between gap-4">
            <h2 className="text-base font-semibold text-[#F4F3EE]">Generated Deliverable</h2>
            {gfxResultUrl ? (
              <div className="space-y-3">
                <img
                  src={gfxResultUrl}
                  alt="Generated visual design"
                  referrerPolicy="no-referrer"
                  className="w-full max-h-[420px] object-contain rounded-xl border border-[#242834] bg-[#0A0B0E]"
                />
                <a
                  href={gfxResultUrl}
                  download="powerdev-artwork.png"
                  className="inline-block text-xs font-semibold text-[#F2B705] hover:underline"
                >
                  Download High-Res Artwork
                </a>
              </div>
            ) : (
              <div className="flex-1 min-h-[260px] rounded-xl bg-[#0A0B0E] border border-[#242834] flex items-center justify-center p-6 text-center text-sm text-[#9CA3AF]">
                Your album cover, character sheet, or event flyer renders here.
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <div className="border-b border-[#1E222D] pb-6 space-y-1.5">
        <p className="text-xs font-medium text-[#F2B705]">
          Songwriting <span aria-hidden="true">·</span> Screenplays <span aria-hidden="true">·</span> Press Releases
        </p>
        <h1 className="font-display text-3xl font-bold text-[#F4F3EE]">
          AI Writers’ Room &amp; Creative Development
        </h1>
        <p className="text-sm text-[#9CA3AF] max-w-2xl">
          Co-write multilingual lyrics, ghostwritten verses, music-video treatments, press kits,
          and documentary scripts with persistent revision snapshots.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 bg-[#12141A] border border-[#242834] rounded-2xl p-6 space-y-4">
          <h2 className="text-base font-semibold text-[#F4F3EE] flex items-center gap-2">
            <PenTool className="w-4 h-4 text-[#F2B705]" />
            Writing Brief
          </h2>
          {writerError && (
            <div role="alert" className="p-3 rounded-lg bg-[#E11D48]/15 border border-[#E11D48]/40 text-xs text-[#FDA4AF]">
              {writerError}
            </div>
          )}

          <div>
            <label htmlFor="wr-mode" className="block text-xs text-[#9CA3AF] mb-1">
              Format
            </label>
            <select
              id="wr-mode"
              value={writerMode}
              onChange={(e) => setWriterMode(e.target.value)}
              className="w-full px-3 py-2 bg-[#0A0B0E] border border-[#242834] rounded-lg text-xs text-[#F4F3EE]"
            >
              <option>Songwriting &amp; Hook</option>
              <option>Kasi Rap &amp; Poetry</option>
              <option>Music Video Script &amp; Shot Treatment</option>
              <option>Artist Bio &amp; Press Release</option>
              <option>Podcast / Documentary Script</option>
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="wr-genre" className="block text-xs text-[#9CA3AF] mb-1">
                Genre / Style
              </label>
              <input
                id="wr-genre"
                type="text"
                value={writerGenre}
                onChange={(e) => setWriterGenre(e.target.value)}
                className="w-full px-3 py-2 bg-[#0A0B0E] border border-[#242834] rounded-lg text-xs text-[#F4F3EE]"
              />
            </div>
            <div>
              <label htmlFor="wr-lang" className="block text-xs text-[#9CA3AF] mb-1">
                Language Blend
              </label>
              <input
                id="wr-lang"
                type="text"
                value={writerLang}
                onChange={(e) => setWriterLang(e.target.value)}
                className="w-full px-3 py-2 bg-[#0A0B0E] border border-[#242834] rounded-lg text-xs text-[#F4F3EE]"
              />
            </div>
          </div>

          <div>
            <label htmlFor="wr-brief" className="block text-xs text-[#9CA3AF] mb-1">
              Story, Theme &amp; Contributor Notes
            </label>
            <textarea
              id="wr-brief"
              rows={5}
              value={writerBrief}
              onChange={(e) => setWriterBrief(e.target.value)}
              className="w-full px-3 py-2 bg-[#0A0B0E] border border-[#242834] rounded-lg text-sm text-[#F4F3EE]"
            />
          </div>

          <button
            type="button"
            onClick={() => void handleGenerateWriting()}
            disabled={writerLoading}
            className="w-full py-2.5 text-xs font-semibold bg-[#F2B705] text-[#0A0B0E] rounded-lg hover:bg-[#e5ad04] disabled:opacity-60 cursor-pointer"
          >
            {writerLoading ? 'Drafting Manuscript...' : 'Draft in Writers’ Room'}
          </button>
        </div>

        <div className="lg:col-span-7 bg-[#12141A] border border-[#242834] rounded-2xl p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-[#F4F3EE]">Active Manuscript &amp; Revisions</h2>
            <span className="font-mono text-xs text-[#9CA3AF] tabular-nums">
              {writerHistory.length} saved drafts
            </span>
          </div>
          {writerOutput ? (
            <pre className="p-4 bg-[#0A0B0E] border border-[#242834] rounded-xl text-sm text-[#E5E7EB] whitespace-pre-wrap leading-relaxed max-h-[460px] overflow-y-auto font-sans">
              {writerOutput}
            </pre>
          ) : (
            <div className="min-h-[280px] rounded-xl bg-[#0A0B0E] border border-[#242834] flex items-center justify-center p-6 text-center text-sm text-[#9CA3AF]">
              Submit a songwriting, screenplay, or press kit brief to generate structured creative copy with contributor credit cues.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
