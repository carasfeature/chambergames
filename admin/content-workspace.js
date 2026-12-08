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
  renderIdeas();
  renderChecklist();
  renderCalendar();
  status.textContent = '';
}

const ideaPlatforms = { youtube: 'YouTube', twitch: 'Twitch', both: 'YouTube and Twitch' };
const ideaList = find('content-idea-list');
const ideaError = find('content-idea-error');
const ideaForm = find('content-idea-form');
const ideaDialog = find('content-idea-dialog');
const ideaFollow = find('content-idea-follow');
const laneTypes = ['twitch', 'youtube'];
let ideas = [];
let ideaSignature;
let editingIdea;
let ideaNodes = new Map();

function openIdea(idea) {
  editingIdea = idea;
  ideaForm.reset();
  ideaError.hidden = true;
  find('content-idea-heading').textContent = idea ? 'Edit idea' : 'Add idea';
  find('content-idea-text').value = idea?.text || '';
  find('content-idea-subtitle').value = idea?.subtitle || '';
  find('content-idea-platform').value = idea?.platform || '';
  find('content-idea-posting').value = idea?.posting || '';
  ideaFollow.replaceChildren(new Option('None', ''));
  for (const candidate of ideas.filter(item => !item.legacy && item.id !== idea?.id)) {
    // A descendant cannot become its own ancestor.
    const visited = new Set([candidate.id]);
    let cursor = candidate;
    while (cursor.follow && !visited.has(cursor.follow)) {
      visited.add(cursor.follow);
      cursor = ideas.find(item => item.id === cursor.follow) || {};
    }
    if (!idea || !visited.has(idea.id)) ideaFollow.add(new Option(candidate.text.slice(0, 100), candidate.id));
  }
  ideaFollow.value = idea?.follow || '';
  ideaDialog.showModal();
  find('content-idea-text').focus();
}

find('content-idea-add').onclick = () => openIdea();
find('content-idea-cancel').onclick = () => ideaDialog.close();
ideaForm.onsubmit = event => {
  event.preventDefault();
  const text = find('content-idea-text').value.trim();
  if (!text) return;
  const submit = event.submitter;
  submit.disabled = true;
  ideaError.hidden = true;
  const fields = {
    id: editingIdea?.id || crypto.randomUUID(),
    edit: Boolean(editingIdea),
    text,
    subtitle: find('content-idea-subtitle').value.trim(),
    platform: find('content-idea-platform').value,
    follow: ideaFollow.value,
    posting: find('content-idea-posting').value.trim()
  };
  sequence(async () => {
    try {
      await api('idea', fields);
      ideaDialog.close();
      await refresh();
    } catch (error) {
      ideaError.textContent = error.message;
      ideaError.hidden = false;
    } finally {
      submit.disabled = false;
    }
  });
};

function placeIdeas(items) {
  const byId = new Map(items.map(item => [item.id, item]));
  const placed = new Map();
  const visiting = new Set();
  const occupied = { twitch: new Set(), youtube: new Set() };
  function place(idea) {
    if (placed.has(idea.id)) return placed.get(idea.id);
    if (visiting.has(idea.id)) return 0;
    visiting.add(idea.id);
    const parent = byId.get(idea.follow);
    const lanes = idea.platform === 'both' ? laneTypes : [idea.platform];
    let column = parent ? place(parent) + 1 : 0;
    while (lanes.some(lane => occupied[lane].has(column))) column++;
    lanes.forEach(lane => occupied[lane].add(column));
    placed.set(idea.id, column);
    visiting.delete(idea.id);
    return column;
  }
  items.forEach(place);
  return placed;
}

function drawIdeaArrows() {
  const svg = ideaList.querySelector('.idea-arrows');
  const bounds = ideaList.getBoundingClientRect();
  if (!svg || !bounds.width || !bounds.height) return;
  svg.setAttribute('viewBox', '0 0 ' + bounds.width + ' ' + bounds.height);
  svg.replaceChildren();
  for (const idea of ideas) {
    const sources = ideaNodes.get(idea.follow);
    if (!sources) continue;
    for (const target of ideaNodes.get(idea.id) || []) {
      const source = sources.find(node => node.dataset.lane === target.dataset.lane) || sources[0];
      const a = source.getBoundingClientRect();
      const b = target.getBoundingClientRect();
      const path = document.createElementNS(svg.namespaceURI, 'path');
      let points;
      if (source.dataset.lane === target.dataset.lane) {
        const x = a.right - bounds.left, y = a.top + a.height / 2 - bounds.top;
        const end = b.left - bounds.left - 4;
        points = 'M ' + x + ' ' + y + ' H ' + end + ' m -8 -5 l 8 5 -8 5';
      } else {
        const down = b.top > a.top;
        const x = a.left + a.width / 2 - bounds.left;
        const y = (down ? a.bottom : a.top) - bounds.top;
        const endX = b.left + b.width / 2 - bounds.left;
        const endY = (down ? b.top - 4 : b.bottom + 4) - bounds.top;
        const middle = (y + endY) / 2;
        points = 'M ' + x + ' ' + y + ' V ' + middle + ' H ' + endX + ' V ' + endY
          + (down ? ' m -5 -8 l 5 8 5 -8' : ' m -5 8 l 5 -8 5 8');
      }
      path.setAttribute('d', points);
      path.setAttribute('fill', 'none');
      path.setAttribute('stroke', '#909090');
      path.setAttribute('stroke-width', '2');
      path.setAttribute('stroke-linejoin', 'round');
      svg.append(path);
    }
  }
}

function renderIdeas() {
  const next = Object.entries(entries)
    .filter(([key, idea]) => key.startsWith('idea:') && idea && Object.hasOwn(ideaPlatforms, idea.platform))
    .map(([key, idea]) => ({ ...idea, id: key.slice(5) }))
    .sort((a, b) => a.createdAt - b.createdAt || a.id.localeCompare(b.id));
  for (const [key, platform] of [['note', 'twitch'], ['note:youtube', 'youtube']]) {
    const text = entries[key];
    if (typeof text === 'string' && text.trim()) next.unshift({ id: key, text, platform, legacy: true });
  }
  const signature = JSON.stringify(next);
  if (signature === ideaSignature) return;
  ideaSignature = signature;
  ideas = next;
  ideaNodes = new Map();
  const columns = placeIdeas(ideas);
  const columnCount = Math.max(3, ...[...columns.values()].map(column => column + 1));
  ideaList.style.setProperty('--columns', columnCount);
  const lanes = laneTypes.map(type => {
    const lane = document.createElement('section');
    lane.className = 'idea-lane';
    const heading = document.createElement('h3');
    heading.textContent = ideaPlatforms[type];
    lane.append(heading);
    for (const idea of ideas.filter(item => item.platform === type || item.platform === 'both')) {
      const node = document.createElement(idea.legacy ? 'div' : 'button');
      if (!idea.legacy) {
        node.type = 'button';
        node.onclick = () => openIdea(idea);
      }
      node.className = 'idea-node';
      node.dataset.lane = type;
      node.style.setProperty('--column', columns.get(idea.id) + 2);
      const title = document.createElement('strong');
      title.textContent = idea.text;
      node.append(title);
      if (idea.subtitle) {
        const subtitle = document.createElement('small');
        subtitle.textContent = idea.subtitle;
        node.append(subtitle);
      }
      ideaNodes.set(idea.id, [...(ideaNodes.get(idea.id) || []), node]);
      lane.append(node);
    }
    return lane;
  });
  const posting = document.createElement('section');
  posting.className = 'idea-posting';
  const heading = document.createElement('h3');
  heading.textContent = 'Posting times';
  posting.append(heading);
  for (let column = 0; column < columnCount; column++) {
    const labels = [...new Set(ideas.filter(idea => columns.get(idea.id) === column && idea.posting).map(idea => idea.posting))];
    if (!labels.length) continue;
    const label = document.createElement('span');
    label.style.setProperty('--column', column + 2);
    label.textContent = labels.join(' · ');
    posting.append(label);
  }
  const arrows = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  arrows.classList.add('idea-arrows');
  arrows.setAttribute('aria-hidden', 'true');
  ideaList.replaceChildren(...lanes, posting, arrows);
  drawIdeaArrows();
}
new ResizeObserver(drawIdeaArrows).observe(ideaList);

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
