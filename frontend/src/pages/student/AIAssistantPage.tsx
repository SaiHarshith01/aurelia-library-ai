import { useEffect, useRef, useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { AlertCircle, ArrowRight, BookOpen, CornerDownLeft, RotateCcw, Sparkles } from 'lucide-react';
import { Link, useSearchParams } from 'react-router-dom';
import { BookCover } from '@/components/books/BookCover';
import { Badge } from '@/components/common/Badge';
import { Button } from '@/components/common/Button';
import { libraryApi } from '@/services/api';
import type { AssistantMessage } from '@/types';
import { formatAuthors, getBookAvailability } from '@/utils/bookUtils';

const STARTER_PROMPTS = [
  'I am preparing for my database management examination. Recommend books covering normalization, indexing and transactions.',
  'I need a beginner-friendly book for learning machine learning with practical Python examples.',
  'Which linear algebra and statistical foundations books are available on shelf?',
  'Suggest foundational reading on distributed systems and storage engines.',
];

const INITIAL_MESSAGE: AssistantMessage = {
  id: 'welcome-msg',
  role: 'assistant',
  timestamp: new Date().toISOString(),
  content:
    'Ask about a course exam, research angle, or difficulty level. Every recommendation I return is retrieved strictly from the active demo catalogue—never invented titles.',
  relatedSubjects: ['Database Management', 'Machine Learning', 'Linear Algebra', 'Distributed Systems'],
  followUpQuestions: [],
};

export function AIAssistantPage() {
  const [searchParams] = useSearchParams();
  const [messages, setMessages] = useState<AssistantMessage[]>([INITIAL_MESSAGE]);
  const [input, setInput] = useState('');
  const [lastErrorPrompt, setLastErrorPrompt] = useState<string | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);
  const autoRanRef = useRef(false);

  const askMutation = useMutation({
    mutationFn: (prompt: string) => libraryApi.askLibraryAssistant(prompt),
    onSuccess: (assistantReply) => {
      setLastErrorPrompt(null);
      setMessages((prev) => [...prev, assistantReply]);
    },
    onError: (_err, prompt) => {
      setLastErrorPrompt(prompt);
    },
  });

  const sendPrompt = (rawPrompt: string) => {
    const prompt = rawPrompt.trim();
    if (!prompt || askMutation.isPending) return;
    setInput('');
    setLastErrorPrompt(null);
    setMessages((prev) => [
      ...prev,
      {
        id: `user-${Date.now()}`,
        role: 'user',
        content: prompt,
        timestamp: new Date().toISOString(),
      },
    ]);
    askMutation.mutate(prompt);
  };

  useEffect(() => {
    const initialPrompt = searchParams.get('prompt');
    if (initialPrompt && !autoRanRef.current) {
      autoRanRef.current = true;
      sendPrompt(initialPrompt);
    }
  }, [searchParams]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages.length, askMutation.isPending]);

  return (
    <div className="mx-auto max-w-[1040px] px-4 sm:px-6 lg:px-8 py-8 sm:py-10">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-line pb-6 mb-8">
        <div>
          <p className="inline-flex items-center gap-1.5 font-mono text-[10.5px] uppercase tracking-[0.12em] text-accent">
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            Grounded Catalogue Retrieval · Demo Mode
          </p>
          <h1 className="mt-1.5 font-serif text-[32px] sm:text-[38px] font-medium tracking-[-0.02em] text-ink">
            AI Discovery Assistant
          </h1>
        </div>
        {messages.length > 1 && (
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              setMessages([INITIAL_MESSAGE]);
              setLastErrorPrompt(null);
            }}
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            New conversation
          </Button>
        )}
      </div>

      {/* Conversation thread */}
      <div className="space-y-8 pb-28">
        {messages.map((msg) => (
          <div
            key={msg.id}
            className={msg.role === 'user' ? 'flex justify-end' : 'flex justify-start'}
          >
            {msg.role === 'user' ? (
              <div className="max-w-2xl rounded-[var(--radius-panel)] bg-ink text-[#FAF8F4] px-5 py-3.5 text-[15px] leading-relaxed shadow-paper-sm">
                {msg.content}
              </div>
            ) : (
              <div className="w-full space-y-5">
                <div className="flex items-start gap-3">
                  <span className="flex h-8 w-8 items-center justify-center rounded-[5px] bg-accent-soft text-accent border border-accent/20 shrink-0 mt-0.5">
                    <Sparkles className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-[15px] text-ink-secondary leading-relaxed max-w-3xl">
                      {msg.content}
                    </p>
                  </div>
                </div>

                {/* Grounded Recommendation Cards */}
                {msg.recommendations && msg.recommendations.length > 0 && (
                  <div className="sm:pl-11 space-y-4">
                    {msg.recommendations.map((rec) => {
                      const avail = getBookAvailability(rec.book);
                      return (
                        <article
                          key={rec.book.id}
                          className="rounded-[var(--radius-panel)] border border-line bg-surface p-5 shadow-paper-sm flex flex-col sm:flex-row gap-5"
                        >
                          <Link to={`/books/${rec.book.id}`} className="w-[84px] sm:w-[96px] shrink-0">
                            <BookCover book={rec.book} size="sm" />
                          </Link>

                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-2 mb-1.5">
                              <Badge tone={rec.confidence === 'Strong match' ? 'accent' : 'neutral'}>
                                {rec.confidence}
                              </Badge>
                              <Badge tone={avail.tone} dot>
                                {avail.label}
                              </Badge>
                              <span className="font-mono text-[10.5px] text-ink-muted tabular-nums">
                                ISBN {rec.book.isbn}
                              </span>
                            </div>

                            <h3 className="font-serif text-xl font-medium text-ink leading-snug">
                              <Link to={`/books/${rec.book.id}`} className="hover:text-accent transition-colors">
                                {rec.book.title}
                              </Link>
                            </h3>
                            <p className="text-xs text-ink-secondary mt-0.5">
                              {formatAuthors(rec.book.authors)} · {rec.book.edition} · {rec.book.publicationYear}
                            </p>

                            <p className="mt-3 text-sm text-ink-secondary leading-relaxed">
                              <strong className="font-medium text-ink">Why it matches: </strong>
                              {rec.whyItMatches}
                            </p>

                            {rec.suggestedChapter && (
                              <p className="mt-2 inline-flex items-center gap-1.5 text-xs text-ink-muted">
                                <BookOpen className="h-3.5 w-3.5 text-accent shrink-0" aria-hidden="true" />
                                Suggested start: <span className="text-ink">{rec.suggestedChapter}</span>
                              </p>
                            )}

                            <div className="mt-4 pt-3 border-t border-line/70 flex flex-wrap items-center justify-between gap-2">
                              <div className="flex flex-wrap gap-1.5">
                                {rec.coveredTopics.map((topic) => (
                                  <span
                                    key={topic}
                                    className="font-mono text-[10.5px] rounded bg-surface-muted px-2 py-0.5 text-ink-secondary"
                                  >
                                    {topic}
                                  </span>
                                ))}
                              </div>
                              <Link
                                to={`/books/${rec.book.id}`}
                                className="inline-flex items-center gap-1 text-xs font-medium text-accent hover:text-accent-hover whitespace-nowrap"
                              >
                                View copies & shelf <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                              </Link>
                            </div>
                          </div>
                        </article>
                      );
                    })}
                  </div>
                )}

                {/* Related subjects */}
                {msg.relatedSubjects && msg.relatedSubjects.length > 0 && (
                  <div className="sm:pl-11 flex flex-wrap items-center gap-2">
                    <span className="font-mono text-[10px] uppercase tracking-[0.07em] text-ink-muted">
                      Related subjects:
                    </span>
                    {msg.relatedSubjects.map((subject) => (
                      <Link key={subject} to={`/search?subject=${encodeURIComponent(subject)}`}>
                        <Badge className="hover:border-accent/40 hover:text-accent transition-colors">
                          {subject}
                        </Badge>
                      </Link>
                    ))}
                  </div>
                )}

                {/* Follow-up prompts */}
                {msg.followUpQuestions && msg.followUpQuestions.length > 0 && (
                  <div className="sm:pl-11 flex flex-wrap gap-2">
                    {msg.followUpQuestions.map((q) => (
                      <button
                        key={q}
                        type="button"
                        onClick={() => sendPrompt(q)}
                        className="rounded-full border border-line bg-surface px-3 py-1.5 text-xs text-ink-secondary hover:border-accent/40 hover:text-accent transition-colors cursor-pointer"
                      >
                        {q}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        ))}

        {/* Loading state */}
        {askMutation.isPending && (
          <div className="flex items-start gap-3">
            <span className="flex h-8 w-8 items-center justify-center rounded-[5px] bg-accent-soft text-accent border border-accent/20 shrink-0">
              <Sparkles className="h-4 w-4" aria-hidden="true" />
            </span>
            <div className="w-full max-w-2xl rounded-[var(--radius-panel)] border border-line bg-surface p-5 space-y-3">
              <p className="text-xs font-mono uppercase tracking-[0.07em] text-ink-muted">
                Retrieving grounded matches from catalogue…
              </p>
              <div className="h-4 w-3/4 rounded skeleton-shimmer" />
              <div className="h-4 w-1/2 rounded skeleton-shimmer" />
            </div>
          </div>
        )}

        {/* Error state */}
        {lastErrorPrompt && (
          <div className="sm:pl-11 rounded-[var(--radius-panel)] border border-status-unavailable/30 bg-status-unavailable-bg/40 p-4 flex items-center justify-between gap-4">
            <div className="flex items-center gap-2.5 text-sm text-ink">
              <AlertCircle className="h-4 w-4 text-status-unavailable shrink-0" />
              <span>Could not process that request. Please try again.</span>
            </div>
            <Button variant="outline" size="sm" onClick={() => sendPrompt(lastErrorPrompt)}>
              Retry
            </Button>
          </div>
        )}

        <div ref={bottomRef} />
      </div>

      {/* Suggested prompts before first question */}
      {messages.length === 1 && (
        <div className="mb-6 grid grid-cols-1 md:grid-cols-2 gap-3">
          {STARTER_PROMPTS.map((prompt) => (
            <button
              key={prompt}
              type="button"
              onClick={() => sendPrompt(prompt)}
              className="group rounded-[var(--radius-panel)] border border-line bg-surface p-4 text-left hover:border-accent/45 hover:shadow-paper-sm transition-all cursor-pointer"
            >
              <p className="text-sm text-ink leading-snug group-hover:text-accent transition-colors">
                “{prompt}”
              </p>
              <span className="mt-2 inline-flex items-center gap-1 font-mono text-[10px] uppercase tracking-[0.06em] text-ink-muted">
                Ask this <ArrowRight className="h-3 w-3" aria-hidden="true" />
              </span>
            </button>
          ))}
        </div>
      )}

      {/* Composer */}
      <div className="sticky bottom-0 z-20 -mx-2 px-2 pb-4 pt-4 bg-gradient-to-t from-canvas via-canvas/95 to-transparent">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            sendPrompt(input);
          }}
          className="rounded-[var(--radius-panel)] border border-line-strong bg-surface p-2.5 shadow-paper-md flex items-end gap-2.5"
        >
          <textarea
            rows={2}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                sendPrompt(input);
              }
            }}
            placeholder="Describe your coursework, exam topics, or research needs…"
            aria-label="Ask the AI discovery assistant"
            className="min-w-0 flex-1 resize-none bg-transparent px-2 py-1.5 text-sm text-ink placeholder:text-ink-subtle focus:outline-none"
          />
          <Button type="submit" disabled={!input.trim() || askMutation.isPending}>
            Send
            <CornerDownLeft className="h-3.5 w-3.5" aria-hidden="true" />
          </Button>
        </form>
        <p className="mt-2.5 text-center text-[11px] text-ink-muted">
          Responses are generated locally by ranking the in-memory demo catalogue. No external LLM key or fabricated metadata is used.
        </p>
      </div>
    </div>
  );
}
