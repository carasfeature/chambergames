const endpoint = 'https://car0lyke-krispy-production-calendar.swer538.chatgpt.site/api/calendar';
const categories = { obs: 'OBS', website: 'Website', games: 'Games' };
const element = id => document.getElementById(id);
const panel = document.querySelector('.technical-projects');
const list = element('project-groups');
const status = element('project-status');
const dialog = element('project-dialog');
const form = element('project-form');
const submit = form.querySelector('[type=submit]');
const add = element('project-add');
const nameInput = element('project-name');
const category = element('project-category');
const description = element('project-description');
const errorMessage = element('project-error');

let records = {};
let signature;
let editing;
let reading = false;
let writing = false;
let revision = 0;
add.disabled = true;

async function request(patch) {
  const response = await fetch(endpoint, {
    cache: 'no-store',
    signal: AbortSignal.timeout(10000),
    ...(patch && {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: crypto.randomUUID(), patch })
    })
  });
  if (!response.ok) throw Error('Could not connect to shared Projects.');
  const result = await response.json();
  if (!result.records || typeof result.records !== 'object') throw Error('Could not load shared Projects.');
  return result.records;
}

function openEditor(project) {
  editing = project;
  form.reset();
  errorMessage.hidden = true;
  element('project-dialog-title').textContent = project ? 'Edit project' : 'Add project';
  if (project) {
    nameInput.value = project.name;
    category.value = project.type;
    description.value = project.desc || '';
  }
  dialog.showModal();
  nameInput.focus();
}

function projectRow(project) {
  const row = document.createElement('li');
  const open = document.createElement('button');
  open.type = 'button';
  open.className = 'project-item';
  open.textContent = project.name;
  open.onclick = () => openEditor(project);
  const remove = document.createElement('button');
  remove.type = 'button';
  remove.className = 'project-remove';
  remove.textContent = '×';
  remove.setAttribute('aria-label', 'Delete ' + project.name);
  remove.onclick = async () => {
    if (writing || !confirm('Delete “' + project.name + '” for everyone?')) return;
    remove.disabled = true;
    try {
      await save({ ['custom/' + project.id]: null, ['plan/' + project.id]: null });
    } catch (error) {
      status.textContent = error.message;
    } finally {
      remove.disabled = false;
    }
  };
  row.append(open, remove);
  return row;
}

function render() {
  const projects = Object.entries(records)
    .filter(([key, value]) => key.startsWith('custom/') && value && Object.hasOwn(categories, value.type))
    .map(([key, project]) => ({ ...project, id: key.slice(7) }))
    .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0) || a.name.localeCompare(b.name));
  const next = JSON.stringify(projects);
  if (next === signature) return;
  signature = next;
  list.replaceChildren(...Object.entries(categories).map(([type, label]) => {
    const group = document.createElement('section');
    group.className = 'project-group';
    const heading = document.createElement('h4');
    heading.textContent = label;
    group.append(heading);
    const matches = projects.filter(project => project.type === type);
    if (matches.length) {
      const items = document.createElement('ul');
      items.append(...matches.map(projectRow));
      group.append(items);
    } else {
      const empty = document.createElement('p');
      empty.className = 'project-empty';
      empty.textContent = 'No projects yet.';
      group.append(empty);
    }
    return group;
  }));
}

async function save(patch) {
  if (writing) return;
  writing = true;
  add.disabled = true;
  revision++;
  try {
    records = await request(patch);
    render();
    status.textContent = '';
  } finally {
    writing = false;
    add.disabled = false;
  }
}
form.onsubmit = async event => {
  event.preventDefault();
  const name = nameInput.value.trim();
  if (!name || writing) return;
  submit.disabled = true;
  errorMessage.hidden = true;
  const id = editing?.id || 'custom-' + crypto.randomUUID();
  const project = {
    createdAt: Date.now(), steps: [], ...editing,
    id, name, type: category.value, tag: categories[category.value], desc: description.value.trim()
  };
  try {
    await save({ ['custom/' + id]: project });
    dialog.close();
  } catch (error) {
    errorMessage.textContent = error.message;
    errorMessage.hidden = false;
  } finally {
    submit.disabled = false;
  }
};

add.onclick = () => openEditor();
element('project-cancel').onclick = () => { if (!writing) dialog.close(); };
dialog.addEventListener('cancel', event => { if (writing) event.preventDefault(); });

async function refresh() {
  if (reading || writing || document.hidden || panel.closest('[hidden]')) return;
  reading = true;
  const started = revision;
  try {
    const data = await request();
    if (revision !== started) return;
    records = data;
    render();
    status.textContent = '';
    add.disabled = false;
  } catch {
    status.textContent = 'Projects are reconnecting…';
  } finally {
    reading = false;
  }
}

window.addEventListener('hashchange', refresh);
document.addEventListener('visibilitychange', refresh);
setInterval(refresh, 1000);
void refresh();
