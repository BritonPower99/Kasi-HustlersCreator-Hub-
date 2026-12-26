import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  Brain,
  Compass,
  Disc3,
  MessageSquare,
  RotateCcw,
  Send,
  User as UserIcon,
  Volume2,
  VolumeX,
  Wrench,
  X,
} from 'lucide-react';
import { MAIN_AI_AVATAR_IMAGE } from '../data/seedCatalog';
import {
  buildAdaptiveAgentContext,
  buildMainCopilotFallbackReply,
  getContextualQuickPrompts,
  getDepartmentDisplayName,
  type AdaptiveSuggestion,
  type InterestProfile,
  type RankedInterest,
} from '../utils/adaptiveEngine';

interface AssistantMessage {
  id: string;
  role: 'assistant' | 'user';
  text: string;
}

type AssistantTab = 'chat' | 'suggestions' | 'profile';

interface GlobalAiAssistantProps {
  isOpen: boolean;
  onToggleOpen: (next: boolean) => void;
  activeDept: string;
  currentTrackTitle: string | null;
  profile: InterestProfile;
  topInterests: RankedInterest[];
  suggestions: AdaptiveSuggestion[];
  adaptiveEnabled: boolean;
  onToggleAdaptive: () => void;
  onResetProfile: () => void;
  onApplySuggestion: (suggestion: AdaptiveSuggestion) => void;
  onLogPrompt: (promptText: string) => void;
  seedPrompt?: string;
  onClearSeedPrompt?: () => void;
}

function SuggestionIcon({ kind }: { kind: AdaptiveSuggestion['kind'] }) {
  switch (kind) {
    case 'track':
      return <Disc3 className="w-4 h-4 text-[#10B981] shrink-0" />;
    case 'tool':
      return <Wrench className="w-4 h-4 text-[#06B6D4] shrink-0" />;
    case 'artist':
      return <UserIcon className="w-4 h-4 text-[#D946EF] shrink-0" />;
    case 'workflow':
      return <Compass className="w-4 h-4 text-[#F2B705] shrink-0" />;
  }
}

function renderSafeMessageText(text: string): React.ReactNode {
  const lines = text.split('\n');
  return lines.map((line, lineIdx) => {
    const cleaned = line.replace(/^#{1,4}\s+/, '').replace(/^\*\s+/, '• ');
    const parts = cleaned.split(/(\*\*[^*]+\*\*)/g);
    return (
      <span key={lineIdx} className={lineIdx > 0 ? 'block mt-1' : 'block'}>
        {parts.map((part, pIdx) => {
          if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
            return (
              <strong key={pIdx} className="font-semibold text-[#F4F3EE]">
                {part.slice(2, -2)}
              </strong>
            );
          }
          return <React.Fragment key={pIdx}>{part}</React.Fragment>;
        })}
      </span>
    );
  });
}

export function GlobalAiAssistant({
  isOpen,
  onToggleOpen,
  activeDept,
  currentTrackTitle,
  profile,
  topInterests,
  suggestions,
  adaptiveEnabled,
  onToggleAdaptive,
  onResetProfile,
  onApplySuggestion,
  onLogPrompt,
  seedPrompt,
  onClearSeedPrompt,
}: GlobalAiAssistantProps) {
  const [activeTab, setActiveTab] = useState<AssistantTab>('chat');
  const [voiceEnabled, setVoiceEnabled] = useState(false);
  const [input, setInput] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [modeNote, setModeNote] = useState('');
  const [messages, setMessages] = useState<AssistantMessage[]>([
    {
      id: 'powerai-welcome',
      role: 'assistant',
      text: "I'm PowerAI, your main in-app studio assistant. I watch what you explore so every workflow hint, track pick, and Creator Toolkit recommendation adapts to your sound in real time.",
    },
  ]);

  const scrollEndRef = useRef<HTMLDivElement | null>(null);
  const deptLabel = getDepartmentDisplayName(activeDept);
  const quickPrompts = getContextualQuickPrompts(activeDept, topInterests);

  useEffect(() => {
    scrollEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages, isSending, activeTab]);

  const speakIfEnabled = (text: string) => {
    if (!voiceEnabled || typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    try {
      window.speechSynthesis.cancel();
      const plain = text.replace(/\*\*/g, '').replace(/[#_`]/g, '');
      const utterance = new SpeechSynthesisUtterance(plain.slice(0, 420));
      utterance.rate = 1.02;
      window.speechSynthesis.speak(utterance);
    } catch {
      // Ignore restricted speech synthesis environments
    }
  };

  const sendMessage = async (rawText: string) => {
    const trimmed = rawText.trim();
    if (!trimmed || isSending) return;

    setActiveTab('chat');
    setInput('');
    setModeNote('');
    onLogPrompt(trimmed);

    const userMsg: AssistantMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      text: trimmed,
    };
    setMessages((prev) => [...prev, userMsg]);
    setIsSending(true);

    const adaptiveContext = buildAdaptiveAgentContext({
      profile,
      activeDept,
      currentTrackTitle,
      suggestions,
    });

    try {
      const res = await fetch('/api/agent/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: trimmed,
          agentName: 'PowerAI',
          systemInstruction:
            "You are PowerAI, the primary in-app AI copilot for South Africa's PowerDev Music & Entertainment Hub. Assist creators and fans with their exact workflow right now, answer concisely in plain language, and proactively point out relevant next steps (tracks, Creator Toolkit resources, rights/splits, or studio tools).",
          adaptiveContext,
        }),
      });
      const data = (await res.json()) as {
        reply?: string;
        error?: string;
        offlineFallback?: boolean;
      };

      if (res.ok && data.reply) {
        setMessages((prev) => [
          ...prev,
          { id: `a-${Date.now()}`, role: 'assistant', text: data.reply! },
        ]);
        speakIfEnabled(data.reply);
      } else {
        const fallback = buildMainCopilotFallbackReply({
          message: trimmed,
          activeDept,
          profile,
          suggestions,
        });
        setMessages((prev) => [
          ...prev,
          { id: `a-${Date.now()}`, role: 'assistant', text: fallback },
        ]);
        setModeNote(
          data.offlineFallback
            ? 'Showing adaptive preview reply — configure GEMINI_API_KEY in Secrets for live Gemini responses.'
            : data.error || 'Showing adaptive local reply.',
        );
        speakIfEnabled(fallback);
      }
    } catch {
      const fallback = buildMainCopilotFallbackReply({
        message: trimmed,
        activeDept,
        profile,
        suggestions,
      });
      setMessages((prev) => [
        ...prev,
        { id: `a-${Date.now()}`, role: 'assistant', text: fallback },
      ]);
      setModeNote('Showing adaptive local reply.');
    } finally {
      setIsSending(false);
    }
  };

  useEffect(() => {
    if (isOpen && seedPrompt && seedPrompt.trim().length > 1) {
      const prompt = seedPrompt;
      onClearSeedPrompt?.();
      void sendMessage(prompt);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, seedPrompt]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void sendMessage(input);
  };

  const formatTimeAgo = (ts: number) => {
    const sec = Math.max(1, Math.round((Date.now() - ts) / 1000));
    if (sec < 60) return `${sec}s ago`;
    const min = Math.round(sec / 60);
    if (min < 60) return `${min}m ago`;
    return `${Math.round(min / 60)}h ago`;
  };

  return (
    <>
      {/* Docked Global Assistant Drawer */}
      {isOpen && (
        <section
          role="dialog"
          aria-label="PowerAI main in-app assistant"
          className="fixed bottom-[7.75rem] right-3 sm:right-6 z-50 w-[calc(100vw-1.5rem)] sm:w-[410px] h-[min(640px,calc(100dvh-9.5rem))] bg-[#0F1117] border border-[#2A3040] rounded-2xl shadow-2xl flex flex-col overflow-hidden"
        >
          {/* Cyber-matrix to cyan/magenta signature accent line */}
          <div
            className="h-1 w-full shrink-0"
            style={{
              background: 'linear-gradient(90deg, #10B981 0%, #06B6D4 50%, #D946EF 100%)',
            }}
          />

          {/* Drawer Header */}
          <div className="px-4 py-3 bg-[#12151E] border-b border-[#1E222D] flex items-center justify-between gap-3 shrink-0">
            <div className="flex items-center gap-3 min-w-0">
              <div
                className="w-10 h-10 rounded-full p-[2px] shrink-0"
                style={{
                  background: 'linear-gradient(135deg, #10B981 0%, #06B6D4 55%, #D946EF 100%)',
                }}
              >
                <img
                  src={MAIN_AI_AVATAR_IMAGE}
                  alt="PowerAI assistant portrait"
                  referrerPolicy="no-referrer"
                  className="w-full h-full rounded-full object-cover bg-[#0A0B0E]"
                />
              </div>
              <div className="min-w-0">
                <h2 className="font-display text-sm font-bold text-[#F4F3EE] truncate">
                  PowerAI Assistant
                </h2>
                <p className="text-[11px] text-[#9CA3AF] truncate">
                  In {deptLabel} <span aria-hidden="true">·</span>{' '}
                  <span className="font-mono tabular-nums text-[#10B981]">
                    {profile.totalInteractions} signals
                  </span>
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                aria-label={voiceEnabled ? 'Mute voice replies' : 'Enable voice replies'}
                aria-pressed={voiceEnabled}
                onClick={() => setVoiceEnabled((v) => !v)}
                className={`p-2 rounded-lg border transition-colors cursor-pointer ${
                  voiceEnabled
                    ? 'bg-[#10B981]/15 border-[#10B981]/60 text-[#10B981]'
                    : 'bg-[#0A0B0E] border-[#242834] text-[#9CA3AF] hover:text-[#F4F3EE]'
                }`}
              >
                {voiceEnabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
              </button>
              <button
                type="button"
                aria-label="Close PowerAI Assistant"
                onClick={() => onToggleOpen(false)}
                className="p-2 rounded-lg bg-[#0A0B0E] border border-[#242834] text-[#9CA3AF] hover:text-[#F4F3EE] transition-colors cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Drawer Tabs */}
          <div className="px-3 py-2 bg-[#0C0E13] border-b border-[#1E222D] grid grid-cols-3 gap-1.5 shrink-0">
            {[
              { id: 'chat' as const, label: 'Ask', icon: MessageSquare },
              { id: 'suggestions' as const, label: `For You (${suggestions.length})`, icon: Compass },
              { id: 'profile' as const, label: 'Adaptive', icon: Brain },
            ].map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`py-1.5 px-2 rounded-lg text-[11px] font-medium flex items-center justify-center gap-1.5 whitespace-nowrap transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#1A1F2B] text-[#F4F3EE] border border-[#2E3648]'
                      : 'text-[#9CA3AF] hover:text-[#F4F3EE]'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>

          {/* Tab Body */}
          {activeTab === 'chat' && (
            <div className="flex-1 flex flex-col min-h-0">
              <div className="flex-1 overflow-y-auto px-4 py-3 space-y-3">
                {messages.map((msg) => (
                  <div
                    key={msg.id}
                    className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
                  >
                    <div
                      className={`max-w-[88%] rounded-xl px-3.5 py-2.5 text-xs leading-relaxed ${
                        msg.role === 'user'
                          ? 'bg-[#F2B705] text-[#0A0B0E] font-medium whitespace-pre-wrap'
                          : 'bg-[#141822] border border-[#242B3A] text-[#E5E7EB]'
                      }`}
                    >
                      {msg.role === 'assistant' ? renderSafeMessageText(msg.text) : msg.text}
                    </div>
                  </div>
                ))}

                {isSending && (
                  <p className="text-[11px] font-mono text-[#06B6D4]">
                    Analyzing workflow &amp; drafting reply...
                  </p>
                )}

                {suggestions.length > 0 && messages.length <= 2 && !isSending && (
                  <div className="pt-2 space-y-2">
                    <p className="text-[11px] font-medium text-[#9CA3AF]">
                      Top adaptive picks for {deptLabel}
                    </p>
                    {suggestions.slice(0, 2).map((sug) => (
                      <div
                        key={sug.id}
                        className="bg-[#12151E] border border-[#242834] rounded-xl p-2.5 flex items-center justify-between gap-2.5"
                      >
                        <div className="flex items-start gap-2 min-w-0">
                          <SuggestionIcon kind={sug.kind} />
                          <div className="min-w-0">
                            <p className="text-xs font-medium text-[#F4F3EE] truncate">
                              {sug.title}
                            </p>
                            <p className="text-[11px] text-[#9CA3AF] truncate">{sug.reason}</p>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => onApplySuggestion(sug)}
                          className="px-2.5 py-1 text-[11px] font-semibold bg-[#1B202C] border border-[#2F374A] text-[#F2B705] rounded-md whitespace-nowrap shrink-0 hover:border-[#F2B705]/60 cursor-pointer"
                        >
                          {sug.actionLabel}
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                <div ref={scrollEndRef} />
              </div>

              <div className="px-3 py-3 bg-[#0C0E13] border-t border-[#1E222D] space-y-2.5 shrink-0">
                {modeNote && <p className="text-[11px] text-[#F2B705]">{modeNote}</p>}

                <div className="flex flex-wrap gap-1.5">
                  {quickPrompts.map((p) => (
                    <button
                      key={p}
                      type="button"
                      onClick={() => void sendMessage(p)}
                      className="px-2.5 py-1 text-[11px] bg-[#141822] border border-[#242B3A] text-[#D1D5DB] hover:text-[#10B981] hover:border-[#10B981]/50 rounded-md transition-colors cursor-pointer"
                    >
                      {p}
                    </button>
                  ))}
                </div>

                <form onSubmit={handleSubmit} className="flex items-center gap-2">
                  <input
                    type="text"
                    aria-label="Ask PowerAI anything about your workflow"
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                    placeholder={`Ask about ${deptLabel}...`}
                    className="flex-1 min-w-0 px-3 py-2 bg-[#12151E] border border-[#262D3D] rounded-lg text-xs text-[#F4F3EE] focus:border-[#06B6D4] outline-none"
                  />
                  <button
                    type="submit"
                    disabled={isSending}
                    aria-label="Send message to PowerAI"
                    className="px-3 py-2 rounded-lg text-xs font-semibold text-[#0A0B0E] flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
                    style={{
                      background: 'linear-gradient(90deg, #10B981 0%, #06B6D4 100%)',
                    }}
                  >
                    <Send className="w-3.5 h-3.5" />
                    Send
                  </button>
                </form>
              </div>
            </div>
          )}

          {activeTab === 'suggestions' && (
            <div className="flex-1 overflow-y-auto px-4 py-3 space-y-3">
              <div className="space-y-0.5">
                <p className="text-xs font-semibold text-[#F4F3EE]">
                  Auto-Suggestions for {deptLabel}
                </p>
                <p className="text-[11px] text-[#9CA3AF]">
                  Ranked live from your workflow, played tracks, saved toolkit resources, and searches.
                </p>
              </div>

              <div className="space-y-2.5">
                {suggestions.map((sug) => (
                  <article
                    key={sug.id}
                    className="bg-[#12151E] border border-[#242834] rounded-xl p-3 space-y-2.5"
                  >
                    <div className="flex items-start gap-2.5">
                      <div className="w-8 h-8 rounded-lg bg-[#0A0B0E] border border-[#1E222D] flex items-center justify-center shrink-0">
                        <SuggestionIcon kind={sug.kind} />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-semibold text-[#F4F3EE] truncate">
                          {sug.title}
                        </p>
                        <p className="text-[11px] text-[#9CA3AF] truncate">{sug.subtitle}</p>
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#1E222D]">
                      <p className="text-[11px] text-[#10B981] truncate">{sug.reason}</p>
                      <button
                        type="button"
                        onClick={() => onApplySuggestion(sug)}
                        className="px-2.5 py-1 text-[11px] font-semibold bg-[#1B202C] border border-[#2E3648] text-[#F4F3EE] hover:border-[#F2B705]/60 hover:text-[#F2B705] rounded-md flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        {sug.actionLabel}
                        <ArrowRight className="w-3 h-3" />
                      </button>
                    </div>
                  </article>
                ))}
              </div>
            </div>
          )}

          {activeTab === 'profile' && (
            <div className="flex-1 overflow-y-auto px-4 py-3 space-y-3.5">
              <div className="flex items-center justify-between gap-3 pb-2.5 border-b border-[#1E222D]">
                <div>
                  <p className="text-xs font-semibold text-[#F4F3EE]">Adaptive Interest Engine</p>
                  <p className="text-[11px] text-[#9CA3AF]">
                    Stored locally on your device with recency decay.
                  </p>
                </div>
                <button
                  type="button"
                  aria-pressed={adaptiveEnabled}
                  onClick={onToggleAdaptive}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-semibold border whitespace-nowrap shrink-0 cursor-pointer ${
                    adaptiveEnabled
                      ? 'bg-[#10B981]/15 border-[#10B981]/60 text-[#10B981]'
                      : 'bg-[#141822] border-[#2C3242] text-[#9CA3AF]'
                  }`}
                >
                  {adaptiveEnabled ? 'Learning On' : 'Paused'}
                </button>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <p className="font-medium text-[#D1D5DB]">Learned Interests</p>
                  <span className="font-mono text-[11px] text-[#9CA3AF] tabular-nums">
                    {profile.totalInteractions} total actions
                  </span>
                </div>

                {topInterests.length === 0 ? (
                  <p className="text-xs text-[#9CA3AF] bg-[#12151E] border border-[#242834] rounded-xl p-3">
                    Stream a track, save a Creator Toolkit resource, like a BTS post, or ask PowerAI a question to train your adaptive profile.
                  </p>
                ) : (
                  <ul className="space-y-2">
                    {topInterests.map((item) => (
                      <li key={item.key} className="space-y-1">
                        <div className="flex items-center justify-between text-xs">
                          <span className="text-[#F4F3EE] font-medium truncate">
                            {item.label}{' '}
                            <span className="text-[#6B7280] font-normal">
                              · {item.dimensionLabel}
                            </span>
                          </span>
                          <span className="font-mono text-[11px] text-[#06B6D4] tabular-nums shrink-0">
                            {item.percentage}%
                          </span>
                        </div>
                        <div className="h-1.5 w-full bg-[#191D28] rounded-full overflow-hidden">
                          <div
                            className="h-full rounded-full transition-all duration-300"
                            style={{
                              width: `${item.percentage}%`,
                              background:
                                item.dimension === 'genre'
                                  ? 'linear-gradient(90deg, #10B981, #06B6D4)'
                                  : item.dimension === 'tool_category'
                                    ? 'linear-gradient(90deg, #06B6D4, #8B5CF6)'
                                    : item.dimension === 'city'
                                      ? 'linear-gradient(90deg, #D946EF, #EC4899)'
                                      : 'linear-gradient(90deg, #F2B705, #D97706)',
                            }}
                          />
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              {profile.recentSignals.length > 0 && (
                <div className="space-y-2 pt-2 border-t border-[#1E222D]">
                  <p className="text-xs font-medium text-[#D1D5DB]">Recent Activity Signals</p>
                  <ul className="space-y-1.5">
                    {profile.recentSignals.slice(0, 5).map((sig, idx) => (
                      <li
                        key={`${sig.timestampMs}-${idx}`}
                        className="flex items-center justify-between gap-2 text-[11px] text-[#9CA3AF]"
                      >
                        <span className="truncate text-[#D1D5DB]">{sig.label}</span>
                        <span className="font-mono shrink-0 tabular-nums">
                          {formatTimeAgo(sig.timestampMs)}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              <button
                type="button"
                onClick={onResetProfile}
                className="w-full py-2 text-xs font-medium text-[#D1D5DB] hover:text-[#FDA4AF] bg-[#141822] border border-[#242834] hover:border-[#E11D48]/50 rounded-lg flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Reset Adaptive Interests
              </button>
            </div>
          )}
        </section>
      )}

      {/* Floating Main AI Launcher (clears AudioTransportBar cleanly on mobile & desktop) */}
      <button
        type="button"
        onClick={() => onToggleOpen(!isOpen)}
        aria-label={isOpen ? 'Close PowerAI Assistant' : 'Open PowerAI Assistant'}
        aria-expanded={isOpen}
        className="fixed bottom-[4.25rem] right-3 sm:right-6 z-40 group flex items-center gap-2.5 pl-1.5 pr-3.5 py-1.5 rounded-full bg-[#0F1117]/95 backdrop-blur-md border border-[#2B3345] hover:border-[#10B981]/70 shadow-xl transition-all cursor-pointer"
      >
        <div
          className="w-9 h-9 rounded-full p-[2px] shrink-0"
          style={{
            background: 'linear-gradient(135deg, #10B981 0%, #06B6D4 55%, #D946EF 100%)',
          }}
        >
          <img
            src={MAIN_AI_AVATAR_IMAGE}
            alt="PowerAI"
            referrerPolicy="no-referrer"
            className="w-full h-full rounded-full object-cover bg-[#0A0B0E]"
          />
        </div>
        <div className="text-left hidden sm:block">
          <p className="text-xs font-semibold text-[#F4F3EE] leading-tight">PowerAI</p>
          <p className="text-[10px] text-[#10B981] leading-tight font-mono tabular-nums">
            {isOpen ? 'Hide assistant' : `${suggestions.length} smart picks`}
          </p>
        </div>
        <span className="sm:hidden text-xs font-semibold text-[#F4F3EE]">PowerAI</span>
      </button>
    </>
  );
}
