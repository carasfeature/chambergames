const workspace = document.querySelector('#content');
const find = id => document.getElementById(id);
const status = find('team-sync-status');
const checklist = find('team-checklist');
const eventDialog = find('team-event');
let entries = {};
let month = new Date();
let weekView = true;
let lastChecklist;
let lastCalendar;
let requests = Promise.resolve();

async function api(action, fields = {}) {
  const token = sessionStorage.getItem('chamber-admin-token');
  if (!token) throw Error('Sign in to sync the workspace.');
  const response = await fetch('https://chamber-production-counter.swer538.chatgpt.site/api/counter', {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
    body: JSON.stringify({ action: 'team-workspace-' + action, ...fields }),
    signal: AbortSignal.timeout(10000)
  });
  if (response.status === 401) throw Error('Sign in again to sync the workspace.');
  if (!response.ok) throw Error('Workspace unavailable. Please try again.');
  return response.json();
}

function sequence(operation) {
  requests = requests.then(operation).catch(error => { status.textContent = error.message; });
  return requests;
}

function renderChecklist() {
  const tasks = Object.entries(entries).filter(([key]) => key.startsWith('task:'));
  const signature = JSON.stringify(tasks);
  if (signature === lastChecklist) return;
  lastChecklist = signature;
  tasks.sort(([, a], [, b]) => a.createdAt - b.createdAt);
  checklist.replaceChildren(...tasks.map(([key, task]) => {
    const row = document.createElement('li');
    const label = document.createElement('label');
    const check = document.createElement('input');
    const text = document.createElement('span');
    check.type = 'checkbox';
    check.checked = task.done;
    text.textContent = task.text;
    check.addEventListener('change', () => {
      const done = check.checked;
      check.disabled = true;
      sequence(async () => {
        try {
          await api('check', { id: key.slice(5), done });
          await refresh();
        } catch (error) {
          check.checked = task.done;
          throw error;
        } finally {
          check.disabled = false;
        }
      });
    });
    label.append(check, text);
    const remove = document.createElement('button');
    remove.type = 'button';
    remove.className = 'team-task-delete';
    remove.textContent = '×';
    remove.setAttribute('aria-label', 'Delete task: ' + task.text);
    remove.addEventListener('click', () => {
      remove.disabled = true;
      sequence(async () => {
        try {
          await api('delete', { id: key.slice(5) });
          await refresh();
        } finally {
          remove.disabled = false;
        }
      });
    });
    const topic = document.createElement('div');
    topic.className = 'topic-item';
    topic.append(label);
    if (typeof task.link === 'string' && task.link) {
      let url;
      try {
        url = new URL(task.link);
      } catch {
        // Plain text references are displayed as entered.
      }
      if (url && ['http:', 'https:'].includes(url.protocol)) {
        const link = document.createElement('a');
        link.href = url.href;
        link.target = '_blank';
        link.rel = 'noopener noreferrer';
        link.textContent = 'Open link ↗';
        link.setAttribute('aria-label', 'Open link for ' + task.text);
        topic.append(link);
      } else {
        const reference = document.createElement('span');
        reference.className = 'topic-reference';
        reference.textContent = task.link;
        topic.append(reference);
      }
    }
    row.append(topic, remove);
    return row;
  }));
}

const formatMonth = new Intl.DateTimeFormat('en-GB', { month: 'long', year: 'numeric' });
const localZone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
const zoneName = zone => zone.split('/').at(-1).replaceAll('_', ' ');
const eventError = find('team-event-error');

const clockFormat = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short', timeZone: localZone });
function updateLocalClock() {
  find('team-local-clock').textContent = zoneName(localZone) + ' · ' + clockFormat.format(new Date());
}
updateLocalClock();
setInterval(updateLocalClock, 1000);

function wallTime(instant, zone) {
  const format = new Intl.DateTimeFormat('en-GB', {
    timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', hourCycle: 'h23'
  });
  const parts = Object.fromEntries(format.formatToParts(instant).map(({ type, value }) => [type, value]));
  return { date: [parts.year, parts.month, parts.day].join('-'), time: parts.hour + ':' + parts.minute };
}
function eventInstant(date, time, zone) {
  const wall = Date.parse(date + 'T' + time + ':00Z');
  const offsets = new Set([-1, 0, 1].map(day => {
    const sample = wall + day * 86400000;
    const displayed = wallTime(sample, zone);
    return Date.parse(displayed.date + 'T' + displayed.time + ':00Z') - sample;
  }));
  const matches = [...offsets].map(offset => wall - offset).filter(instant => {
    const displayed = wallTime(instant, zone);
    return displayed.date === date && displayed.time === time;
  });
  if (!matches.length) throw Error('That time does not exist in this time zone. Choose another time.');
  if (matches.length > 1) throw Error('That time occurs twice when clocks change. Choose another time or use UTC.');
  return matches[0];
}

// Existing records store timed events as fixed EST wall time.
function calendarEvent(event) {
  if (!event.time) return event;
  const instant = Date.parse(event.date + 'T' + event.time + ':00-05:00');
  return { ...event, ...wallTime(instant, localZone) };
}
const formatWeek = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
function addDays(date, days) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + days, 12);
}
function startOfWeek(date) {
  return addDays(date, -((date.getDay() + 6) % 7));
}
const formatWeekday = new Intl.DateTimeFormat('en-GB', { weekday: 'short' });
const formatDay = new Intl.DateTimeFormat('en-GB', { dateStyle: 'full' });
const dayKey = date => [date.getFullYear(), date.getMonth() + 1, date.getDate()]
  .map(value => String(value).padStart(2, '0')).join('-');

function renderCalendar() {
  const events = Object.entries(entries)
    .filter(([key]) => key.startsWith('event:'))
    .map(([key, event]) => [key, calendarEvent(event)]);
  const today = dayKey(new Date());
  const monday = startOfWeek(month);
  const title = weekView ? formatWeek.formatRange(monday, addDays(monday, 6)) : formatMonth.format(month);
  const signature = JSON.stringify([weekView, title, today, events]);
  if (signature === lastCalendar) return;
  lastCalendar = signature;
  const grid = find('team-days');
  const previousScroll = grid.classList.contains('week-list') === weekView ? grid.scrollTop : 0;
  grid.classList.toggle('week-list', weekView);
  find('team-month').textContent = title;
  const year = month.getFullYear();
  const index = month.getMonth();
  const offset = (new Date(year, index, 1).getDay() + 6) % 7;
  const count = new Date(year, index + 1, 0).getDate();
  const cells = Array.from({ length: weekView ? 7 : Math.ceil((offset + count) / 7) * 7 }, (_, indexInGrid) => {
    const day = indexInGrid - offset + 1;
    if (!weekView && (day < 1 || day > count)) return document.createElement('span');
    const date = weekView ? addDays(monday, indexInGrid) : new Date(year, index, day, 12);
    const key = dayKey(date);
    const cell = document.createElement('div');
    cell.className = 'team-calendar-day';
    const dateLabel = formatDay.format(date);

    if (key === today) cell.setAttribute('aria-current', 'date');
    const number = document.createElement('button');
    number.type = 'button';
    number.className = 'team-day-number';
    number.setAttribute('aria-label', dateLabel + ', add event');
    number.textContent = date.getDate();
    number.dataset.weekday = formatWeekday.format(date);
    cell.append(number);
    for (const [eventKey, event] of events.filter(([, entry]) => entry.date === key).sort(([, a], [, b]) => (a.time || '24:00').localeCompare(b.time || '24:00'))) {
      const chip = document.createElement('button');
      chip.type = 'button';
      chip.className = 'team-event-chip';
      const hour = event.time ? Number(event.time.slice(0, 2)) : null;
      const time = hour === null ? '' : (hour % 12 || 12) + event.time.slice(2) + (hour < 12 ? ' AM · ' : ' PM · ');
      if (time) {
        const timeLine = document.createElement('span');
        timeLine.className = 'team-event-time';
        timeLine.textContent = time.replace(/ · $/, '');
        chip.append(timeLine);
      }
      const titleLine = document.createElement('span');
      titleLine.className = 'team-event-title';
      titleLine.textContent = event.text;
      chip.append(titleLine);
      chip.addEventListener('click', click => {
        click.stopPropagation();
        openEventDetails(eventKey.slice(6), event, dateLabel, time);
      });
      cell.append(chip);
    }
    cell.addEventListener('click', () => {
      find('team-event-date').textContent = dateLabel;
      find('team-event-form').reset();
      find('team-event-day').value = key;
      eventError.hidden = true;
      eventDialog.showModal();
      find('team-event-title').focus();
    });
    return cell;
  });
  grid.replaceChildren(...cells);
  grid.scrollTop = previousScroll;
}

async function refresh() {
  ({ entries } = await api('read'));
  updateIdeaMonths(entries);
  for (const editor of ideaNotes) editor.sync(entries);
  renderChecklist();
  renderCalendar();
  status.textContent = '';
}

const ideaMonthPicker = find('idea-month');
const monthKey = date => dayKey(date).slice(0, 7);
let ideaMonth = monthKey(new Date());
let ideaMonthOptions;
function updateIdeaMonths(records) {
  const today = new Date();
  const months = new Set([ideaMonth, monthKey(today)]);
  for (let offset = -12; offset <= 12; offset++) {
    months.add(monthKey(new Date(today.getFullYear(), today.getMonth() + offset, 1)));
  }
  for (const key of Object.keys(records)) {
    const match = /^monthly-note:(\d{4}-\d{2}):(twitch|youtube)$/.exec(key);
    if (match) months.add(match[1]);
  }
  const options = [...months].filter(Boolean).sort().reverse();
  const signature = options.join(',');
  if (signature === ideaMonthOptions) return;
  ideaMonthOptions = signature;
  ideaMonthPicker.replaceChildren(...options.map(month => {
    const [year, value] = month.split('-').map(Number);
    return new Option(formatMonth.format(new Date(year, value - 1, 1)), month);
  }), new Option('Earlier notes', ''));
  ideaMonthPicker.value = ideaMonth;
}
updateIdeaMonths(entries);

const ideaNotes = [...document.querySelectorAll('.idea-note')].map(panel => {
  const note = panel.querySelector('textarea');
  const noteStatus = panel.querySelector('[role=status]');
  const retryNote = panel.querySelector('button');
  const { channel } = note.dataset;
  const noteKey = month => month ? 'monthly-note:' + month + ':' + channel
    : channel === 'twitch' ? 'note' : 'note:youtube';
  let noteBase = '';
  let noteTimer;
  let noteConflict = false;
  function saveNote(overwrite = false) {
    clearTimeout(noteTimer);
    return sequence(async () => {
      if (note.disabled || note.value === noteBase || (noteConflict && !overwrite)) return;
      const text = note.value;
      const month = ideaMonth;
      const key = noteKey(month);
      noteStatus.textContent = 'Saving…';
      try {
        const previous = overwrite ? (await api('read')).entries[key] ?? '' : noteBase;
        const { saved } = await api('note', { text, previous, channel, month });
        noteConflict = !saved;
        retryNote.hidden = saved;
        if (saved) {
          noteBase = text;
          noteStatus.textContent = 'Saved for everyone';
        } else {
          noteStatus.textContent = 'Someone else edited this note. Your text is still here.';
        }
      } catch (error) {
        noteStatus.textContent = 'Could not save. Your text is still here.';
        retryNote.hidden = false;
        throw error;
      }
    });
  }

  note.addEventListener('input', () => {
    clearTimeout(noteTimer);
    if (noteConflict) return;
    noteStatus.textContent = 'Unsaved changes';
    noteTimer = setTimeout(saveNote, 650);
  });
  note.addEventListener('blur', () => saveNote());
  retryNote.addEventListener('click', () => saveNote(noteConflict));


  function sync(records, reset = false) {
    if (!reset && !note.disabled && note.value !== noteBase) return;
    if (reset) {
      noteConflict = false;
      retryNote.hidden = true;
    }
    noteBase = records[noteKey(ideaMonth)] ?? '';
    if (note.value !== noteBase) note.value = noteBase;
    note.disabled = false;
    noteStatus.textContent = 'Shared with the team';
  }
  return { note, saveNote, sync, dirty: () => !note.disabled && note.value !== noteBase };
});

ideaMonthPicker.onchange = async () => {
  const next = ideaMonthPicker.value;
  ideaMonthPicker.disabled = true;
  for (const editor of ideaNotes) editor.note.readOnly = true;
  try {
    await Promise.all(ideaNotes.map(editor => editor.saveNote()));
    if (ideaNotes.some(editor => editor.dirty())) {
      ideaMonthPicker.value = ideaMonth;
      return;
    }
    await sequence(async () => {
      entries = (await api('read')).entries;
      ideaMonth = next;
      updateIdeaMonths(entries);
      for (const editor of ideaNotes) editor.sync(entries, true);
      renderChecklist();
      renderCalendar();
    });
    ideaMonthPicker.value = ideaMonth;
  } finally {
    ideaMonthPicker.disabled = false;
    for (const editor of ideaNotes) editor.note.readOnly = false;
  }
};

function addEntry(formId, inputId, kind, extra = () => ({})) {
  const form = find(formId);
  const input = find(inputId);
  const submit = form.querySelector('button[type=submit]');
  form.addEventListener('submit', event => {
    event.preventDefault();
    const text = input.value.trim();
    if (!text || submit.disabled) return;
    submit.disabled = true;
    const fields = { id: crypto.randomUUID(), text, ...extra() };
    sequence(async () => {
      try {
        let savedFields = fields;
        let localDate;
        if (kind === 'event') {
          eventError.hidden = true;
          const instant = eventInstant(fields.date, fields.time, localZone);
          savedFields = { ...fields, ...wallTime(instant, 'Etc/GMT+5') };
          localDate = wallTime(instant, localZone).date;
        }
        await api(kind, savedFields);
        form.reset();
        if (kind === 'event') {
          const [year, selectedMonth, selectedDay] = localDate.split('-').map(Number);
          month = new Date(year, selectedMonth - 1, selectedDay, 12);
          eventDialog.close();
        }
        await refresh();
      } catch (error) {
        if (kind !== 'event' || !eventDialog.open) throw error;
        eventError.textContent = error.message;
        eventError.hidden = false;
      } finally {
        submit.disabled = false;
      }
    });
  });
}
addEntry('team-task-form', 'team-task', 'task', () => ({ link: find('team-topic-link').value.trim() }));
const hourInput = find('team-event-hour');
const minuteInput = find('team-event-minute');
const periodInput = find('team-event-period');
for (let hour = 1; hour <= 12; hour++) hourInput.add(new Option(String(hour).padStart(2, '0')));
for (let minute = 0; minute < 60; minute++) minuteInput.add(new Option(String(minute).padStart(2, '0')));
function eventTime24(hour, minute, period) {
  const hours = Number(hour) % 12 + (period === 'PM' ? 12 : 0);
  return String(hours).padStart(2, '0') + ':' + minute;
}
const lengthInput = find('team-event-length');
function lengthLabel(hours) {
  if (hours === 24) return '1 day';
  if (hours === 48 || hours === 72) return hours / 24 + ' days';
  return hours + (hours === 1 ? ' hour' : ' hours');
}
for (const hours of [1, 2, 3, 4, 5, 6, 12, 24, 48, 72]) {
  lengthInput.add(new Option(lengthLabel(hours), String(hours)));
}
addEntry('team-event-form', 'team-event-title', 'event', () => ({
  date: find('team-event-day').value,
  time: eventTime24(hourInput.value, minuteInput.value, periodInput.value),
  durationHours: Number(lengthInput.value)
}));
const details = find('team-event-details');
const detailsClose = find('team-details-close');
const deleteEvent = find('team-event-delete');
const confirmDelete = find('team-delete-confirm');
const confirmation = find('team-delete-confirmation');
const deleteStatus = find('team-delete-status');
let selectedEvent;

function openEventDetails(id, event, dateLabel, timeLabel) {
  selectedEvent = id;
  find('team-details-title').textContent = event.text;
  find('team-details-date').textContent = dateLabel + (timeLabel ? ' · ' + timeLabel.replace(/ · $/, ' · ' + zoneName(localZone)) : '');
  const length = find('team-details-length');
  length.hidden = !Number.isInteger(event.durationHours);
  length.textContent = length.hidden ? '' : lengthLabel(event.durationHours);
  confirmation.textContent = 'Delete “' + event.text + '” for everyone?';
  confirmation.hidden = true;
  deleteStatus.textContent = '';
  confirmDelete.hidden = true;
  deleteEvent.hidden = false;
  detailsClose.textContent = 'Close';
  details.showModal();
}
detailsClose.onclick = () => details.close();
deleteEvent.onclick = () => {
  confirmation.hidden = false;
  deleteEvent.hidden = true;
  confirmDelete.hidden = false;
  detailsClose.textContent = 'Cancel';
  detailsClose.focus();
};
confirmDelete.onclick = () => {
  const id = selectedEvent;
  confirmDelete.disabled = true;
  detailsClose.disabled = true;
  sequence(async () => {
    try {
      await api('delete-event', { id });
      delete entries['event:' + id];
      details.close();
      renderCalendar();
      await refresh();
    } catch (error) {
      deleteStatus.textContent = error.message;
    } finally {
      confirmDelete.disabled = false;
      detailsClose.disabled = false;
    }
  });
};
details.addEventListener('cancel', event => {
  if (confirmDelete.disabled) event.preventDefault();
});

find('team-event-cancel').onclick = () => eventDialog.close();
const viewButton = find('team-view');
const monthArrows = [find('team-prev'), find('team-next')];
viewButton.onclick = () => {
  weekView = !weekView;
  const today = new Date();
  if (weekView && formatMonth.format(month) === formatMonth.format(today)) month = today;
  viewButton.textContent = weekView ? 'Month' : 'Week';
  viewButton.setAttribute('aria-pressed', String(weekView));
  monthArrows[0].setAttribute('aria-label', weekView ? 'Previous week' : 'Previous month');
  monthArrows[1].setAttribute('aria-label', weekView ? 'Next week' : 'Next month');
  renderCalendar();
};
for (const [id, delta] of [['team-prev', -1], ['team-next', 1]]) {
  find(id).onclick = () => {
    month = weekView ? addDays(month, delta * 7) : new Date(month.getFullYear(), month.getMonth() + delta, 1);
    renderCalendar();
  };
}
renderCalendar();
let refreshQueued = false;
function refreshVisible() {
  if (refreshQueued || document.hidden || (workspace.hidden && find('content-ideas').hidden)) return;
  refreshQueued = true;
  sequence(async () => {
    try {
      await refresh();
    } finally {
      refreshQueued = false;
    }
  });
}
refreshVisible();
window.addEventListener('hashchange', refreshVisible);
document.addEventListener('visibilitychange', refreshVisible);
setInterval(refreshVisible, 1000);
