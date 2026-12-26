import React, { useRef, useState } from 'react';
import { Bot, Send, Sparkles, Star, Volume2, VolumeX } from 'lucide-react';
import {
  AGENT_TONE_OPTIONS,
  AGENT_TOOL_OPTIONS,
  MAIN_AI_AVATAR_IMAGE,
  SEED_AGENT_TEMPLATES,
  type AgentTemplateCard,
} from '../data/seedCatalog';
import type { RankedInterest } from '../utils/adaptiveEngine';
import {
  buildAgentSystemInstruction,
  buildOfflineAgentReply,
  getPersonalityLabel,
  type AgentCategory,
  type AgentTone,
  type StudioAgentConfig,
} from '../utils/studioLogic';

interface ChatMessage {
  id: string;
  role: 'agent' | 'user';
  text: string;
  previewMode?: boolean;
}

interface StudioAgentsSectionProps {
  onNavigateToolkit: () => void;
  onOpenMainAssistant: (seedPrompt?: string) => void;
  topInterests: RankedInterest[];
  totalSignals: number;
}

export function StudioAgentsSection({
  onNavigateToolkit,
  onOpenMainAssistant,
  topInterests,
  totalSignals,
}: StudioAgentsSectionProps) {
  const [galleryFilter, setGalleryFilter] = useState<AgentCategory | 'all'>('all');
  const [activeTemplateId, setActiveTemplateId] = useState<string>(SEED_AGENT_TEMPLATES[0].id);

  const initialTemplate = SEED_AGENT_TEMPLATES[0];
  const [agentConfig, setAgentConfig] = useState<StudioAgentConfig>({
    id: initialTemplate.id,
    name: initialTemplate.name,
    roleTitle: initialTemplate.roleTitle,
    category: initialTemplate.category,
    personality: initialTemplate.personality,
    tone: initialTemplate.tone,
    voiceReplies: initialTemplate.voiceReplies,
    enabledTools: [...initialTemplate.enabledTools],
    systemSummary: initialTemplate.systemSummary,
  });

  const [messages, setMessages] = useState<ChatMessage[]>([
    { id: 'init-1', role: 'agent', text: initialTemplate.greeting },
  ]);
  const [chatInput, setChatInput] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [modeNote, setModeNote] = useState<string>('');
  const playgroundRef = useRef<HTMLElement | null>(null);

  const activeTemplate: AgentTemplateCard =
    SEED_AGENT_TEMPLATES.find((t) => t.id === activeTemplateId) || SEED_AGENT_TEMPLATES[0];

  const visibleTemplates =
    galleryFilter === 'all'
      ? SEED_AGENT_TEMPLATES
      : SEED_AGENT_TEMPLATES.filter((t) => t.category === galleryFilter);

  const applyTemplate = (tpl: AgentTemplateCard, scrollToPlayground = false) => {
    setActiveTemplateId(tpl.id);
    setAgentConfig({
      id: tpl.id,
      name: tpl.name,
      roleTitle: tpl.roleTitle,
      category: tpl.category,
      personality: tpl.personality,
      tone: tpl.tone,
      voiceReplies: tpl.voiceReplies,
      enabledTools: [...tpl.enabledTools],
      systemSummary: tpl.systemSummary,
    });
    setMessages([{ id: `greet-${tpl.id}-${Date.now()}`, role: 'agent', text: tpl.greeting }]);
    setModeNote('');
    if (scrollToPlayground) {
      playgroundRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const toggleTool = (toolName: string) => {
    setAgentConfig((prev) => {
      const exists = prev.enabledTools.includes(toolName);
      return {
        ...prev,
        enabledTools: exists
          ? prev.enabledTools.filter((t) => t !== toolName)
          : [...prev.enabledTools, toolName],
      };
    });
  };

  const speakIfEnabled = (text: string) => {
    if (!agentConfig.voiceReplies) return;
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    try {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.rate = agentConfig.tone === 'bold' ? 1.05 : agentConfig.tone === 'playful' ? 1.12 : 0.98;
      window.speechSynthesis.speak(utterance);
    } catch {
      // Ignore speech synthesis errors on restricted browsers
    }
  };

  const sendMessage = async (textToSend: string) => {
    const trimmed = textToSend.trim();
    if (!trimmed || isSending) return;

    const userMsg: ChatMessage = { id: `u-${Date.now()}`, role: 'user', text: trimmed };
    setMessages((prev) => [...prev, userMsg]);
    setChatInput('');
    setIsSending(true);
    setModeNote('');

    try {
      const res = await fetch('/api/agent/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: trimmed,
          agentName: agentConfig.name,
          systemInstruction: buildAgentSystemInstruction(agentConfig),
        }),
      });
      const data = (await res.json()) as { reply?: string; error?: string; offlineFallback?: boolean };

      if (res.ok && data.reply) {
        setMessages((prev) => [...prev, { id: `a-${Date.now()}`, role: 'agent', text: data.reply! }]);
        speakIfEnabled(data.reply);
      } else {
        const fallback = buildOfflineAgentReply(agentConfig, trimmed);
        setMessages((prev) => [
          ...prev,
          { id: `a-${Date.now()}`, role: 'agent', text: fallback, previewMode: true },
        ]);
        setModeNote(data.offlineFallback ? 'Preview mode active — add GEMINI_API_KEY in Secrets for live Gemini replies.' : (data.error || 'Showing local studio preview reply.'));
        speakIfEnabled(fallback);
      }
    } catch {
      const fallback = buildOfflineAgentReply(agentConfig, trimmed);
      setMessages((prev) => [
        ...prev,
        { id: `a-${Date.now()}`, role: 'agent', text: fallback, previewMode: true },
      ]);
      setModeNote('Preview mode active — unable to reach /api/agent/chat.');
    } finally {
      setIsSending(false);
    }
  };

  const handleChatSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void sendMessage(chatInput);
  };

  const personalityLabel = getPersonalityLabel(agentConfig.personality);

  return (
    <div className="space-y-12">
      {/* Split Editorial Hero (Inspired by POWER • AI Agent Reference) */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
        <div className="lg:col-span-7 bg-[#12141A] border border-[#242834] rounded-2xl p-6 sm:p-10 flex flex-col justify-between gap-8">
          <div className="space-y-4">
            <p className="text-xs font-medium text-[#F2B705]">
              PowerDev AI Agents <span aria-hidden="true">·</span> Studio Workflow Partners
            </p>
            <h1 className="font-display text-3xl sm:text-5xl font-bold tracking-tight text-[#F4F3EE] leading-[1.08]">
              Design an AI Agent that feels alive.
            </h1>
            <p className="text-base text-[#B6BAC6] max-w-2xl leading-relaxed">
              Pick a specialized music, social, discovery, or studio assistant template, shape its
              voice and tone, plug in your creative tools, and test it live on your next release.
            </p>
          </div>

          <div className="space-y-6">
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() =>
                  playgroundRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
                }
                className="px-5 py-2.5 text-xs font-semibold bg-[#F2B705] text-[#0A0B0E] rounded-lg hover:bg-[#e5ad04] transition-colors cursor-pointer"
              >
                Start Building
              </button>
              <button
                type="button"
                onClick={onNavigateToolkit}
                className="px-4 py-2.5 text-xs font-semibold bg-[#1B1F29] border border-[#2C3242] text-[#F4F3EE] rounded-lg hover:border-[#F2B705]/60 transition-colors cursor-pointer"
              >
                Browse Creator Toolkit
              </button>
            </div>

            <div className="grid grid-cols-3 gap-4 border-t border-[#1E222D] pt-5">
              <div>
                <p className="font-mono text-2xl font-semibold text-[#F4F3EE] tabular-nums">
                  {SEED_AGENT_TEMPLATES.length}
                </p>
                <p className="text-xs text-[#9CA3AF]">Studio Templates</p>
              </div>
              <div>
                <p className="font-mono text-2xl font-semibold text-[#F2B705] tabular-nums">
                  4.9
                </p>
                <p className="text-xs text-[#9CA3AF]">Creator Rating</p>
              </div>
              <div>
                <p className="font-mono text-2xl font-semibold text-[#F4F3EE] tabular-nums">
                  {AGENT_TOOL_OPTIONS.length}
                </p>
                <p className="text-xs text-[#9CA3AF]">Connected Tools</p>
              </div>
            </div>
          </div>
        </div>

        {/* Main Hub Copilot Spotlight Card */}
        <div className="lg:col-span-5 bg-[#12141A] border border-[#242834] rounded-2xl overflow-hidden flex flex-col justify-between">
          <div
            className="h-1 w-full"
            style={{ background: 'linear-gradient(90deg, #10B981 0%, #06B6D4 50%, #D946EF 100%)' }}
          />
          <div className="p-6 flex-1 flex flex-col justify-between gap-5">
            <div className="space-y-4">
              <div className="flex items-center gap-4">
                <div
                  className="w-16 h-16 rounded-2xl p-[2px] shrink-0"
                  style={{
                    background: 'linear-gradient(135deg, #10B981 0%, #06B6D4 55%, #D946EF 100%)',
                  }}
                >
                  <img
                    src={MAIN_AI_AVATAR_IMAGE}
                    alt="PowerAI main assistant"
                    referrerPolicy="no-referrer"
                    className="w-full h-full rounded-[14px] object-cover bg-[#0A0B0E]"
                  />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-medium text-[#10B981]">Main Hub Copilot</p>
                  <h2 className="font-display text-xl font-bold text-[#F4F3EE] truncate">
                    PowerAI Assistant
                  </h2>
                  <p className="text-xs text-[#9CA3AF] truncate font-mono tabular-nums">
                    {totalSignals} adaptive signals learned
                  </p>
                </div>
              </div>

              <p className="text-sm text-[#D1D5DB] leading-relaxed bg-[#0A0B0E] border border-[#1E222D] rounded-xl p-4">
                Active in every studio department. Adapts suggestions automatically as you stream
                tracks, save plugins or instruments, like BTS updates, and build releases.
              </p>

              <div className="space-y-2.5 pt-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-[#D1D5DB]">Live Adaptive Focus</span>
                  <span className="font-mono text-[11px] text-[#06B6D4] tabular-nums">
                    {topInterests.length > 0 ? 'Personalized' : 'Cold-start discovery'}
                  </span>
                </div>
                {topInterests.length > 0 ? (
                  <ul className="space-y-2">
                    {topInterests.slice(0, 3).map((item) => (
                      <li key={item.key} className="space-y-1">
                        <div className="flex items-center justify-between text-xs">
                          <span className="text-[#F4F3EE] truncate">
                            {item.label}{' '}
                            <span className="text-[#6B7280]">· {item.dimensionLabel}</span>
                          </span>
                          <span className="font-mono text-[11px] text-[#10B981] tabular-nums">
                            {item.percentage}%
                          </span>
                        </div>
                        <div className="h-1.5 w-full bg-[#191D28] rounded-full overflow-hidden">
                          <div
                            className="h-full rounded-full"
                            style={{
                              width: `${item.percentage}%`,
                              background: 'linear-gradient(90deg, #10B981 0%, #06B6D4 100%)',
                            }}
                          />
                        </div>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-xs text-[#9CA3AF]">
                    Play tracks or save Creator Toolkit items to train live interest weights.
                  </p>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => onOpenMainAssistant()}
                className="flex-1 py-2.5 px-4 text-xs font-semibold text-[#0A0B0E] rounded-lg cursor-pointer whitespace-nowrap"
                style={{ background: 'linear-gradient(90deg, #10B981 0%, #06B6D4 100%)' }}
              >
                Open PowerAI Assistant
              </button>
              <button
                type="button"
                onClick={() => onOpenMainAssistant('Give me a tailored workflow plan based on my interests')}
                className="py-2.5 px-3.5 text-xs font-medium bg-[#1B1F29] border border-[#2C3242] text-[#F4F3EE] hover:border-[#F2B705]/60 rounded-lg cursor-pointer whitespace-nowrap"
              >
                Suggest My Plan
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Template Gallery */}
      <section className="space-y-6">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-[#1E222D] pb-5">
          <div className="space-y-1.5">
            <p className="text-xs font-medium text-[#F2B705]">Template Gallery</p>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#F4F3EE]">
              Start from a voice people remember.
            </h2>
            <p className="text-sm text-[#9CA3AF] max-w-xl">
              Choose a template to load it straight into the interactive builder below.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 bg-[#12141A] p-1 rounded-lg border border-[#242834] w-fit">
            {(
              [
                { id: 'all', label: 'All' },
                { id: 'assistant', label: 'Assistant' },
                { id: 'social', label: 'Social' },
                { id: 'community', label: 'Community' },
                { id: 'music', label: 'Music' },
              ] as Array<{ id: AgentCategory | 'all'; label: string }>
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setGalleryFilter(tab.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  galleryFilter === tab.id
                    ? 'bg-[#F2B705] text-[#0A0B0E] font-semibold'
                    : 'text-[#9CA3AF] hover:text-[#F4F3EE]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-5">
          {visibleTemplates.map((tpl) => {
            const isSelected = tpl.id === activeTemplateId;
            return (
              <article
                key={tpl.id}
                className={`bg-[#12141A] border rounded-2xl overflow-hidden flex flex-col justify-between transition-colors ${
                  isSelected ? 'border-[#F2B705]/70' : 'border-[#242834] hover:border-[#343A4B]'
                }`}
              >
                <div className="h-1.5 w-full" style={{ background: tpl.accentGradient }} />
                <div className="p-5 flex-1 flex flex-col justify-between gap-5">
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-mono text-[#F2B705] inline-flex items-center gap-1 tabular-nums">
                        <Star className="w-3.5 h-3.5 fill-[#F2B705]" />
                        {tpl.rating}
                      </span>
                      {tpl.previewBadge && (
                        <span className="font-mono text-[10px] text-[#9CA3AF] tracking-wider">
                          {tpl.previewBadge}
                        </span>
                      )}
                    </div>

                    <div>
                      <h3 className="text-lg font-semibold text-[#F4F3EE]">{tpl.name}</h3>
                      <p className="text-xs font-medium text-[#D1D5DB] mt-1 leading-snug">
                        {tpl.headline}
                      </p>
                    </div>

                    <p className="text-xs text-[#9CA3AF] leading-relaxed">{tpl.description}</p>

                    <p className="font-mono text-[11px] text-[#9CA3AF]">
                      {tpl.capabilities.join(' · ')}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => applyTemplate(tpl, true)}
                    className={`w-full py-2 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-[#F2B705] text-[#0A0B0E]'
                        : 'bg-[#1B1F29] border border-[#2C3242] text-[#F4F3EE] hover:border-[#F2B705]/60'
                    }`}
                  >
                    {isSelected ? 'Loaded in Builder' : 'Use Template'}
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {/* Interactive Playground / Agent Builder */}
      <section ref={playgroundRef} className="space-y-6 scroll-mt-20">
        <div className="space-y-1.5">
          <p className="text-xs font-medium text-[#F2B705]">Interactive Playground</p>
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#F4F3EE]">
            Shape the agent. Hear it change.
          </h2>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left Column: Builder Controls */}
          <div className="lg:col-span-5 bg-[#12141A] border border-[#242834] rounded-2xl p-6 space-y-6">
            <div className="flex items-center justify-between border-b border-[#1E222D] pb-4">
              <h3 className="text-base font-semibold text-[#F4F3EE]">Agent Builder</h3>
              <span className="text-xs text-[#F2B705] capitalize">
                {personalityLabel} <span aria-hidden="true">·</span> {agentConfig.tone}
              </span>
            </div>

            <div>
              <label htmlFor="agent-name-input" className="block text-xs font-medium text-[#D1D5DB] mb-1.5">
                Agent Name
              </label>
              <input
                id="agent-name-input"
                type="text"
                value={agentConfig.name}
                onChange={(e) => setAgentConfig((prev) => ({ ...prev, name: e.target.value }))}
                placeholder="e.g., Aura Agent"
                className="w-full px-3 py-2 bg-[#0A0B0E] border border-[#242834] rounded-lg text-sm text-[#F4F3EE] focus:border-[#F2B705] outline-none"
              />
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <label htmlFor="agent-personality-slider" className="font-medium text-[#D1D5DB]">
                  Personality
                </label>
                <span className="font-mono text-[#F2B705] tabular-nums">
                  {personalityLabel} · {agentConfig.personality}%
                </span>
              </div>
              <input
                id="agent-personality-slider"
                type="range"
                min={0}
                max={100}
                value={agentConfig.personality}
                onChange={(e) =>
                  setAgentConfig((prev) => ({ ...prev, personality: Number(e.target.value) }))
                }
                className="w-full accent-[#F2B705] cursor-pointer"
              />
              <div className="flex justify-between text-[11px] text-[#9CA3AF]">
                <span>Precise</span>
                <span>Creative</span>
              </div>
            </div>

            <div className="space-y-2">
              <span className="block text-xs font-medium text-[#D1D5DB]">Tone</span>
              <div className="grid grid-cols-3 gap-2">
                {AGENT_TONE_OPTIONS.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setAgentConfig((prev) => ({ ...prev, tone: t.id as AgentTone }))}
                    className={`py-2 text-xs font-medium rounded-lg border transition-colors cursor-pointer ${
                      agentConfig.tone === t.id
                        ? 'bg-[#F2B705] text-[#0A0B0E] border-[#F2B705] font-semibold'
                        : 'bg-[#0A0B0E] border-[#242834] text-[#9CA3AF] hover:text-[#F4F3EE]'
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center justify-between gap-4 border-y border-[#1E222D] py-4">
              <div>
                <p className="text-xs font-medium text-[#D1D5DB]">Voice replies</p>
                <p className="text-[11px] text-[#9CA3AF]">
                  Let the agent speak answers aloud using browser speech.
                </p>
              </div>
              <button
                type="button"
                aria-pressed={agentConfig.voiceReplies}
                onClick={() =>
                  setAgentConfig((prev) => ({ ...prev, voiceReplies: !prev.voiceReplies }))
                }
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 border transition-colors shrink-0 cursor-pointer ${
                  agentConfig.voiceReplies
                    ? 'bg-[#F2B705]/15 border-[#F2B705] text-[#F2B705]'
                    : 'bg-[#0A0B0E] border-[#242834] text-[#9CA3AF]'
                }`}
              >
                {agentConfig.voiceReplies ? (
                  <Volume2 className="w-3.5 h-3.5" />
                ) : (
                  <VolumeX className="w-3.5 h-3.5" />
                )}
                {agentConfig.voiceReplies ? 'Voice On' : 'Voice Off'}
              </button>
            </div>

            <div className="space-y-2.5">
              <span className="block text-xs font-medium text-[#D1D5DB]">Plug-in Tools</span>
              <div className="flex flex-wrap gap-2">
                {AGENT_TOOL_OPTIONS.map((tool) => {
                  const enabled = agentConfig.enabledTools.includes(tool);
                  return (
                    <button
                      key={tool}
                      type="button"
                      aria-pressed={enabled}
                      onClick={() => toggleTool(tool)}
                      className={`px-3 py-1.5 text-xs rounded-lg border transition-colors cursor-pointer ${
                        enabled
                          ? 'bg-[#F2B705]/15 border-[#F2B705]/70 text-[#F2B705] font-medium'
                          : 'bg-[#0A0B0E] border-[#242834] text-[#9CA3AF] hover:text-[#F4F3EE]'
                      }`}
                    >
                      {tool}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Right Column: Live Chat Preview */}
          <div className="lg:col-span-7 bg-[#12141A] border border-[#242834] rounded-2xl p-6 flex flex-col justify-between min-h-[460px] gap-5">
            <div className="flex items-center justify-between gap-3 border-b border-[#1E222D] pb-4">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-xl bg-[#F2B705] text-[#0A0B0E] flex items-center justify-center shrink-0">
                  <Sparkles className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-[#F4F3EE] truncate">
                    {agentConfig.name || 'Custom Agent'}
                  </p>
                  <p className="text-xs text-[#9CA3AF] capitalize truncate">
                    {agentConfig.tone} <span aria-hidden="true">·</span> {personalityLabel}{' '}
                    <span aria-hidden="true">·</span>{' '}
                    {agentConfig.voiceReplies ? 'Voice on' : 'Voice off'}
                  </p>
                </div>
              </div>
              <span className="font-mono text-xs text-[#F2B705] whitespace-nowrap shrink-0 tabular-nums">
                {agentConfig.enabledTools.length} tools
              </span>
            </div>

            <div className="flex-1 space-y-3 max-h-[300px] overflow-y-auto pr-1">
              {messages.map((msg) => (
                <div
                  key={msg.id}
                  className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
                >
                  <div
                    className={`max-w-[88%] rounded-xl px-4 py-3 text-sm leading-relaxed ${
                      msg.role === 'user'
                        ? 'bg-[#F2B705] text-[#0A0B0E] font-medium'
                        : 'bg-[#0A0B0E] border border-[#242834] text-[#E5E7EB]'
                    }`}
                  >
                    {msg.text}
                  </div>
                </div>
              ))}
              {isSending && (
                <p className="text-xs text-[#9CA3AF] font-mono">Drafting response...</p>
              )}
            </div>

            <div className="space-y-3 pt-3 border-t border-[#1E222D]">
              {modeNote && (
                <p className="text-xs text-[#F2B705]">{modeNote}</p>
              )}

              <div className="flex flex-wrap gap-2">
                {activeTemplate.quickPrompts.map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    onClick={() => void sendMessage(prompt)}
                    className="px-2.5 py-1 text-[11px] bg-[#1B1F29] border border-[#2C3242] text-[#D1D5DB] hover:text-[#F2B705] rounded-md cursor-pointer"
                  >
                    {prompt}
                  </button>
                ))}
              </div>

              <form onSubmit={handleChatSubmit} className="flex gap-2">
                <input
                  type="text"
                  aria-label="Message your AI agent"
                  value={chatInput}
                  onChange={(e) => setChatInput(e.target.value)}
                  placeholder={`Ask ${agentConfig.name || 'your agent'} anything...`}
                  className="flex-1 px-3.5 py-2.5 bg-[#0A0B0E] border border-[#242834] rounded-lg text-sm text-[#F4F3EE] focus:border-[#F2B705] outline-none"
                />
                <button
                  type="submit"
                  disabled={isSending}
                  className="px-4 py-2.5 bg-[#F2B705] hover:bg-[#e5ad04] text-[#0A0B0E] rounded-lg text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
                >
                  <Send className="w-3.5 h-3.5" />
                  Send
                </button>
              </form>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
