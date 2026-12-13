/**
 * MediConnect Assistant chatbot.
 *
 * Hybrid routing (services/chatbot.js): MediConnect data questions
 * (including patient reports by name) are answered exactly from the
 * data layer, scoped to the signed-in user; healthcare/website
 * questions go to the real AI via services/aiClient.js with a
 * scoped prompt grounded in public website facts only — zero
 * personal/medical data — and are labelled "AI-generated";
 * clearly unrelated questions get a deterministic refusal, and
 * data-referencing questions the engine cannot match stay on the
 * engine fallback and are never sent to the AI. Available on
 * public pages too — data questions there prompt to sign in.
 *
 * Panel behaviour: large
 * default size, draggable by header (header buttons stay clickable —
 * drag never captures their pointer), double-click header to
 * maximize, Escape closes and returns focus to the toggle.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { LOGO_SRC } from '../assets/logo';
import { GripVertical, Maximize2, Minimize2, Send, Sparkles, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { dataService } from '../lib/service';
import { answerDataQuestion, chatSuggestionsFor, classifyQuestion, greetingFor } from '../services/chatbot';
import { buildAssistantPrompt } from '../services/aiPrompts';
import { callAi } from '../services/aiClient';

/**
 * Render **bold** spans in an AI reply as <strong>, everything else
 * as plain text. Text nodes only — no HTML is ever injected.
 */
function renderBold(text) {
  const parts = String(text ?? '').split(/\*\*([^*]+)\*\*/g);
  if (parts.length === 1) return text;
  return parts.map((part, i) => (i % 2 === 1 ? <strong key={i}>{part}</strong> : part));
}

function clampPosition(x, y, width, height) {
  // Full roaming: the panel/button may travel to every screen edge.
  const margin = 0;
  const maxX = Math.max(margin, window.innerWidth - width - margin);
  const maxY = Math.max(margin, window.innerHeight - height - margin);
  return {
    x: Math.min(Math.max(x, margin), maxX),
    y: Math.min(Math.max(y, margin), maxY),
  };
}

let nextId = 1;

export default function Chatbot() {
  const { profile } = useAuth();
  const [open, setOpen] = useState(false);
  const [maximized, setMaximized] = useState(false);
  const [pos, setPos] = useState(null);
  const [togglePos, setTogglePos] = useState(null);
  const toggleDragRef = useRef(null);
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [pending, setPending] = useState(false);
  const panelRef = useRef(null);
  const toggleRef = useRef(null);
  const inputRef = useRef(null);
  const listRef = useRef(null);
  const dragRef = useRef(null);
  const memoryRef = useRef({});
  const greetedForRef = useRef(undefined);

  const close = useCallback(() => {
    setOpen(false);
    toggleRef.current?.focus();
  }, []);

  // Greet once per identity (signed-out, then again after sign-in).
  useEffect(() => {
    if (!open) return;
    const identity = profile?.id ?? null;
    if (greetedForRef.current !== identity) {
      greetedForRef.current = identity;
      memoryRef.current = {};
      setMessages([{ id: nextId++, role: 'assistant', text: greetingFor(profile), ai: false }]);
    }
    inputRef.current?.focus();
  }, [open, profile]);

  useEffect(() => {
    if (!open) return undefined;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') close();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, close]);

  useEffect(() => {
    const list = listRef.current;
    if (list) list.scrollTop = list.scrollHeight;
  }, [messages, pending, open]);

  const onDragStart = (e) => {
    // Header buttons (maximize, close) must stay clickable: starting
    // a drag here captures the pointer to the header, which would
    // swallow their click. Only drag from the header surface itself.
    if (e.target.closest('button')) return;
    if (maximized) return;
    const el = panelRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    dragRef.current = {
      dx: e.clientX - rect.left,
      dy: e.clientY - rect.top,
      w: rect.width,
      h: rect.height,
    };
    // Track on the window so the panel roams the full screen even
    // when the pointer moves faster than the header.
    const move = (ev) => {
      const d = dragRef.current;
      if (!d) return;
      setPos(clampPosition(ev.clientX - d.dx, ev.clientY - d.dy, d.w, d.h));
    };
    const up = () => {
      dragRef.current = null;
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
  };

  const onDragMove = () => {};
  const onDragEnd = () => {};

  // The round bot button itself also roams: drag it anywhere, a plain
  // tap/click (no real movement) still opens/closes the assistant.
  const onTogglePointerDown = (e) => {
    const rect = e.currentTarget.getBoundingClientRect();
    toggleDragRef.current = {
      dx: e.clientX - rect.left,
      dy: e.clientY - rect.top,
      startX: e.clientX,
      startY: e.clientY,
      moved: false,
    };
    const move = (ev) => {
      const d = toggleDragRef.current;
      if (!d) return;
      if (Math.abs(ev.clientX - d.startX) + Math.abs(ev.clientY - d.startY) > 6) {
        d.moved = true;
        setTogglePos(clampPosition(ev.clientX - d.dx, ev.clientY - d.dy, 56, 56));
      }
    };
    const up = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
      // Keep `moved` readable by the click handler that fires next.
      setTimeout(() => {
        toggleDragRef.current = null;
      }, 0);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
  };

  const ask = useCallback(
    async (rawQuestion) => {
      const question = String(rawQuestion ?? '').trim();
      if (!question || pending) return;
      setInput('');
      setMessages((prev) => [...prev, { id: nextId++, role: 'user', text: question, ai: false }]);
      setPending(true);
      try {
        const classified = classifyQuestion(question, profile, memoryRef.current);
        if (classified.route === 'general') {
          // Healthcare/website question: real AI, scoped prompt
          // grounded with PUBLIC website facts + the public doctor
          // list only — zero personal or medical data, labelled.
          let doctors = [];
          try {
            doctors = await dataService.listDoctors({ activeOnly: true });
          } catch {
            doctors = [];
          }
          const result = await callAi({ input: buildAssistantPrompt(question, { doctors }) });
          setMessages((prev) => [
            ...prev,
            result.ok
              ? { id: nextId++, role: 'assistant', text: result.text, ai: true }
              : { id: nextId++, role: 'assistant', text: result.error, ai: false },
          ]);
        } else {
          const { text, memory } = await answerDataQuestion({
            question,
            profile,
            service: dataService,
            memory: memoryRef.current,
          });
          memoryRef.current = memory;
          setMessages((prev) => [...prev, { id: nextId++, role: 'assistant', text, ai: false }]);
        }
      } catch {
        setMessages((prev) => [
          ...prev,
          {
            id: nextId++,
            role: 'assistant',
            text: 'Something went wrong while answering. Please try again.',
            ai: false,
          },
        ]);
      } finally {
        setPending(false);
        inputRef.current?.focus();
      }
    },
    [pending, profile],
  );

  const suggestions = chatSuggestionsFor(profile);

  return (
    <>
      <button
        ref={toggleRef}
        type="button"
        onClick={() => {
          if (toggleDragRef.current?.moved) return;
          setOpen((v) => !v);
        }}
        onPointerDown={onTogglePointerDown}
        aria-label={open ? 'Close MediConnect Assistant chatbot' : 'Open MediConnect Assistant chatbot'}
        aria-expanded={open}
        title="Drag me anywhere · Click to open the assistant"
        style={togglePos ? { left: togglePos.x, top: togglePos.y, right: 'auto', bottom: 'auto' } : undefined}
        className="fixed right-4 bottom-4 z-[90] flex h-14 w-14 touch-none cursor-grab items-center justify-center rounded-full active:cursor-grabbing bg-[linear-gradient(135deg,#3fdafa,#63eae6)] text-[#06283d] shadow-[0_0_26px_rgba(53,213,255,0.55)] transition hover:brightness-110 focus:outline-none focus:ring-2 focus:ring-portal-cyan focus:ring-offset-2 focus:ring-offset-portal-bg md:right-6 md:bottom-6"
      >
        {open ? <X className="h-6 w-6" aria-hidden="true" /> : <Sparkles className="h-6 w-6" aria-hidden="true" />}
      </button>

      {open && (
        <section
          ref={panelRef}
          role="dialog"
          aria-label="MediConnect Assistant"
          className={`fixed right-4 bottom-20 z-[90] flex max-h-[calc(100dvh-6rem)] flex-col overflow-hidden rounded-2xl border border-portal-cyan/30 bg-portal-header text-portal-pale shadow-[0_24px_60px_rgba(0,0,0,0.55),0_0_36px_rgba(53,213,255,0.18)] md:right-6 md:bottom-24 md:max-h-[calc(100dvh-7rem)] ${
            maximized ? 'h-[88dvh] w-[min(94vw,800px)]' : 'h-[min(80dvh,720px)] w-[min(94vw,400px)]'
          }`}
          style={pos && !maximized ? { left: pos.x, top: pos.y, right: 'auto', bottom: 'auto' } : undefined}
        >
          <header
            className="flex shrink-0 cursor-move touch-none items-center gap-2 border-b border-portal-cyan/25 bg-portal-header px-4 py-3 select-none"
            onPointerDown={onDragStart}
            onPointerMove={onDragMove}
            onPointerUp={onDragEnd}
            onPointerCancel={onDragEnd}
            onDoubleClick={(e) => {
              if (e.target.closest('button')) return;
              setMaximized((v) => !v);
            }}
            title="Drag to move · Double-click to maximize"
          >
            <GripVertical className="h-5 w-5 shrink-0 text-portal-pale-2/70" aria-hidden="true" />
            <img
              src={LOGO_SRC}
              alt=""
              className="h-8 w-auto max-w-[110px] shrink-0 rounded bg-white px-1 object-contain"
            />
            <div className="min-w-0 flex-1">
              <h2 className="text-sm font-bold text-white">MediConnect Assistant</h2>
              <p className="text-xs text-portal-pale-2">Ask about appointments, doctors, blood donors, or health topics</p>
            </div>
            <button
              type="button"
              onClick={() => setMaximized((v) => !v)}
              aria-label={maximized ? 'Restore chatbot to small size' : 'Maximize chatbot'}
              title={maximized ? 'Restore to small size' : 'Maximize for a bigger view'}
              className="flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-full text-portal-pale hover:bg-white/10 hover:text-portal-cyan focus:outline-none focus:ring-2 focus:ring-portal-cyan"
            >
              {maximized ? (
                <Minimize2 className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Maximize2 className="h-4 w-4" aria-hidden="true" />
              )}
            </button>
            <button
              type="button"
              onClick={close}
              aria-label="Close MediConnect Assistant chatbot"
              className="flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-full text-portal-pale hover:bg-white/10 hover:text-portal-cyan focus:outline-none focus:ring-2 focus:ring-portal-cyan"
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
          </header>

          <div
            ref={listRef}
            aria-live="polite"
            aria-label="Chat messages"
            className="min-h-0 flex-1 space-y-3 overflow-y-auto bg-portal-bg px-4 py-3"
          >
            {messages.map((m) => (
              <div
                key={m.id}
                className={
                  m.role === 'user'
                    ? 'ml-auto w-fit max-w-[85%] rounded-2xl rounded-br-sm bg-[linear-gradient(120deg,#3fdafa,#63eae6)] px-3 py-2 text-sm font-medium whitespace-pre-wrap text-[#06283d]'
                    : 'mr-auto w-fit max-w-[85%] rounded-2xl rounded-bl-sm border border-portal-cyan/25 bg-portal-card px-3 py-2 text-sm whitespace-pre-wrap text-portal-pale'
                }
              >
                {m.ai && (
                  <div className="mb-1 text-[11px] font-semibold tracking-wide text-portal-cyan uppercase">
                    AI-generated
                  </div>
                )}
                {m.ai ? renderBold(m.text) : m.text}
              </div>
            ))}
            {pending && (
              <div
                role="status"
                className="mr-auto w-fit max-w-[85%] rounded-2xl rounded-bl-sm border border-portal-cyan/25 bg-portal-card px-3 py-2 text-sm text-portal-pale-2 italic"
              >
                Thinking…
              </div>
            )}
          </div>

          <div className="flex max-h-[6.75rem] shrink-0 flex-wrap gap-1.5 overflow-y-auto px-4 pt-2 pb-2">
            {suggestions.map((s) => (
              <button
                key={s}
                type="button"
                disabled={pending}
                onClick={() => ask(s)}
                className="min-h-[40px] rounded-full border border-portal-cyan/40 bg-transparent px-2.5 py-1 text-xs font-semibold text-portal-pale transition hover:bg-portal-cyan/10 hover:text-portal-cyan disabled:opacity-50"
              >
                {s}
              </button>
            ))}
          </div>

          <form
            className="flex shrink-0 items-center gap-2 border-t border-portal-cyan/25 bg-portal-header px-3 py-3"
            onSubmit={(e) => {
              e.preventDefault();
              ask(input);
            }}
          >
            <label htmlFor="mediconnect-chat-input" className="sr-only">
              Ask the MediConnect Assistant
            </label>
            <input
              id="mediconnect-chat-input"
              ref={inputRef}
              type="text"
              value={input}
              disabled={pending}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask about appointments, doctors, health…"
              autoComplete="off"
              className="input-dark min-w-0 flex-1"
            />
            <button
              type="submit"
              disabled={pending || !input.trim()}
              aria-label="Send message"
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[linear-gradient(135deg,#3fdafa,#63eae6)] text-[#06283d] shadow-[0_0_18px_rgba(53,213,255,0.45)] transition hover:brightness-110 disabled:opacity-50"
            >
              <Send className="h-5 w-5" aria-hidden="true" />
            </button>
          </form>
        </section>
      )}
    </>
  );
}
