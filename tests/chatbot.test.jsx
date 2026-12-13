import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { LocalDataService } from '../src/lib/localService';
import { dataService } from '../src/lib/service';
import { answerDataQuestion, classifyQuestion } from '../src/services/chatbot';
import { callAi } from '../src/services/aiClient';
import { AuthProvider } from '../src/context/AuthContext';
import Chatbot from '../src/components/Chatbot';

// The AI backend is mocked: general questions must reach callAi,
// MediConnect data questions must never do so. No live AI in tests.
vi.mock('../src/services/aiClient.js', () => ({ callAi: vi.fn() }));

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

describe('chatbot data engine (seeded demo store)', () => {
  let service;
  beforeEach(() => {
    localStorage.clear();
    service = new LocalDataService();
  });

  async function ask(email, password, question, memory = {}) {
    const profile = await service.login(email, password);
    return answerDataQuestion({ question, profile, service, memory });
  }

  it('patient: next appointment is exact and their own', async () => {
    const { text } = await ask('patient@mediconnect.demo', 'Patient@9480', 'My next appointment');
    expect(text).toContain('Dr. Ananya Rao');
    expect(text).toContain('Cardiology');
    expect(text).toContain('2 upcoming appointments');
  });

  it('patient: my appointments lists only their own, no other patient names', async () => {
    const { text } = await ask('patient@mediconnect.demo', 'Patient@9480', 'My appointments');
    expect(text).toContain('appointments: 3');
    expect(text).not.toContain('Priya Nair');
    expect(text).not.toContain('Arun Kumar');
  });

  it('patient: medical records are their own only', async () => {
    const { text } = await ask('patient@mediconnect.demo', 'Patient@9480', 'Show my medical records');
    expect(text).toContain('hypertension');
    expect(text).not.toContain('back pain');
  });

  it('patient: available doctors and cardiologists', async () => {
    const all = await ask('patient@mediconnect.demo', 'Patient@9480', 'Which doctors are available?');
    expect(all.text).toContain('available for booking: 4');
    expect(all.text).not.toContain('Sara Thomas'); // unavailable
    const cardio = await ask('patient@mediconnect.demo', 'Patient@9480', 'Find a cardiologist doctor');
    expect(cardio.text).toContain('Dr. Ananya Rao');
    expect(cardio.text).not.toContain('Vikram Shetty');
  });

  it('patient: blood donors by group and city, consent-based phone', async () => {
    const oPos = await ask('patient@mediconnect.demo', 'Patient@9480', 'Find O+ blood donors in Bengaluru');
    expect(oPos.text).toContain('Priya Nair');
    expect(oPos.text).toContain('9000000004'); // consented
    const oNeg = await ask('patient@mediconnect.demo', 'Patient@9480', 'Find O- blood donors in Bengaluru');
    expect(oNeg.text).toContain('Farah Khan');
    expect(oNeg.text).not.toContain('9000000024'); // no consent -> hidden
    expect(oNeg.text).toContain('phone not shared');
  });

  it('doctor: appointments today and pending, assigned patients only', async () => {
    const today = await ask('doctor@mediconnect.demo', 'Doctor@9480', 'My appointments today');
    expect(today.text).toContain('appointments: 2');
    expect(today.text).toContain('Rahul Verma');
    expect(today.text).toContain('Priya Nair');
    const pending = await ask('doctor@mediconnect.demo', 'Doctor@9480', 'Pending appointments');
    expect(pending.text).toContain('appointments: 1');
    const patients = await ask('doctor@mediconnect.demo', 'Doctor@9480', 'My patients');
    expect(patients.text).toContain('Your patients: 3');
  });

  it('admin: revenue is paid-only exact, counts exact, pending payments', async () => {
    const revenue = await ask('admin@mediconnect.demo', 'Admin@9480', 'Total revenue');
    expect(revenue.text).toContain('₹2,700');
    expect(revenue.text).toContain('Pending: ₹1,400');
    const counts = await ask('admin@mediconnect.demo', 'Admin@9480', 'How many patients and doctors?');
    expect(counts.text).toContain('Patients: 3');
    expect(counts.text).toContain('Doctors: 5');
    expect(counts.text).toContain('Appointments: 7');
    const pending = await ask('admin@mediconnect.demo', 'Admin@9480', 'Pending payments');
    expect(pending.text).toContain('Pending payments: 2');
    expect(pending.text).toContain('₹1,400');
  });

  it('privacy: patient asking revenue/counts/other patient gets redirect, no numbers', async () => {
    const revenue = await ask('patient@mediconnect.demo', 'Patient@9480', 'What is the total revenue?');
    expect(revenue.text).toContain('only to the MediConnect admin');
    expect(revenue.text).not.toContain('₹');
    expect(revenue.text).not.toContain('2,700');
    const counts = await ask('patient@mediconnect.demo', 'Patient@9480', 'How many patients are there?');
    expect(counts.text).toContain('only to the MediConnect admin');
    const other = await ask('patient@mediconnect.demo', 'Patient@9480', 'Show medical records of Priya Nair');
    expect(other.text).toContain('private');
    expect(other.text).not.toContain('back pain');
  });

  it('privacy: doctor asking revenue gets redirect, no numbers', async () => {
    const { text } = await ask('doctor@mediconnect.demo', 'Doctor@9480', 'Total revenue');
    expect(text).toContain('only to the MediConnect admin');
    expect(text).not.toContain('₹');
  });

  it('public: data questions prompt to sign in, general questions route to AI', async () => {
    const { text } = await answerDataQuestion({
      question: 'My appointments',
      profile: null,
      service,
    });
    expect(text).toContain('sign in');
    expect(classifyQuestion('How to make roti?', null).route).toBe('general');
    expect(classifyQuestion('What is hypertension?', null).route).toBe('general');
    expect(classifyQuestion('Explain photosynthesis', null).route).toBe('general');
  });

  it('unmatched data-referencing question stays on engine fallback', async () => {
    const profile = await service.login('patient@mediconnect.demo', 'Patient@9480');
    expect(classifyQuestion('Why is my appointment delayed?', profile).route).toBe('fallback');
    const { text } = await answerDataQuestion({
      question: 'Why is my appointment delayed?',
      profile,
      service,
    });
    expect(text).toContain('could not match');
  });

  it('conversation memory: follow-up keeps appointment context', async () => {
    const profile = await service.login('patient@mediconnect.demo', 'Patient@9480');
    const first = await answerDataQuestion({ question: 'My appointments', profile, service });
    const follow = await answerDataQuestion({
      question: 'And the pending ones?',
      profile,
      service,
      memory: first.memory,
    });
    expect(follow.text).toContain('pending appointments: 1');
    expect(follow.text).toContain('Vikram Shetty');
  });
});

describe('chatbot UI', () => {
  let root = null;
  let container = null;

  beforeEach(() => {
    vi.mocked(callAi).mockReset();
    vi.mocked(callAi).mockResolvedValue({ ok: true, text: 'Mocked AI answer.' });
  });

  afterEach(async () => {
    if (root) {
      act(() => root.unmount());
      root = null;
    }
    if (container) {
      container.remove();
      container = null;
    }
    await dataService.logout();
  });

  async function renderOpenChat(email = 'patient@mediconnect.demo', password = 'Patient@9480') {
    if (email) await dataService.login(email, password);
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
    await act(async () => {
      root.render(
        <AuthProvider>
          <Chatbot />
        </AuthProvider>,
      );
    });
    const openButton = container.querySelector(
      'button[aria-label="Open MediConnect Assistant chatbot"]',
    );
    act(() => openButton.click());
    return container;
  }

  function typeAndSend(question) {
    const input = container.querySelector('#mediconnect-chat-input');
    const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
    act(() => {
      setter.call(input, question);
      input.dispatchEvent(new window.Event('input', { bubbles: true }));
    });
    const send = container.querySelector('button[aria-label="Send message"]');
    act(() => send.click());
  }

  it('opens large, greets by name, data question exact with no AI call or label', async () => {
    await renderOpenChat();
    const dialog = container.querySelector('[role="dialog"]');
    expect(dialog).toBeTruthy();
    expect(dialog.className).toContain('h-[min(80dvh,720px)]');
    expect(container.textContent).toContain('Hello Rahul!');
    typeAndSend('My next appointment');
    await vi.waitFor(() => expect(container.textContent).toContain('Dr. Ananya Rao'));
    expect(callAi).not.toHaveBeenCalled();
    expect(container.textContent).not.toContain('AI-generated');
  });

  it('general question routes to AI with label, bold rendered, zero personal data in prompt', async () => {
    vi.mocked(callAi).mockResolvedValue({
      ok: true,
      text: '1. **Make Dough:** mix flour and water.',
    });
    await renderOpenChat();
    typeAndSend('How to make roti?');
    await vi.waitFor(() => expect(container.textContent).toContain('Make Dough:'));
    expect(container.textContent).toContain('AI-generated');
    expect(container.textContent).not.toContain('**');
    const strong = [...container.querySelectorAll('strong')].find(
      (s) => s.textContent === 'Make Dough:',
    );
    expect(strong).toBeTruthy();
    expect(callAi).toHaveBeenCalledTimes(1);
    const prompt = vi.mocked(callAi).mock.calls[0][0].input;
    expect(prompt).toContain('How to make roti?');
    expect(prompt).not.toContain('Rahul');
    expect(prompt).not.toContain('patient@mediconnect.demo');
    expect(prompt).not.toContain('hypertension');
    expect(prompt).toContain('not medical advice');
  });

  it('unmatched data question stays on engine, never AI', async () => {
    await renderOpenChat();
    typeAndSend('Why is my appointment delayed?');
    await vi.waitFor(() => expect(container.textContent).toContain('could not match'));
    expect(callAi).not.toHaveBeenCalled();
    expect(container.textContent).not.toContain('AI-generated');
  });

  it('AI not configured shows honest message and re-enables input', async () => {
    vi.mocked(callAi).mockResolvedValue({
      ok: false,
      error:
        'AI is not set up yet. The server has no AI key configured, so I cannot answer general questions right now. MediConnect data questions (your appointments, doctors, donors) still work.',
      code: 'AI_NOT_CONFIGURED',
    });
    await renderOpenChat();
    typeAndSend('How to make roti?');
    await vi.waitFor(() => expect(container.textContent).toContain('AI is not set up yet'));
    expect(container.textContent).not.toContain('AI-generated');
    expect(container.textContent).not.toContain('Thinking…');
    expect(container.querySelector('#mediconnect-chat-input').disabled).toBe(false);
  });

  function pointerDown(el, pointerId) {
    const event = new window.Event('pointerdown', { bubbles: true });
    event.pointerId = pointerId;
    act(() => el.dispatchEvent(event));
  }

  it('header close and maximize buttons work (drag must not swallow clicks)', async () => {
    await renderOpenChat();
    const maximize = container.querySelector('button[aria-label="Maximize chatbot"]');
    pointerDown(maximize, 1);
    act(() => maximize.click());
    expect(container.querySelector('button[aria-label="Restore chatbot to small size"]')).toBeTruthy();
    const closeButton = [...container.querySelectorAll('button[aria-label="Close MediConnect Assistant chatbot"]')].find(
      (b) => b.closest('[role="dialog"]'),
    );
    pointerDown(closeButton, 2);
    act(() => closeButton.click());
    expect(container.querySelector('[role="dialog"]')).toBeFalsy();
  });

  it('public visitor: general question works, data question prompts sign-in', async () => {
    await dataService.logout();
    await renderOpenChat(null);
    typeAndSend('My appointments');
    await vi.waitFor(() => expect(container.textContent).toContain('sign in'));
    expect(callAi).not.toHaveBeenCalled();
  });
});
