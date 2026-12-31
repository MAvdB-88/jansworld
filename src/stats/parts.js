import { h } from '../ui/dom.js';
import './stats.css';

/** The building blocks of the statistics screen */

export const number = (n) => Math.round(n).toLocaleString('nl-NL');

export const distance = (m) => (m < 1000 ? `${number(m)} m` : `${(m / 1000).toLocaleString('nl-NL', { maximumFractionDigits: m < 100000 ? 1 : 0 })} km`);

/** Time you played: "3 u 12 min" */
export function duration(seconds) {
  const min = Math.floor(seconds / 60);
  return min < 60 ? `${min} min` : `${number(Math.floor(min / 60))} u ${min % 60} min`;
}

/** A best time, kept in tenths of a second: "1:23,4" */
export function raceTime(tenths) {
  const s = Math.floor(tenths / 10);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')},${tenths % 10}`;
}

export const times = (n) => `${number(n)}×`;

export const stars = (n, max = 3) => '⭐'.repeat(n) + '☆'.repeat(max - n);

/** Share in whole percents; 100 only when it is really complete */
export const percent = (part, total) => (part >= total ? 100 : Math.min(99, Math.floor((part / total) * 100)));

export const group = (title, ...children) => h('section', { class: 'st-group' }, h('h2', {}, title), children.flat());

/** Big numbers side by side: [emoji, value, label] */
export const tiles = (...list) => h('div', { class: 'st-tiles' }, list.filter(Boolean).map(([emoji, value, label]) => (
  h('div', { class: 'st-tile' }, h('span', { class: 'st-emoji' }, emoji), h('b', {}, value), h('span', {}, label)))));

/** How much of something you have, out of all there is */
export function meter(emoji, label, part, total) {
  const done = part >= total;
  return h('div', { class: 'st-meter' },
    h('span', { class: 'st-emoji' }, emoji),
    h('span', { class: 'st-label' }, label),
    h('span', { class: 'st-value' }, `${done ? '✅ ' : ''}${number(part)} / ${number(total)}`),
    h('div', { class: 'st-track' }, h('div', { class: 'st-fill', style: `width:${Math.min(100, (part / total) * 100)}%` })));
}

/** A line with something on the right; off: not yours yet */
export const row = (emoji, label, value, { note = '', off = false } = {}) => h('div', { class: `st-row${off ? ' off' : ''}` },
  h('span', { class: 'st-emoji' }, emoji),
  h('span', { class: 'st-label' }, label, note && h('small', {}, note)),
  h('span', { class: 'st-value' }, value));

/** Things you found by name, and how many are still a secret. list: [{ found, text }] */
export function finds(list) {
  const found = list.filter((x) => x.found);
  const left = list.length - found.length;
  return h('div', { class: 'st-chips' },
    found.map((x) => h('span', { class: 'st-chip' }, x.text)),
    left > 0 && h('span', { class: 'st-chip off' }, `❓ nog ${number(left)} te ontdekken`));
}

/** A meter that folds out to show the names */
export const folding = (emoji, label, list) => h('details', { class: 'st-fold' },
  h('summary', {}, meter(emoji, label, list.filter((x) => x.found).length, list.length)),
  finds(list));

export const note = (text) => h('p', { class: 'st-note' }, text);
