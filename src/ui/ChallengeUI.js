import { h, openOverlay, focusIfKeyboard, keepVisibleOnFocus, nudge } from './dom.js';

const SVG_NS = 'http://www.w3.org/2000/svg';

/**
 * UI voor quiz uitdagingen.
 *
 * Een HTML-overlay boven het spel: leesbare tekst, grote knoppen en invoervelden die op een
 * telefoon zichtbaar blijven als het toetsenbord opent.
 */
export class ChallengeUI {
  constructor(scene, challenge) {
    this.scene = scene;
    this.challenge = challenge;
    this.overlay = null;
    this.content = null;
    this.busy = false;          // true terwijl een antwoord wordt verwerkt (geen dubbele invoer)
    this.pendingTimer = null;   // feedback timer, geannuleerd bij sluiten
  }

  create() {
    this.overlay = openOverlay(this.scene, { cardClass: 'quiz-card', label: 'Quiz' });

    const closeButton = h('button', {
      class: 'ui-btn ui-btn-red ui-close',
      type: 'button',
      'aria-label': 'Quiz sluiten',
      onclick: () => this.challenge.cancel()
    }, '✕');

    this.content = h('div', { class: 'quiz-content' });
    this.overlay.card.append(closeButton, this.content);
  }

  showQuestion(question, questionNum, totalQuestions, prefix = '') {
    this.busy = false;

    const progress = h('p', { class: prefix ? 'quiz-progress retry' : 'quiz-progress' },
      `${prefix}Vraag ${questionNum} van ${totalQuestions}`);

    const renderData = question.getRenderData();
    const media = renderData ? this.renderMedia(renderData) : null;

    const main = h('div', { class: 'quiz-main' },
      h('p', { class: 'quiz-prompt' }, question.getPrompt()));

    const inputType = question.getInputType();
    if (inputType === 'buttons') {
      main.append(this.renderButtons(question.getOptions()));
    } else if (inputType === 'time') {
      main.append(this.renderTimeInput());
    } else {
      main.append(this.renderTextInput(question));
    }

    const body = h('div', { class: media ? 'quiz-body has-media' : 'quiz-body' }, media, main);
    this.content.replaceChildren(progress, body);
    this.overlay.root.scrollTop = 0;
  }

  submit(answer) {
    if (this.busy) return;
    this.busy = true;
    this.challenge.submitAnswer(answer);
  }

  renderButtons(options) {
    const buttons = options.map((option, index) => h('button', {
      class: 'ui-btn',
      type: 'button',
      onclick: () => this.submit(index)
    }, option));
    return h('div', { class: 'quiz-options' }, buttons);
  }

  renderTextInput(question) {
    const input = h('input', {
      class: 'ui-input',
      type: 'text',
      placeholder: question.getPlaceholder ? question.getPlaceholder() : '',
      inputmode: question.getInputMode ? question.getInputMode() : 'text',
      // Geen autocorrectie: dat zou spellingvragen voorzeggen
      autocomplete: 'off',
      autocorrect: 'off',
      autocapitalize: 'off',
      spellcheck: 'false',
      enterkeyhint: 'done',
      'aria-label': 'Antwoord'
    });
    keepVisibleOnFocus(input);
    focusIfKeyboard(input);

    return h('form', {
      class: 'quiz-answer',
      onsubmit: (e) => {
        e.preventDefault();
        if (!input.value.trim()) { nudge(input); return; }
        this.submit(input.value);
      }
    }, input, h('button', { class: 'ui-btn ui-btn-green', type: 'submit' }, 'Bevestig'));
  }

  /**
   * Twee cijfervelden (uren : minuten), zodat telefoons het cijfertoetsenbord tonen.
   * Het antwoord wordt doorgegeven als "U:MM".
   */
  renderTimeInput() {
    const field = (placeholder, label, enterkeyhint) => h('input', {
      class: 'ui-input',
      type: 'text',
      inputmode: 'numeric',
      maxlength: '2',
      placeholder,
      autocomplete: 'off',
      enterkeyhint,
      'aria-label': label
    });
    const hours = field('UU', 'Uren', 'next');
    const minutes = field('MM', 'Minuten', 'done');

    hours.addEventListener('input', () => {
      hours.value = hours.value.replace(/\D/g, '');
      // Door naar de minuten zodra het uur niet langer kan worden (bijv. "14" of "7")
      if (hours.value.length === 2 || (hours.value.length === 1 && Number(hours.value) > 2)) {
        minutes.focus();
      }
    });
    hours.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && !minutes.value) {
        e.preventDefault();
        minutes.focus();
      }
    });
    minutes.addEventListener('input', () => {
      minutes.value = minutes.value.replace(/\D/g, '');
    });
    minutes.addEventListener('keydown', (e) => {
      if (e.key === 'Backspace' && !minutes.value) hours.focus();
    });
    keepVisibleOnFocus(hours);
    keepVisibleOnFocus(minutes);
    focusIfKeyboard(hours);

    return h('form', {
      class: 'quiz-answer',
      onsubmit: (e) => {
        e.preventDefault();
        if (!hours.value) { nudge(hours); return; }
        if (!minutes.value) { nudge(minutes); return; }
        this.submit(`${Number(hours.value)}:${minutes.value.padStart(2, '0')}`);
      }
    },
    h('div', { class: 'quiz-time' }, hours, h('span', { class: 'quiz-time-sep' }, ':'), minutes),
    h('button', { class: 'ui-btn ui-btn-green', type: 'submit' }, 'Bevestig'));
  }

  renderMedia(renderData) {
    let element = null;
    if (renderData.type === 'clock') {
      element = this.renderClock(renderData.hours, renderData.minutes);
    } else if (renderData.type === 'image') {
      element = this.renderImage(renderData.image);
    }
    return element ? h('div', { class: 'quiz-media' }, element) : null;
  }

  renderClock(hours, minutes) {
    const radius = 70;
    const svg = document.createElementNS(SVG_NS, 'svg');
    svg.setAttribute('viewBox', '-76 -76 152 152');
    svg.setAttribute('role', 'img');
    svg.setAttribute('aria-label', 'Klok');

    const add = (tag, attrs) => {
      const el = document.createElementNS(SVG_NS, tag);
      for (const [key, value] of Object.entries(attrs)) el.setAttribute(key, value);
      svg.appendChild(el);
      return el;
    };
    const line = (angle, from, to, width) => add('line', {
      x1: Math.cos(angle) * from, y1: Math.sin(angle) * from,
      x2: Math.cos(angle) * to, y2: Math.sin(angle) * to,
      stroke: '#333333', 'stroke-width': width, 'stroke-linecap': 'round'
    });

    // Wijzerplaat met rand
    add('circle', { r: radius + 3, fill: '#333333' });
    add('circle', { r: radius, fill: '#ffffff' });

    // Uur markeringen
    for (let i = 0; i < 12; i++) {
      const angle = (i * 30 - 90) * Math.PI / 180;
      const isQuarter = i % 3 === 0;
      line(angle, isQuarter ? radius - 15 : radius - 10, radius - 5, isQuarter ? 3 : 1);
    }

    // Urenwijzer met bolletje
    const hourAngle = ((hours % 12) * 30 + minutes * 0.5 - 90) * Math.PI / 180;
    const hourLength = radius * 0.5;
    line(hourAngle, 0, hourLength, 4);
    add('circle', { cx: Math.cos(hourAngle) * hourLength, cy: Math.sin(hourAngle) * hourLength, r: 6, fill: '#333333' });

    // Minutenwijzer met bolletje
    const minuteAngle = (minutes * 6 - 90) * Math.PI / 180;
    const minuteLength = radius * 0.75;
    line(minuteAngle, 0, minuteLength, 2);
    add('circle', { cx: Math.cos(minuteAngle) * minuteLength, cy: Math.sin(minuteAngle) * minuteLength, r: 4, fill: '#333333' });

    // Centrum punt
    add('circle', { r: 5, fill: '#333333' });
    return svg;
  }

  renderImage(imageKey) {
    // Phaser laadt afbeeldingen via blob-URL's die na het laden vervallen: kopieer de texture
    const src = imageKey && this.scene.textures.exists(imageKey)
      ? this.scene.textures.getBase64(imageKey)
      : '';
    if (src) {
      return h('img', { src, alt: 'Afbeelding', draggable: 'false' });
    }
    // Fallback: placeholder als de afbeelding niet bestaat
    return h('div', { class: 'quiz-placeholder', 'aria-hidden': 'true' }, '🖼️');
  }

  showFeedback(isCorrect, callback) {
    this.busy = true;
    // Blokkeer invoer (en sluit het schermtoetsenbord) tijdens de feedback
    this.content.inert = true;

    const feedback = h('div', { class: isCorrect ? 'quiz-feedback good' : 'quiz-feedback bad', role: 'status' },
      h('span', {}, isCorrect ? '✓ Goed!' : '✗ Fout!'));
    this.overlay.card.append(feedback);

    // Na korte delay, ga verder
    this.pendingTimer = this.scene.time.delayedCall(1000, () => {
      this.pendingTimer = null;
      feedback.remove();
      this.content.inert = false;
      callback();
    });
  }

  showResults(correct, total, passed, callback) {
    this.showMessage({
      title: passed ? '🎉 Gefeliciteerd!' : '😢 Helaas...',
      titleColor: passed ? '#44ff44' : '#ff4444',
      lines: [
        `Je had ${correct} van de ${total} vragen goed.`,
        passed ? 'Je hebt de uitdaging gehaald!' : 'Probeer het later nog eens.'
      ],
      buttonText: 'Sluiten',
      buttonClass: 'ui-btn',
      callback
    });
  }

  /**
   * Toon bericht dat er vragen opnieuw moeten worden geprobeerd
   */
  showRetryMessage(incorrectCount, callback) {
    this.showMessage({
      title: '🔄 Herkansing',
      titleColor: '#ffaa44',
      lines: [
        `Je hebt ${incorrectCount} ${incorrectCount === 1 ? 'vraag' : 'vragen'} fout beantwoord.`,
        'Probeer deze opnieuw!'
      ],
      buttonText: 'Doorgaan',
      buttonClass: 'ui-btn ui-btn-green',
      callback
    });
  }

  showMessage({ title, titleColor, lines, buttonText, buttonClass, callback }) {
    this.busy = false;
    const button = h('button', {
      class: buttonClass,
      type: 'button',
      onclick: () => {
        button.disabled = true;  // voorkom dubbel klikken
        callback();
      }
    }, buttonText);

    this.content.replaceChildren(
      h('h2', { class: 'ui-heading', style: `color:${titleColor};margin-top:0.6em` }, title),
      ...lines.map((line, i) => h('p', { class: i === 0 ? '' : 'ui-muted', style: 'margin:0 0 0.5em' }, line)),
      h('div', { class: 'ui-row', style: 'margin-top:0.8em' }, button)
    );
    this.overlay.root.scrollTop = 0;
    focusIfKeyboard(button);
  }

  destroy() {
    if (this.pendingTimer) {
      this.pendingTimer.remove(false);
      this.pendingTimer = null;
    }
    if (this.overlay) {
      this.overlay.close();
      this.overlay = null;
    }
    this.content = null;
  }
}
