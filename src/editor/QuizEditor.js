import { h, openOverlay, focusIfKeyboard, keepVisibleOnFocus, nudge } from '../ui/dom.js';
import { ChallengeUI } from '../ui/ChallengeUI.js';
import { MAX_QUESTIONS, sanitizeQuestions, solveSum } from './levelFormat.js';

const QUESTION_TYPES = [
  { type: 'multipleChoice', icon: '🔤', name: 'Meerkeuze', explain: 'Een vraag met 2 tot 4 antwoorden. Eén antwoord is goed.' },
  { type: 'calculation', icon: '➕', name: 'Rekensom', explain: 'Een som, zoals 7 x 8. Je typt het antwoord.' },
  { type: 'clock', icon: '🕐', name: 'Klok kijken', explain: 'Je ziet een klok. Hoe laat is het?' },
  { type: 'spelling', icon: '✏️', name: 'Woord typen', explain: 'Je ziet een plaatje of een vraag en typt het goede woord.' }
];

/** Pictures a spelling question can show (all of them are loaded by the game) */
const PICTURES = [
  { key: '', name: 'Geen plaatje' },
  { key: 'alienStand', name: 'Alien' },
  { key: 'slimeWalk1', name: 'Slijm' },
  { key: 'spiderWalk1', name: 'Spin' },
  { key: 'star', name: 'Ster' },
  { key: 'keyYellow', name: 'Sleutel' },
  { key: 'projectile', name: 'Vuurbal' }
];

const typeInfo = (type) => QUESTION_TYPES.find(t => t.type === type);

function describe(q) {
  switch (q.type) {
    case 'multipleChoice': return q.question;
    case 'calculation': return `${q.question} (${q.answer})`;
    case 'clock': return `Klok: ${q.hours}:${String(q.minutes).padStart(2, '0')}`;
    case 'spelling': return `${q.hint || 'Plaatje'} → ${q.answer}`;
    default: return '';
  }
}

/**
 * Edit the questions behind a quiz door.
 * @param {Phaser.Scene} scene
 * @param {Object[]} questions - current questions (not changed)
 * @param {(questions: Object[]) => void} onDone - called with the new list when the child taps Klaar
 */
export function openQuizEditor(scene, questions, onDone) {
  const overlay = openOverlay(scene, { cardClass: 'qe-card', label: 'Quizdeur' });
  let list = sanitizeQuestions(questions);
  const content = h('div', { class: 'qe-content' });
  overlay.card.append(content);

  const showList = () => {
    const rows = list.map((q, i) => h('li', { class: 'qe-item' },
      h('span', { class: 'qe-item-icon', 'aria-hidden': 'true' }, typeInfo(q.type).icon),
      h('span', { class: 'qe-item-text' }, `${i + 1}. ${describe(q)}`),
      h('button', { class: 'ui-btn ui-btn-blue qe-small', type: 'button', 'aria-label': 'Vraag veranderen',
        onclick: () => showForm(q.type, q, i) }, '✏️'),
      h('button', { class: 'ui-btn ui-btn-red qe-small', type: 'button', 'aria-label': 'Vraag weggooien',
        onclick: () => { list.splice(i, 1); showList(); } }, '🗑️')
    ));

    const addButton = h('button', { class: 'ui-btn ui-btn-green', type: 'button', onclick: showTypes,
      disabled: list.length >= MAX_QUESTIONS }, '➕ Nieuwe vraag');
    const doneButton = h('button', { class: 'ui-btn ui-btn-blue', type: 'button', onclick: () => {
      overlay.close();
      onDone(list);
    } }, '✅ Klaar');

    content.replaceChildren(...[
      h('h1', { class: 'ui-title' }, '❓ Quizdeur'),
      h('p', { class: 'qe-help' },
        'Wie door deze deur loopt, krijgt jouw vragen. Zijn alle antwoorden goed? Dan krijgt de speler een ⭐.'),
      list.length > 0
        ? h('ol', { class: 'qe-list' }, rows)
        : h('p', { class: 'qe-empty' }, 'Er zijn nog geen vragen. Tik op "➕ Nieuwe vraag" om er een te maken!'),
      list.length >= MAX_QUESTIONS ? h('p', { class: 'ui-muted' }, `Meer dan ${MAX_QUESTIONS} vragen kan niet.`) : null,
      h('div', { class: 'ui-row' }, addButton, doneButton)
    ].filter(Boolean));
    focusIfKeyboard(list.length > 0 ? doneButton : addButton);
  };

  const showTypes = () => {
    content.replaceChildren(
      h('h1', { class: 'ui-title' }, 'Wat voor vraag?'),
      h('p', { class: 'qe-help' }, 'Kies wat voor vraag je wilt maken.'),
      h('div', { class: 'qe-types' }, QUESTION_TYPES.map(t =>
        h('button', { class: 'ui-btn qe-type', type: 'button', onclick: () => showForm(t.type, null, -1) },
          h('span', { class: 'qe-type-icon', 'aria-hidden': 'true' }, t.icon),
          h('span', { class: 'qe-type-name' }, t.name),
          h('span', { class: 'qe-type-explain' }, t.explain)))),
      h('div', { class: 'ui-row' },
        h('button', { class: 'ui-btn ui-btn-blue', type: 'button', onclick: showList }, '⬅ Terug'))
    );
  };

  /** @param {Object|null} existing - question to change, or null for a new one */
  const showForm = (type, existing, index) => {
    const info = typeInfo(type);
    const error = h('div', { class: 'ui-error', role: 'alert' });
    const form = h('form', { class: 'ui-stack qe-form', novalidate: true });
    const field = (label, input, help) => h('div', { class: 'ui-field' },
      h('label', { class: 'ui-label', for: input.id }, label), input,
      help ? h('div', { class: 'qe-field-help' }, help) : null);
    const input = (id, props = {}) => {
      const el = h('input', { class: 'ui-input', id, type: 'text', autocomplete: 'off', autocorrect: 'off',
        spellcheck: 'false', ...props });
      keepVisibleOnFocus(el);
      return el;
    };

    let read;   // returns the question, or null after showing what is missing

    if (type === 'multipleChoice') {
      const question = input('qe-question', { maxlength: '200', placeholder: 'Bijvoorbeeld: Hoeveel poten heeft een spin?', value: existing?.question ?? '' });
      let correct = existing ? existing.correctIndex : 0;
      const answers = [0, 1, 2, 3].map(i => input(`qe-answer-${i}`, {
        maxlength: '80', placeholder: i < 2 ? `Antwoord ${i + 1}` : `Antwoord ${i + 1} (mag leeg)`,
        value: existing?.options?.[i] ?? ''
      }));
      const marks = answers.map((_, i) => h('button', { class: 'ui-btn qe-mark', type: 'button',
        'aria-label': `Antwoord ${i + 1} is goed`, onclick: () => { correct = i; paint(); } }));
      const paint = () => marks.forEach((m, i) => {
        m.textContent = i === correct ? '✅' : '⬜';
        m.classList.toggle('is-correct', i === correct);
        m.setAttribute('aria-pressed', String(i === correct));
      });
      paint();
      form.append(
        field('Wat is je vraag?', question),
        h('div', { class: 'ui-field' },
          h('div', { class: 'ui-label' }, 'Schrijf de antwoorden. Tik op het vakje bij het GOEDE antwoord, dan komt er een ✅.'),
          answers.map((a, i) => h('div', { class: 'qe-answer-row' }, marks[i], a)))
      );
      read = () => {
        if (!question.value.trim()) { error.textContent = 'Schrijf eerst je vraag.'; nudge(question); return null; }
        const filled = answers.map(a => a.value.trim());
        if (filled.filter(Boolean).length < 2) { error.textContent = 'Schrijf minstens 2 antwoorden.'; nudge(answers[filled[0] ? 1 : 0]); return null; }
        if (!filled[correct]) { error.textContent = 'Het antwoord met ✅ is nog leeg. Schrijf het goede antwoord daar, of zet het ✅ ergens anders.'; nudge(answers[correct]); return null; }
        // Leave out empty answers and keep track of where the right one ends up
        const options = [];
        let correctIndex = 0;
        filled.forEach((text, i) => {
          if (!text) return;
          if (i === correct) correctIndex = options.length;
          options.push(text);
        });
        return { type, question: question.value.trim(), options, correctIndex };
      };
    } else if (type === 'calculation') {
      const startText = existing ? existing.question.replace(/^Hoeveel is\s*/i, '').replace(/\?$/, '') : '';
      const sum = input('qe-sum', { maxlength: '100', placeholder: 'Bijvoorbeeld: 7 x 8', value: startText });
      const answer = input('qe-answer', { inputmode: 'numeric', maxlength: '12', placeholder: 'Het antwoord',
        value: existing ? String(existing.answer) : '' });
      const note = h('div', { class: 'qe-field-help' });
      let typedAnswer = !!existing;
      const update = () => {
        const solved = solveSum(sum.value);
        if (solved !== null && !typedAnswer) answer.value = String(solved);
        note.textContent = solved !== null ? `🧮 Uitgerekend: ${sum.value.trim()} = ${solved}` : '';
      };
      sum.addEventListener('input', update);
      answer.addEventListener('input', () => { typedAnswer = answer.value.trim() !== ''; });
      update();
      form.append(
        field('Welke som?', sum, 'Gebruik + - x of : . Het antwoord rekent de computer voor je uit.'),
        note,
        field('Wat is het goede antwoord?', answer)
      );
      read = () => {
        const text = sum.value.trim();
        if (!text) { error.textContent = 'Typ eerst een som.'; nudge(sum); return null; }
        const value = Number(answer.value.trim());
        if (!answer.value.trim() || !Number.isInteger(value)) { error.textContent = 'Het antwoord moet een heel getal zijn.'; nudge(answer); return null; }
        // A bare sum becomes "Hoeveel is 7 x 8?"; a question the child wrote out stays as it is
        const question = /[a-z]{3,}/i.test(text.replace(/\bx\b/gi, '')) ? text : `Hoeveel is ${text}?`;
        return { type, question, answer: value };
      };
    } else if (type === 'clock') {
      const hours = h('select', { class: 'ui-input', id: 'qe-hours' },
        Array.from({ length: 12 }, (_, i) => i + 1).map(v => h('option', { value: String(v) }, String(v))));
      const minutes = h('select', { class: 'ui-input', id: 'qe-minutes' },
        Array.from({ length: 12 }, (_, i) => i * 5).map(v => h('option', { value: String(v) }, String(v).padStart(2, '0'))));
      hours.value = String(existing ? (existing.hours % 12 || 12) : 3);
      minutes.value = String(existing ? existing.minutes - (existing.minutes % 5) : 0);
      const preview = h('div', { class: 'qe-clock' });
      const drawClock = () => preview.replaceChildren(
        new ChallengeUI(scene, null).renderClock(Number(hours.value), Number(minutes.value)));
      hours.addEventListener('change', drawClock);
      minutes.addEventListener('change', drawClock);
      drawClock();
      form.append(
        h('p', { class: 'qe-help' }, 'Kies hoe laat het is. Zo ziet de klok er in de quiz uit:'),
        preview,
        h('div', { class: 'qe-time' },
          field('Uur', hours), h('span', { class: 'quiz-time-sep' }, ':'), field('Minuten', minutes))
      );
      read = () => ({ type, hours: Number(hours.value), minutes: Number(minutes.value) });
    } else if (type === 'spelling') {
      let picture = existing ? existing.image : '';
      const pictureButtons = PICTURES.map(p => {
        const src = p.key && scene.textures.exists(p.key) ? scene.textures.getBase64(p.key) : '';
        const button = h('button', { class: 'ui-btn qe-picture', type: 'button', 'aria-label': p.name,
          onclick: () => { picture = p.key; paintPictures(); } },
          src ? h('img', { src, alt: '', draggable: 'false' }) : h('span', { class: 'qe-nopic' }, '🚫'),
          h('span', {}, p.name));
        button.dataset.key = p.key;
        return button;
      });
      const paintPictures = () => pictureButtons.forEach(b => {
        const on = b.dataset.key === picture;
        b.classList.toggle('is-selected', on);
        b.setAttribute('aria-pressed', String(on));
      });
      paintPictures();
      const hint = input('qe-hint', { maxlength: '200', placeholder: 'Bijvoorbeeld: Hoe heet dit dier?', value: existing?.hint ?? '' });
      const answer = input('qe-word', { maxlength: '40', placeholder: 'Bijvoorbeeld: spin', value: existing?.answer ?? '' });
      form.append(
        h('div', { class: 'ui-field' },
          h('div', { class: 'ui-label' }, 'Kies een plaatje (hoeft niet):'),
          h('div', { class: 'qe-pictures' }, pictureButtons)),
        field('Wat staat er bij de vraag?', hint),
        field('Welk woord moet de speler typen?', answer, 'Hoofdletters maken niet uit.')
      );
      read = () => {
        if (!answer.value.trim()) { error.textContent = 'Schrijf het woord dat de speler moet typen.'; nudge(answer); return null; }
        if (!picture && !hint.value.trim()) { error.textContent = 'Kies een plaatje of schrijf een vraag, anders weet de speler niet wat er getypt moet worden.'; nudge(hint); return null; }
        return { type, image: picture, answer: answer.value.trim(), hint: hint.value.trim() };
      };
    }

    const back = h('button', { class: 'ui-btn ui-btn-blue', type: 'button', onclick: showList }, '⬅ Terug');
    const save = h('button', { class: 'ui-btn ui-btn-green', type: 'submit' }, existing ? '💾 Bewaar vraag' : '➕ Vraag toevoegen');
    form.append(error, h('div', { class: 'ui-row' }, back, save));
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const q = read();
      if (!q) return;
      const clean = sanitizeQuestions([q]);
      if (clean.length === 0) { error.textContent = 'Deze vraag is nog niet af.'; return; }
      if (index >= 0) list[index] = clean[0]; else list.push(clean[0]);
      showList();
    });

    content.replaceChildren(
      h('h1', { class: 'ui-title' }, `${info.icon} ${info.name}`),
      form
    );
    const first = form.querySelector('input, select');
    if (first) focusIfKeyboard(first);
  };

  if (list.length === 0) showTypes(); else showList();
  return overlay;
}
