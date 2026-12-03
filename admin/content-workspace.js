const workspace = document.querySelector('#content');
const find = id => document.getElementById(id);
const note = find('team-note');
const noteStatus = find('team-note-status');
const retryNote = find('team-note-retry');
const status = find('team-sync-status');
const checklist = find('team-checklist');
const eventDialog = find('team-event');
let entries = {};
let noteBase = '';
let noteTimer;
let noteConflict = false;
let month = new Date();
let weekView = false;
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
    row.append(label, remove);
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
const formatDay = new Intl.DateTimeFormat('en-GB', { dateStyle: 'full' });
const dayKey = date => [date.getFullYear(), date.getMonth() + 1, date.getDate()]
  .map(value => String(value).padStart(2, '0')).join('-');

function hourLabel(hour) {
  return (hour % 12 || 12) + (hour < 12 ? ' AM' : ' PM');
}
function minuteOfDay(time) {
  const [hour, minute] = time.split(':').map(Number);
  return hour * 60 + minute;
}
function placeWeekEvents(events) {
  let group = [];
  let laneEnds = [];
  function finishGroup() {
    for (const { chip, minute, lane } of group) {
      chip.style.setProperty('--start-hour', minute / 60);
      chip.style.setProperty('--lane', lane);
      chip.style.setProperty('--lane-count', laneEnds.length);
    }
    group = [];
    laneEnds = [];
  }
  for (const { chip, minute } of events) {
    if (laneEnds.length && laneEnds.every(end => end <= minute)) finishGroup();
    const available = laneEnds.findIndex(end => end <= minute);
    const lane = available < 0 ? laneEnds.length : available;
    laneEnds[lane] = minute + 60;
    group.push({ chip, minute, lane });
  }
  finishGroup();
}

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
  const enteringWeek = weekView && !grid.classList.contains('weekly-days');
  const previousScroll = grid.scrollTop;
  grid.classList.toggle('weekly-days', weekView);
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
    const dayHead = document.createElement('div');
    dayHead.className = 'week-day-head';
    (weekView ? dayHead : cell).append(number);
    const timeline = document.createElement('div');
    timeline.className = 'week-timeline';
    const timedChips = [];
    for (const [eventKey, event] of events.filter(([, entry]) => entry.date === key).sort(([, a], [, b]) => (a.time || '').localeCompare(b.time || ''))) {
      const chip = document.createElement('button');
      chip.type = 'button';
      chip.className = 'team-event-chip';
      const hour = event.time ? Number(event.time.slice(0, 2)) : null;
      const time = hour === null ? '' : (hour % 12 || 12) + event.time.slice(2) + (hour < 12 ? ' AM · ' : ' PM · ');
      chip.textContent = time + event.text;
      chip.addEventListener('click', click => {
        click.stopPropagation();
        openEventDetails(eventKey.slice(6), event, dateLabel, time);
      });
      if (weekView && event.time) {
        chip.classList.add('week-event');
        timeline.append(chip);
        timedChips.push({ chip, minute: minuteOfDay(event.time) });
      } else {
        (weekView ? dayHead : cell).append(chip);
      }
    }
    if (weekView) {
      placeWeekEvents(timedChips);
      cell.append(dayHead, timeline);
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
  if (weekView) {
    const hours = document.createElement('div');
    hours.className = 'week-hours';
    hours.setAttribute('aria-hidden', 'true');
    for (let hour = 0; hour < 24; hour++) {
      const label = document.createElement('span');
      label.textContent = hourLabel(hour);
      hours.append(label);
    }
    grid.replaceChildren(hours, ...cells);
    if (enteringWeek) {
      const earliest = events
        .filter(([, event]) => event.time && event.date >= dayKey(monday) && event.date <= dayKey(addDays(monday, 6)))
        .reduce((first, [, event]) => Math.min(first, minuteOfDay(event.time)), 8 * 60);
      grid.scrollTop = Math.floor(earliest / 60) * hours.firstElementChild.offsetHeight;
    } else {
      grid.scrollTop = previousScroll;
    }
  } else {
    grid.replaceChildren(...cells);
    grid.scrollTop = 0;
  }
}

async function refresh() {
  ({ entries } = await api('read'));
  if (note.disabled || note.value === noteBase) {
    noteBase = entries.note ?? '';
    if (note.value !== noteBase) note.value = noteBase;
    note.disabled = false;
    noteStatus.textContent = 'Shared with the team';
  }
  renderChecklist();
  renderCalendar();
  status.textContent = '';
}

function saveNote(overwrite = false) {
  clearTimeout(noteTimer);
  sequence(async () => {
    if (note.value === noteBase || (noteConflict && !overwrite)) return;
    const text = note.value;
    noteStatus.textContent = 'Saving…';
    try {
      const previous = overwrite ? (await api('read')).entries.note ?? '' : noteBase;
      const { saved } = await api('note', { text, previous });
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
        input.value = '';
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
addEntry('team-task-form', 'team-task', 'task');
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
for (const hours of [1, 2, 3, 4, 5, 6, 24, 48, 72]) {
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
function refreshVisible() {
  if (!document.hidden && !workspace.hidden) sequence(refresh);
}
refreshVisible();
window.addEventListener('hashchange', refreshVisible);
document.addEventListener('visibilitychange', refreshVisible);
setInterval(refreshVisible, 15000);
