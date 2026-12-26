import React, { useState } from 'react';
import {
  ArrowUpRight,
  Bookmark,
  Cpu,
  Disc3,
  HardDrive,
  Layers,
  MessageSquare,
  Music2,
  Send,
  SlidersHorizontal,
  Wrench,
} from 'lucide-react';
import {
  getToolCategoryLabel,
  validateToolAnswerInput,
  validateToolQuestionInput,
  type CreatorToolItem,
  type ToolCategory,
  type ToolQuestionItem,
} from '../utils/studioLogic';

interface CreatorToolCardProps {
  tool: CreatorToolItem;
  questions: ToolQuestionItem[];
  showAuthorLink?: boolean;
  onOpenArtistProfile?: (artistName: string) => void;
  onSaveTool: (toolId: string) => void;
  onAskQuestion: (toolId: string, question: string) => Promise<void>;
  onAnswerQuestion: (toolId: string, questionId: string, answer: string) => Promise<void>;
  onFilterTag?: (tag: string) => void;
  defaultOpenQa?: boolean;
}

export function getToolCategoryIcon(cat: ToolCategory) {
  switch (cat) {
    case 'instrument':
      return <Music2 className="w-4 h-4 text-[#F59E0B]" />;
    case 'daw':
      return <SlidersHorizontal className="w-4 h-4 text-[#F2B705]" />;
    case 'plugin':
      return <Cpu className="w-4 h-4 text-[#8B5CF6]" />;
    case 'hardware':
      return <HardDrive className="w-4 h-4 text-[#3B82F6]" />;
    case 'sample_pack':
      return <Disc3 className="w-4 h-4 text-[#E11D48]" />;
    case 'software':
      return <Layers className="w-4 h-4 text-[#10B981]" />;
    default:
      return <Wrench className="w-4 h-4 text-[#9CA3AF]" />;
  }
}

export function CreatorToolCard({
  tool,
  questions,
  showAuthorLink = true,
  onOpenArtistProfile,
  onSaveTool,
  onAskQuestion,
  onAnswerQuestion,
  onFilterTag,
  defaultOpenQa = false,
}: CreatorToolCardProps) {
  const [qaOpen, setQaOpen] = useState(defaultOpenQa);
  const [questionDraft, setQuestionDraft] = useState('');
  const [questionError, setQuestionError] = useState('');
  const [isSendingQ, setIsSendingQ] = useState(false);

  const [replyingId, setReplyingId] = useState<string | null>(null);
  const [replyDraft, setReplyDraft] = useState('');
  const [replyError, setReplyError] = useState('');
  const [isSendingReply, setIsSendingReply] = useState(false);

  const handleAsk = async (e: React.FormEvent) => {
    e.preventDefault();
    setQuestionError('');
    const check = validateToolQuestionInput(questionDraft);
    if (!check.valid) {
      setQuestionError(check.error || 'Enter a valid question.');
      return;
    }
    setIsSendingQ(true);
    try {
      await onAskQuestion(tool.id, questionDraft.trim());
      setQuestionDraft('');
    } catch (err) {
      setQuestionError(err instanceof Error ? err.message : 'Unable to post question.');
    } finally {
      setIsSendingQ(false);
    }
  };

  const handleReply = async (e: React.FormEvent, questionId: string) => {
    e.preventDefault();
    setReplyError('');
    const check = validateToolAnswerInput(replyDraft);
    if (!check.valid) {
      setReplyError(check.error || 'Enter a valid reply.');
      return;
    }
    setIsSendingReply(true);
    try {
      await onAnswerQuestion(tool.id, questionId, replyDraft.trim());
      setReplyDraft('');
      setReplyingId(null);
    } catch (err) {
      setReplyError(err instanceof Error ? err.message : 'Unable to post reply.');
    } finally {
      setIsSendingReply(false);
    }
  };

  return (
    <article className="bg-[#12141A] border border-[#242834] rounded-xl p-5 flex flex-col justify-between gap-4 hover:border-[#343A4B] transition-colors">
      <div className="space-y-3">
        <div className="flex items-start gap-3">
          <div className="w-9 h-9 rounded-lg bg-[#1B1F29] border border-[#2A303D] flex items-center justify-center shrink-0">
            {getToolCategoryIcon(tool.category)}
          </div>
          <div className="min-w-0 flex-1">
            <h3 className="text-base font-semibold text-[#F4F3EE] leading-snug">
              {tool.name}
            </h3>
            <p className="text-xs text-[#9CA3AF] mt-0.5">
              {getToolCategoryLabel(tool.category)} <span aria-hidden="true">·</span>{' '}
              {tool.priceLabel}
            </p>
          </div>
        </div>

        <p className="text-xs text-[#9CA3AF]">
          Track: <span className="text-[#F4F3EE] font-medium">{tool.trackTitle}</span>
          {showAuthorLink && (
            <>
              {' '}
              <span aria-hidden="true">·</span>{' '}
              {onOpenArtistProfile ? (
                <button
                  type="button"
                  onClick={() => onOpenArtistProfile(tool.authorName)}
                  className="text-[#F2B705] hover:underline font-medium cursor-pointer"
                >
                  {tool.authorName}
                </button>
              ) : (
                <span>By {tool.authorName}</span>
              )}
            </>
          )}
        </p>

        <p className="text-sm text-[#D1D5DB] leading-relaxed">{tool.description}</p>

        {tool.tags.length > 0 && (
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 font-mono text-xs text-[#9CA3AF]">
            {tool.tags.map((tag, i) => (
              <span key={tag} className="inline-flex items-center gap-2">
                {i > 0 && <span aria-hidden="true">·</span>}
                {onFilterTag ? (
                  <button
                    type="button"
                    onClick={() => onFilterTag(tag)}
                    className="hover:text-[#F2B705] transition-colors cursor-pointer"
                  >
                    #{tag}
                  </button>
                ) : (
                  <span>#{tag}</span>
                )}
              </span>
            ))}
          </div>
        )}
      </div>

      <div className="space-y-3 pt-3 border-t border-[#1E222D]">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={() => onSaveTool(tool.id)}
              className="text-xs text-[#D1D5DB] hover:text-[#F2B705] flex items-center gap-1.5 tabular-nums transition-colors cursor-pointer"
            >
              <Bookmark className="w-3.5 h-3.5 text-[#F2B705]" />
              {tool.savesCount} saved
            </button>

            <button
              type="button"
              onClick={() => setQaOpen((v) => !v)}
              aria-expanded={qaOpen}
              className={`text-xs flex items-center gap-1.5 tabular-nums transition-colors cursor-pointer ${
                qaOpen ? 'text-[#F2B705] font-semibold' : 'text-[#D1D5DB] hover:text-[#F2B705]'
              }`}
            >
              <MessageSquare className="w-3.5 h-3.5" />
              {questions.length} Q&amp;A
            </button>
          </div>

          <a
            href={tool.resourceUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="px-3 py-1.5 text-xs font-semibold bg-[#1B1F29] border border-[#2C3242] text-[#F4F3EE] hover:border-[#F2B705]/60 rounded-lg flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
          >
            Open Resource
            <ArrowUpRight className="w-3.5 h-3.5 text-[#F2B705]" />
          </a>
        </div>

        {/* Inline Q&A Thread */}
        {qaOpen && (
          <div className="pt-3 border-t border-[#1E222D] space-y-3">
            {questions.length === 0 ? (
              <p className="text-xs text-[#9CA3AF]">
                No questions yet. Ask {tool.authorName} about settings, workflow, or compatibility.
              </p>
            ) : (
              <ul className="space-y-3">
                {questions.map((item) => (
                  <li key={item.id} className="space-y-1.5 border-b border-[#1E222D] pb-2.5 last:border-b-0 last:pb-0">
                    <p className="text-xs text-[#F4F3EE] leading-relaxed">
                      <span className="font-semibold text-[#F2B705]">Q:</span> {item.question}
                    </p>
                    <p className="text-[11px] text-[#9CA3AF]">
                      Asked by {item.authorName} <span aria-hidden="true">·</span> {item.createdAtLabel}
                    </p>

                    {item.answer ? (
                      <div className="pl-3 pt-1 space-y-0.5">
                        <p className="text-xs text-[#D1D5DB] leading-relaxed">
                          <span className="font-semibold text-[#10B981]">A:</span> {item.answer}
                        </p>
                        <p className="text-[11px] text-[#9CA3AF]">
                          {item.answeredByName || tool.authorName}{' '}
                          {item.answeredAtLabel ? (
                            <>
                              <span aria-hidden="true">·</span> {item.answeredAtLabel}
                            </>
                          ) : null}
                        </p>
                      </div>
                    ) : replyingId === item.id ? (
                      <form onSubmit={(e) => void handleReply(e, item.id)} className="pt-1 space-y-1.5">
                        {replyError && (
                          <p role="alert" className="text-[11px] text-[#FDA4AF]">
                            {replyError}
                          </p>
                        )}
                        <div className="flex gap-2">
                          <input
                            type="text"
                            aria-label="Reply to question"
                            value={replyDraft}
                            onChange={(e) => setReplyDraft(e.target.value)}
                            placeholder="Share a tip or answer..."
                            className="flex-1 px-2.5 py-1.5 bg-[#0A0B0E] border border-[#242834] rounded-lg text-xs text-[#F4F3EE] focus:border-[#F2B705] outline-none"
                          />
                          <button
                            type="submit"
                            disabled={isSendingReply}
                            className="px-2.5 py-1.5 bg-[#F2B705] text-[#0A0B0E] rounded-lg text-xs font-semibold cursor-pointer disabled:opacity-60"
                          >
                            Reply
                          </button>
                        </div>
                      </form>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          setReplyingId(item.id);
                          setReplyDraft('');
                          setReplyError('');
                        }}
                        className="text-[11px] font-medium text-[#9CA3AF] hover:text-[#F2B705] cursor-pointer"
                      >
                        Answer this question
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            )}

            <form onSubmit={(e) => void handleAsk(e)} className="space-y-2 pt-1">
              {questionError && (
                <p role="alert" className="text-xs text-[#FDA4AF]">
                  {questionError}
                </p>
              )}
              <div className="flex gap-2">
                <input
                  type="text"
                  aria-label={`Ask a question about ${tool.name}`}
                  value={questionDraft}
                  onChange={(e) => setQuestionDraft(e.target.value)}
                  placeholder="Ask about presets, latency, or settings..."
                  className="flex-1 px-3 py-1.5 bg-[#0A0B0E] border border-[#242834] rounded-lg text-xs text-[#F4F3EE] focus:border-[#F2B705] outline-none"
                />
                <button
                  type="submit"
                  disabled={isSendingQ}
                  className="px-3 py-1.5 bg-[#F2B705] hover:bg-[#e5ad04] text-[#0A0B0E] rounded-lg text-xs font-semibold flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
                >
                  <Send className="w-3 h-3" />
                  Ask
                </button>
              </div>
            </form>
          </div>
        )}
      </div>
    </article>
  );
}
