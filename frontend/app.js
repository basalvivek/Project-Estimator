const API = 'http://localhost:8000';

const COST_CENTRES = {
  'Requirements & Design': ['Requirements Gathering', 'Analysis and Integration Design', 'UI/UX Design'],
  'Development': ['Frontend Development', 'Backend Development', 'Database Development', 'Integration Development'],
  'Testing & Quality Checks': ['Frontend Testing', 'Functional Testing', 'Process Flow Testing', 'Performance Testing'],
  'Security': ['Security Assessment'],
  'Infrastructure': ['Cloud Hosting', 'Domain & SSL', 'Cloud Deployment'],
  'Documentation & Training': ['User Training', 'User Manual'],
  'Support': ['Application Maintenance', 'Backup and House Keeping', 'Bug Fixing'],
  'Miscellaneous': []
};

const state = {
  projects: [],
  selectedProjectId: null,
  estimate: null,
  items: [],
  editingItemId: null
};

// ── DOM refs ──────────────────────────────────────────────────────────────────
const $ = id => document.getElementById(id);

const el = {
  projectSelect: $('project-select'),
  btnNewProject: $('btn-new-project'),
  newProjectForm: $('new-project-form'),
  newProjectName: $('new-project-name'),
  btnSaveProject: $('btn-save-project'),
  btnCancelProject: $('btn-cancel-project'),

  personDayCost: $('person-day-cost'),
  startDate: $('start-date'),
  endDate: $('end-date'),
  contingencyPct: $('contingency-pct'),
  vatPct: $('vat-pct'),
  btnSaveEstimate: $('btn-save-estimate'),
  estimateSavedBadge: $('estimate-saved-badge'),

  costCentreSelect: $('cost-centre-select'),
  topicLabel: $('topic-label'),
  topicSelect: $('topic-select'),
  miscLabelLabel: $('misc-label-label'),
  miscLabel: $('misc-label'),
  itemLabel: $('item-label'),
  personDays: $('person-days'),
  lineCostPreview: $('line-cost-preview'),
  btnAddRow: $('btn-add-row'),

  emptyState: $('empty-state'),
  itemsTable: $('items-table'),
  itemsTbody: $('items-tbody'),
  itemsTfoot: $('items-tfoot'),
  reportActions: $('report-actions'),

  cardSummary: $('card-summary'),
  summaryContent: $('summary-content'),

  btnGenerateReport: $('btn-generate-report'),
  btnDownloadPdf: $('btn-download-pdf'),
  btnPrint: $('btn-print'),

  cardReport: $('card-report'),
  reportFrame: $('report-frame'),
  btnPrintReport: $('btn-print-report'),
  btnCloseReport: $('btn-close-report'),

  toast: $('toast')
};

// ── Utilities ─────────────────────────────────────────────────────────────────
function fmt(n) {
  return Number(n).toLocaleString('en-GB', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function showToast(msg, type = 'success') {
  el.toast.textContent = msg;
  el.toast.className = `toast ${type}`;
  el.toast.classList.remove('hidden');
  clearTimeout(el.toast._t);
  el.toast._t = setTimeout(() => el.toast.classList.add('hidden'), 3000);
}

async function apiFetch(path, options = {}) {
  const res = await fetch(API + path, {
    headers: { 'Content-Type': 'application/json' },
    ...options
  });
  if (res.status === 204) return null;
  const data = await res.json();
  if (!res.ok) throw new Error(data.detail || 'API error');
  return data;
}

// ── Projects ──────────────────────────────────────────────────────────────────
async function loadProjects() {
  state.projects = await apiFetch('/api/projects');
  el.projectSelect.innerHTML = '<option value="">— Select a project —</option>';
  state.projects.forEach(p => {
    const opt = document.createElement('option');
    opt.value = p.id;
    opt.textContent = p.name;
    el.projectSelect.appendChild(opt);
  });
  if (state.selectedProjectId) el.projectSelect.value = state.selectedProjectId;
}

el.btnNewProject.addEventListener('click', () => {
  el.newProjectForm.classList.remove('hidden');
  el.newProjectName.focus();
});

el.btnCancelProject.addEventListener('click', () => {
  el.newProjectForm.classList.add('hidden');
  el.newProjectName.value = '';
});

el.btnSaveProject.addEventListener('click', async () => {
  const name = el.newProjectName.value.trim();
  if (!name) return showToast('Enter a project name', 'error');
  try {
    const project = await apiFetch('/api/projects', {
      method: 'POST',
      body: JSON.stringify({ name })
    });
    el.newProjectForm.classList.add('hidden');
    el.newProjectName.value = '';
    await loadProjects();
    el.projectSelect.value = project.id;
    await onProjectSelect(project.id);
    showToast(`Project "${project.name}" created`);
  } catch (e) {
    showToast(e.message, 'error');
  }
});

el.projectSelect.addEventListener('change', () => {
  const id = parseInt(el.projectSelect.value);
  if (id) onProjectSelect(id);
  else resetUI();
});

async function onProjectSelect(projectId) {
  state.selectedProjectId = projectId;
  state.estimate = null;
  state.items = [];
  resetEstimateForm();

  try {
    const estimate = await apiFetch(`/api/estimates?project_id=${projectId}`);
    state.estimate = estimate;
    populateEstimateForm(estimate);
    await loadItems();
  } catch (e) {
    if (e.message.includes('No estimate')) {
      el.emptyState.textContent = 'Save the estimate header to start adding items.';
      el.emptyState.classList.remove('hidden');
      el.itemsTable.classList.add('hidden');
    }
  }
  renderSummary();
}

// ── Estimate Header ───────────────────────────────────────────────────────────
function populateEstimateForm(est) {
  el.personDayCost.value = est.person_day_cost_gbp;
  el.startDate.value = est.start_date || '';
  el.endDate.value = est.end_date || '';
  el.contingencyPct.value = est.contingency_pct;
  el.vatPct.value = est.vat_pct;
  el.estimateSavedBadge.classList.remove('hidden');
}

function resetEstimateForm() {
  el.personDayCost.value = '';
  el.startDate.value = '';
  el.endDate.value = '';
  el.contingencyPct.value = '0';
  el.vatPct.value = '20';
  el.estimateSavedBadge.classList.add('hidden');
}

el.btnSaveEstimate.addEventListener('click', async () => {
  if (!state.selectedProjectId) return showToast('Select a project first', 'error');
  const cost = parseFloat(el.personDayCost.value);
  if (isNaN(cost) || cost < 0) return showToast('Enter a valid person day cost', 'error');

  const payload = {
    person_day_cost_gbp: cost,
    contingency_pct: parseFloat(el.contingencyPct.value) || 0,
    vat_pct: parseFloat(el.vatPct.value) || 0,
    start_date: el.startDate.value || null,
    end_date: el.endDate.value || null
  };

  try {
    let estimate;
    if (state.estimate) {
      estimate = await apiFetch(`/api/estimates/${state.estimate.id}`, {
        method: 'PUT',
        body: JSON.stringify(payload)
      });
    } else {
      estimate = await apiFetch('/api/estimates', {
        method: 'POST',
        body: JSON.stringify({ ...payload, project_id: state.selectedProjectId })
      });
    }
    state.estimate = estimate;
    el.estimateSavedBadge.classList.remove('hidden');
    await loadItems();
    renderSummary();
    showToast('Estimate header saved');
  } catch (e) {
    showToast(e.message, 'error');
  }
});

// ── Items ─────────────────────────────────────────────────────────────────────
async function loadItems() {
  if (!state.estimate) return;
  state.items = await apiFetch(`/api/estimates/${state.estimate.id}/items`);
  renderItems();
}

function renderItems() {
  const items = state.items;
  if (!items.length) {
    el.emptyState.textContent = 'No items yet. Add a line item using the form on the left.';
    el.emptyState.classList.remove('hidden');
    el.itemsTable.classList.add('hidden');
    el.reportActions.classList.add('hidden');
    return;
  }

  el.emptyState.classList.add('hidden');
  el.itemsTable.classList.remove('hidden');
  el.reportActions.classList.remove('hidden');

  const grouped = {};
  items.forEach(item => {
    if (!grouped[item.cost_centre]) grouped[item.cost_centre] = [];
    grouped[item.cost_centre].push(item);
  });

  const rate = state.estimate ? parseFloat(state.estimate.person_day_cost_gbp) : 0;

  let html = '';
  Object.keys(COST_CENTRES).filter(cc => grouped[cc]).forEach(cc => {
    const ccItems = grouped[cc];
    const ccDays = ccItems.reduce((s, i) => s + parseFloat(i.person_days), 0);
    const ccCost = ccItems.reduce((s, i) => s + parseFloat(i.person_days) * rate, 0);

    html += `<tr class="cc-group-header"><td colspan="6">${escHtml(cc)}</td></tr>`;
    ccItems.forEach(item => {
      html += item.id === state.editingItemId
        ? renderEditRow(item, rate)
        : renderDisplayRow(item, rate);
    });
    html += `<tr class="cc-subtotal-row">
      <td></td><td colspan="2">Subtotal</td>
      <td class="right">${ccDays.toFixed(1)}</td>
      <td class="right">£ ${fmt(ccCost)}</td>
      <td></td>
    </tr>`;
  });

  el.itemsTbody.innerHTML = html;

  el.itemsTbody.querySelectorAll('.btn-danger').forEach(btn =>
    btn.addEventListener('click', () => deleteItem(parseInt(btn.dataset.id)))
  );
  el.itemsTbody.querySelectorAll('.btn-edit').forEach(btn =>
    btn.addEventListener('click', () => {
      state.editingItemId = parseInt(btn.dataset.id);
      renderItems();
    })
  );
  el.itemsTbody.querySelectorAll('.btn-save-edit').forEach(btn =>
    btn.addEventListener('click', () => saveEdit(parseInt(btn.dataset.id)))
  );
  el.itemsTbody.querySelectorAll('.btn-cancel-edit').forEach(btn =>
    btn.addEventListener('click', () => {
      state.editingItemId = null;
      renderItems();
    })
  );
  el.itemsTbody.querySelectorAll('.edit-cc-select').forEach(sel =>
    sel.addEventListener('change', () => {
      const topicSel = sel.closest('tr').querySelector('.edit-topic-select');
      const topics = sel.value === 'Miscellaneous' ? ['Miscellaneous'] : (COST_CENTRES[sel.value] || []);
      topicSel.innerHTML = topics.map(t => `<option value="${escHtml(t)}">${escHtml(t)}</option>`).join('');
    })
  );
  el.itemsTbody.querySelectorAll('.edit-days-input').forEach(inp =>
    inp.addEventListener('input', () => {
      const cell = inp.closest('tr').querySelector('.edit-cost-cell');
      cell.textContent = `£ ${fmt((parseFloat(inp.value) || 0) * rate)}`;
    })
  );

  renderSummary();
}

function renderDisplayRow(item, rate) {
  const lc = parseFloat(item.person_days) * rate;
  return `<tr>
    <td></td>
    <td>${escHtml(item.topic)}</td>
    <td>${escHtml(item.label || '')}</td>
    <td class="right">${parseFloat(item.person_days).toFixed(1)}</td>
    <td class="right">£ ${fmt(lc)}</td>
    <td class="actions-cell">
      <button class="btn-edit" data-id="${item.id}">✏ Edit</button>
      <button class="btn-danger" data-id="${item.id}">🗑 Delete</button>
    </td>
  </tr>`;
}

function renderEditRow(item, rate) {
  const lc = parseFloat(item.person_days) * rate;
  const ccOpts = Object.keys(COST_CENTRES).map(cc =>
    `<option value="${escHtml(cc)}"${cc === item.cost_centre ? ' selected' : ''}>${escHtml(cc)}</option>`
  ).join('');
  const topics = item.cost_centre === 'Miscellaneous' ? ['Miscellaneous'] : (COST_CENTRES[item.cost_centre] || []);
  const topicOpts = topics.map(t =>
    `<option value="${escHtml(t)}"${t === item.topic ? ' selected' : ''}>${escHtml(t)}</option>`
  ).join('');
  return `<tr class="edit-row">
    <td><select class="edit-cc-select">${ccOpts}</select></td>
    <td><select class="edit-topic-select">${topicOpts}</select></td>
    <td><input type="text" class="edit-label-input" value="${escHtml(item.label || '')}" placeholder="Label (optional)"></td>
    <td><input type="number" class="edit-days-input" value="${parseFloat(item.person_days).toFixed(1)}" min="0" step="0.5"></td>
    <td class="right edit-cost-cell">£ ${fmt(lc)}</td>
    <td class="actions-cell">
      <button class="btn-save-edit" data-id="${item.id}" title="Save">✓</button>
      <button class="btn-cancel-edit" title="Cancel">✕</button>
    </td>
  </tr>`;
}

async function saveEdit(itemId) {
  if (!state.estimate) return;
  const row = el.itemsTbody.querySelector('tr.edit-row');
  if (!row) return;

  const cost_centre = row.querySelector('.edit-cc-select').value;
  const topic = row.querySelector('.edit-topic-select').value;
  const label = row.querySelector('.edit-label-input').value.trim() || null;
  const person_days = parseFloat(row.querySelector('.edit-days-input').value);

  if (!person_days || person_days <= 0) return showToast('Enter valid person days', 'error');

  try {
    await apiFetch(`/api/estimates/${state.estimate.id}/items/${itemId}`, {
      method: 'PUT',
      body: JSON.stringify({ cost_centre, topic, label, person_days })
    });
    state.editingItemId = null;
    await loadItems();
    showToast('Item updated');
  } catch (e) {
    showToast(e.message, 'error');
  }
}

function escHtml(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

async function deleteItem(itemId) {
  if (!state.estimate) return;
  const item = state.items.find(i => i.id === itemId);
  const desc = item ? `${item.topic}${item.label ? ' — ' + item.label : ''} (${parseFloat(item.person_days).toFixed(1)} days)` : 'this row';
  if (!confirm(`Delete row:\n"${desc}"\n\nThis cannot be undone.`)) return;
  try {
    await apiFetch(`/api/estimates/${state.estimate.id}/items/${itemId}`, { method: 'DELETE' });
    await loadItems();
    renderSummary();
    showToast('Item removed');
  } catch (e) {
    showToast(e.message, 'error');
  }
}

// ── Add Item Form ─────────────────────────────────────────────────────────────
function initCostCentreDropdown() {
  el.costCentreSelect.innerHTML = Object.keys(COST_CENTRES)
    .map(cc => `<option value="${cc}">${cc}</option>`)
    .join('');
  updateTopicDropdown();
}

function updateTopicDropdown() {
  const cc = el.costCentreSelect.value;
  const topics = COST_CENTRES[cc] || [];
  const isMisc = cc === 'Miscellaneous';

  el.topicLabel.classList.toggle('hidden', isMisc);
  el.topicSelect.classList.toggle('hidden', isMisc);
  el.miscLabelLabel.classList.toggle('hidden', !isMisc);
  el.miscLabel.classList.toggle('hidden', !isMisc);

  el.topicSelect.innerHTML = topics.map(t => `<option value="${t}">${t}</option>`).join('');
  updateLineCostPreview();
}

el.costCentreSelect.addEventListener('change', updateTopicDropdown);

function updateLineCostPreview() {
  const days = parseFloat(el.personDays.value) || 0;
  const rate = state.estimate ? parseFloat(state.estimate.person_day_cost_gbp) : 0;
  el.lineCostPreview.textContent = fmt(days * rate);
}

el.personDays.addEventListener('input', updateLineCostPreview);
el.personDayCost.addEventListener('input', updateLineCostPreview);

el.btnAddRow.addEventListener('click', async () => {
  if (!state.estimate) return showToast('Save the estimate header first', 'error');

  const cc = el.costCentreSelect.value;
  const isMisc = cc === 'Miscellaneous';
  const topic = isMisc ? (el.miscLabel.value.trim() || null) : el.topicSelect.value;
  if (isMisc && !topic) return showToast('Enter a label for Miscellaneous item', 'error');

  const days = parseFloat(el.personDays.value);
  if (!days || days <= 0) return showToast('Enter a valid number of person days', 'error');

  const payload = {
    cost_centre: cc,
    topic: isMisc ? 'Miscellaneous' : topic,
    label: isMisc ? topic : (el.itemLabel.value.trim() || null),
    person_days: days
  };

  try {
    await apiFetch(`/api/estimates/${state.estimate.id}/items`, {
      method: 'POST',
      body: JSON.stringify(payload)
    });
    el.personDays.value = '';
    el.itemLabel.value = '';
    if (isMisc) el.miscLabel.value = '';
    updateLineCostPreview();
    await loadItems();
    showToast('Row added');
  } catch (e) {
    showToast(e.message, 'error');
  }
});

// ── Summary ───────────────────────────────────────────────────────────────────
function renderSummary() {
  if (!state.estimate || !state.items.length) {
    el.cardSummary.classList.add('hidden');
    return;
  }

  const rate = parseFloat(state.estimate.person_day_cost_gbp) || 0;
  const contingencyPct = parseFloat(state.estimate.contingency_pct) || 0;
  const vatPct = parseFloat(state.estimate.vat_pct) || 0;

  const totalDays = state.items.reduce((s, i) => s + parseFloat(i.person_days), 0);
  const baseTotal = state.items.reduce((s, i) => s + parseFloat(i.person_days) * rate, 0);
  const contingencyAmt = baseTotal * (contingencyPct / 100);
  const subtotalAfterContingency = baseTotal + contingencyAmt;
  const vatAmt = subtotalAfterContingency * (vatPct / 100);
  const grandTotal = subtotalAfterContingency + vatAmt;

  el.summaryContent.innerHTML = `
    <div class="summary-grid">
      <span class="label">Total Person Days</span>
      <span class="value">${totalDays.toFixed(1)} days</span>
      <div class="divider"></div>
      <span class="label">Base Total</span>
      <span class="value">£ ${fmt(baseTotal)}</span>
      <span class="label">Contingency (${contingencyPct}%)</span>
      <span class="value">£ ${fmt(contingencyAmt)}</span>
      <span class="label">Subtotal after Contingency</span>
      <span class="value">£ ${fmt(subtotalAfterContingency)}</span>
      <span class="label">VAT (${vatPct}%)</span>
      <span class="value">£ ${fmt(vatAmt)}</span>
      <div class="divider"></div>
      <span class="label grand">Grand Total</span>
      <span class="value grand">£ ${fmt(grandTotal)}</span>
    </div>`;
  el.cardSummary.classList.remove('hidden');
}

// ── Reports ───────────────────────────────────────────────────────────────────
el.btnGenerateReport.addEventListener('click', () => {
  if (!state.estimate) return;
  el.reportFrame.src = `${API}/api/estimates/${state.estimate.id}/report/html`;
  el.cardReport.classList.remove('hidden');
  el.cardReport.scrollIntoView({ behavior: 'smooth' });
});

el.btnDownloadPdf.addEventListener('click', () => {
  if (!state.estimate) return;
  window.location.href = `${API}/api/estimates/${state.estimate.id}/report/pdf`;
});

el.btnPrint.addEventListener('click', () => {
  if (!state.estimate) return;
  window.open(`${API}/api/estimates/${state.estimate.id}/report/print`, '_blank');
});

el.btnPrintReport.addEventListener('click', () => {
  if (!state.estimate) return;
  window.open(`${API}/api/estimates/${state.estimate.id}/report/print`, '_blank');
});

el.btnCloseReport.addEventListener('click', () => {
  el.cardReport.classList.add('hidden');
  el.reportFrame.src = '';
});

// ── Reset ─────────────────────────────────────────────────────────────────────
function resetUI() {
  state.selectedProjectId = null;
  state.estimate = null;
  state.items = [];
  resetEstimateForm();
  el.itemsTbody.innerHTML = '';
  el.itemsTable.classList.add('hidden');
  el.emptyState.textContent = 'Select a project and save the estimate header to start adding items.';
  el.emptyState.classList.remove('hidden');
  el.reportActions.classList.add('hidden');
  el.cardSummary.classList.add('hidden');
  el.cardReport.classList.add('hidden');
  updateLineCostPreview();
}

// ── Init ──────────────────────────────────────────────────────────────────────
initCostCentreDropdown();
loadProjects().catch(e => showToast('Could not connect to API. Is the server running?', 'error'));
