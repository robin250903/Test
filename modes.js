'use strict';

/*
 * Tagesmodi: Sofia-Modus (die Hälfte reicht) und Urlaub (nichts zählt, Serien auf Eis).
 * Gespeichert in state.modes als { datum: 'low' | 'vacation' }; die Wirkung steckt in Tree (dayScore, isDue).
 */

const MODES_UI = {
  normal: { label: '🙂 Normaler Tag', title: '🙂 Normal', text: 'Alles wie immer.' },
  low: { label: '💞 Sofia-Modus', title: '💞 Sofia-Modus', text: 'Low-Tag: Die Hälfte deiner Gewohnheiten reicht für einen vollen Tag. Serien bleiben, wenn du die Hälfte schaffst.' },
  vacation: { label: '🏖️ Urlaub', title: '🏖️ Urlaub', text: 'Nichts muss sein. Baum, Gießkannen und Serien ruhen – wie ein Streak auf Eis. Ablauf-Meldungen pausieren.' },
};
const MODE_MAX_DAYS = 60;

const modeDialog = $('#mode-dialog');
let modeDraft = 'normal';

const shortDay = (k) => new Intl.DateTimeFormat('de-DE', { day: 'numeric', month: 'short' }).format(parseKey(k));
const nextKey = (k) => keyOf(addDays(parseKey(k), 1));

/** Zusammenhängende Tage mit gleichem Modus als Zeiträume: [{ mode, from, to }] */
function modeRanges() {
  const out = [];
  for (const k of Object.keys(state.modes).sort()) {
    const last = out[out.length - 1];
    if (last && last.mode === state.modes[k] && nextKey(last.to) === k) last.to = k;
    else out.push({ mode: state.modes[k], from: k, to: k });
  }
  return out;
}

const rangeText = (r) => (r.from === r.to ? shortDay(r.from) : `${shortDay(r.from)} – ${shortDay(r.to)}`);

function openModeDialog(k) {
  const mode = Tree.modeOf(k);
  modeDraft = mode || 'normal';
  // Standard: nur dieser Tag. Längere Zeiträume über „Bis“, ganze Zeiträume löschen über die Liste unten.
  $('#mode-from').value = k;
  $('#mode-to').value = k;
  renderModeDialog();
  modeDialog.showModal();
}

function renderModeDialog() {
  $('#mode-pick').innerHTML = Object.entries(MODES_UI).map(([key, m]) => `<button type="button" data-mode="${key}" aria-pressed="${key === modeDraft}" class="${key}">
      <b>${m.title}</b><span>${m.text}</span></button>`).join('');
  const ranges = modeRanges().filter((r) => r.to >= Plan.addDays(todayKey(), -30));
  $('#mode-list').innerHTML = ranges.length
    ? `<div class="section-label">Eingetragen</div>${ranges.map((r) => `<div class="mode-range ${r.mode}">
        <span>${MODES_UI[r.mode].title} · ${esc(rangeText(r))}</span>
        <button type="button" data-mode-del="${r.from}|${r.to}" aria-label="Zeitraum entfernen">×</button></div>`).join('')}`
    : '';
}

$('#mode-pick').addEventListener('click', (e) => {
  const b = e.target.closest('[data-mode]');
  if (!b) return;
  modeDraft = b.dataset.mode;
  renderModeDialog();
});

function setModeRange(from, to, mode) {
  for (let k = from; k <= to; k = nextKey(k)) {
    if (mode === 'normal') delete state.modes[k];
    else state.modes[k] = mode;
  }
}

$('#mode-form').addEventListener('submit', (e) => {
  e.preventDefault();
  let from = $('#mode-from').value;
  let to = $('#mode-to').value || from;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(from)) return toast('Bitte ein Startdatum wählen.');
  if (to < from) [from, to] = [to, from];
  const days = Math.round((parseKey(to) - parseKey(from)) / 864e5) + 1;
  if (days > MODE_MAX_DAYS) return toast(`Höchstens ${MODE_MAX_DAYS} Tage am Stück.`);
  setModeRange(from, to, modeDraft);
  save();
  modeDialog.close();
  render();
  const when = from === to ? (from === todayKey() ? 'heute' : shortDay(from)) : `${shortDay(from)} – ${shortDay(to)}`;
  const past = from < todayKey();
  toast(modeDraft === 'normal'
    ? `Normaler Tag: ${when}${past ? ' – dein Baum wurde neu berechnet' : ''}`
    : `${MODES_UI[modeDraft].title}: ${when}${past ? ' – dein Baum wurde neu berechnet' : ''}`);
});

$('#mode-list').addEventListener('click', (e) => {
  const b = e.target.closest('[data-mode-del]');
  if (!b) return;
  const [from, to] = b.dataset.modeDel.split('|');
  if (!confirm('Diesen Zeitraum entfernen? Die Tage zählen dann wieder normal.')) return;
  setModeRange(from, to, 'normal');
  save();
  renderModeDialog();
  render();
  toast('Entfernt');
});

$('#btn-mode-cancel').addEventListener('click', () => modeDialog.close());
modeDialog.addEventListener('click', (e) => { if (e.target === modeDialog) modeDialog.close(); });

document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-mode-open]');
  if (b) openModeDialog(b.dataset.modeOpen);
});
