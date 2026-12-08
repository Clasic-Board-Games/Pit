import { BOT_BLURB, DECKS, MIN_PLAYERS, TARGETS, TARGET_IDS, ladderFor, maxPlayers, rulesSummary, sanitizeTable, type BotLevel, type DeckId, type TableSettings, type TargetId } from '@bushel/rules';
import { DECK_ART, joinRoom } from './lobby.js';
import { net } from './net.js';
import { $, esc } from './ui.js';

let S: TableSettings = { ...sanitizeTable({ deck: 'modern', players: 5 }), name: '' };
let ranked = true;
let bots: BotLevel | 'mix' = 2;

function render() {
  const decks = Object.keys(DECKS) as DeckId[];
  $('#modeCards').innerHTML = decks.map(k => `<button type="button" class="mode${k === S.deck ? ' on' : ''}" data-deck="${k}" role="radio" aria-checked="${k === S.deck}" style="--mc:${DECK_ART[k]}"><b>${DECKS[k].label}</b><small>${esc(DECKS[k].blurb)}</small><span class="meta">${DECKS[k].bullBear ? 'Bull &amp; Bear on by default' : 'Bull &amp; Bear off by default'} · 3–${DECKS[k].max} traders</span></button>`).join('');
  const lad = ladderFor(S, S.players);
  const f: string[] = [];
  const sizes = Array.from({ length: maxPlayers(S.deck) - MIN_PLAYERS + 1 }, (_, i) => i + MIN_PLAYERS);
  f.push(`<div class="field"><span>Traders at the table</span><div class="seg" id="sizeSeg">${sizes.map(n => `<button type="button" data-n="${n}" class="${S.players === n ? 'on' : ''}">${n}</button>`).join('')}</div></div>`);
  f.push(`<div class="field"><span>Play to</span><div class="seg">${TARGET_IDS.map(t => `<button type="button" data-t="${t}" class="${S.target === t ? 'on' : ''}">${TARGETS[t].label}</button>`).join('')}</div></div>`);
  f.push(`<div class="field"><span>Bull and Bear</span><div class="seg">${[true, false].map(b => `<button type="button" data-bb="${b ? 1 : 0}" class="${S.bullBear === b ? 'on' : ''}">${b ? 'In the deck' : 'Left out'}</button>`).join('')}</div></div>`);
  f.push(`<div class="field"><span>Table type</span><div class="seg">${(['ranked', 'casual'] as const).map(k => `<button type="button" data-rk="${k}" class="${(k === 'ranked') === (ranked && !!lad) ? 'on' : ''}" ${k === 'ranked' && !lad ? 'disabled' : ''}>${k === 'ranked' ? 'Ranked' : 'Casual'}</button>`).join('')}</div></div>`);
  f.push(`<label class="field"><span>Bots fill empty seats</span><select id="setDiff"><option value="mix" ${bots === 'mix' ? 'selected' : ''}>Mixed floor (one of each)</option>${([1, 2, 3, 4] as BotLevel[]).map(l => `<option value="${l}" ${l === bots ? 'selected' : ''}>${BOT_BLURB[l]}</option>`).join('')}</select></label>`);
  f.push(`<label class="field"><span>Table name</span><input id="setName" maxlength="40" value="${esc(S.name)}" placeholder="${esc(DECKS[S.deck].label)} exchange"></label>`);
  $('#form').innerHTML = f.join('');
  const isRanked = ranked && !!lad;
  $('#sumStatus').innerHTML = isRanked
    ? '<span class="tag rk">Ranked · Exchange ladder</span>'
    : `<span class="tag">Casual</span> <span class="note">${!TARGETS[S.target].rankable ? 'Only the 500-point game can be ranked.' : "Wins count, ratings don't move."}</span>`;
  $('#sumList').innerHTML = rulesSummary(S, S.players).map(x => `<li>${esc(x)}</li>`).join('');
}

export function renderPresets() { render(); }

export function initSetup() {
  $('#modeCards').addEventListener('click', e => {
    const b = (e.target as HTMLElement).closest<HTMLElement>('[data-deck]');
    // Switching decks resets the Bull and Bear to that deck's default, and fits the table size.
    if (b) { const deck = b.dataset.deck as DeckId; S = sanitizeTable({ ...S, deck, bullBear: DECKS[deck].bullBear, players: Math.min(S.players, maxPlayers(deck)) }); render(); }
  });
  $('#form').addEventListener('click', e => {
    const t = e.target as HTMLElement;
    const n = t.closest<HTMLElement>('[data-n]'), tg = t.closest<HTMLElement>('[data-t]'), bb = t.closest<HTMLElement>('[data-bb]'), rk = t.closest<HTMLElement>('[data-rk]');
    if (n) S = sanitizeTable({ ...S, players: +n.dataset.n! });
    else if (tg) S = sanitizeTable({ ...S, target: +tg.dataset.t! as TargetId });
    else if (bb) S = sanitizeTable({ ...S, bullBear: bb.dataset.bb === '1' });
    else if (rk) ranked = rk.dataset.rk === 'ranked';
    else return;
    render();
  });
  $('#form').addEventListener('change', e => {
    const t = e.target as HTMLInputElement;
    if (t.id === 'setDiff') bots = t.value === 'mix' ? 'mix' : (+t.value as BotLevel);
  });
  $('#form').addEventListener('input', e => {
    const t = e.target as HTMLInputElement;
    if (t.id === 'setName') S = { ...S, name: t.value.slice(0, 40) };
  });
  $('#create').addEventListener('click', () => {
    const settings = { ...S, name: S.name.trim() || `${DECKS[S.deck].label} exchange`, ranked: ranked && !!ladderFor(S, S.players) };
    void joinRoom(net.createTable(settings, bots));
  });
  render();
}
