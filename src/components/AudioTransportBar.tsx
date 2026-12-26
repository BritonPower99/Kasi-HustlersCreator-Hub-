import { Pause, Play, Sliders, Square, Wrench } from 'lucide-react';
import type { CatalogTrack } from '../data/seedCatalog';
import { formatTimecode } from '../utils/studioLogic';

interface AudioTransportBarProps {
  currentTrack: CatalogTrack | null;
  isPlaying: boolean;
  elapsedSec: number;
  onTogglePlay: () => void;
  onStop: () => void;
  onOpenGearStack: (trackTitle: string) => void;
  onOpenStudio: () => void;
}

export function AudioTransportBar({
  currentTrack,
  isPlaying,
  elapsedSec,
  onTogglePlay,
  onStop,
  onOpenGearStack,
  onOpenStudio,
}: AudioTransportBarProps) {
  if (!currentTrack) return null;

  const progressPct = Math.min(
    100,
    currentTrack.durationSec > 0 ? (elapsedSec / currentTrack.durationSec) * 100 : 0,
  );

  return (
    <aside
      aria-label="Audio transport player"
      className="fixed bottom-0 inset-x-0 z-30 bg-[#0D0F14]/95 backdrop-blur-md border-t border-[#242834] px-4 py-2"
    >
      <div className="max-w-[1400px] mx-auto flex items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onTogglePlay}
            aria-label={isPlaying ? `Pause ${currentTrack.title}` : `Play ${currentTrack.title}`}
            className="w-9 h-9 rounded-lg bg-[#F2B705] text-[#0A0B0E] flex items-center justify-center shrink-0 hover:bg-[#e5ad04] transition-colors cursor-pointer"
          >
            {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 ml-0.5" />}
          </button>

          <button
            type="button"
            onClick={onStop}
            aria-label="Stop playback"
            className="w-9 h-9 rounded-lg bg-[#161922] border border-[#242834] text-[#A5A9B6] hover:text-[#F4F3EE] flex items-center justify-center shrink-0 transition-colors cursor-pointer"
          >
            <Square className="w-3.5 h-3.5" />
          </button>

          <div className="min-w-0">
            <p className="text-sm font-semibold text-[#F4F3EE] truncate">
              {currentTrack.title}
            </p>
            <p className="text-xs text-[#9CA3AF] truncate">
              {currentTrack.artistName} <span aria-hidden="true">·</span> {currentTrack.city}{' '}
              <span aria-hidden="true">·</span> {currentTrack.genre}
            </p>
          </div>
        </div>

        <div className="hidden md:flex flex-1 max-w-md items-center gap-3">
          <span className="font-mono text-xs text-[#9CA3AF] tabular-nums w-11 text-right">
            {formatTimecode(elapsedSec)}
          </span>
          <div className="flex-1 h-1.5 bg-[#1C2029] rounded-full overflow-hidden">
            <div
              className="h-full bg-[#F2B705] transition-all duration-150"
              style={{ width: `${progressPct}%` }}
            />
          </div>
          <span className="font-mono text-xs text-[#9CA3AF] tabular-nums w-11">
            {formatTimecode(currentTrack.durationSec)}
          </span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <span className="hidden sm:inline font-mono text-xs text-[#9CA3AF] tabular-nums mr-1">
            {currentTrack.bpm} BPM
          </span>
          <button
            type="button"
            onClick={() => onOpenGearStack(currentTrack.title)}
            className="px-3 py-2 text-xs font-medium bg-[#161922] border border-[#242834] text-[#F4F3EE] hover:border-[#F2B705]/60 rounded-lg transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Wrench className="w-3.5 h-3.5 text-[#F2B705]" />
            Gear Stack
          </button>
          <button
            type="button"
            onClick={onOpenStudio}
            className="hidden sm:flex px-3 py-2 text-xs font-medium bg-[#161922] border border-[#242834] text-[#F4F3EE] hover:border-[#3B82F6]/60 rounded-lg transition-colors items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Sliders className="w-3.5 h-3.5 text-[#3B82F6]" />
            Open Mixer
          </button>
        </div>
      </div>
    </aside>
  );
}
