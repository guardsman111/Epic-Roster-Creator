const STATE_KEY = 'epicUkRosterV1';
let formationData, unitData, activeVersion;
let roster = { name: 'Necron Detachment', version: 'og', armySize: 1500, formations: [] };

const $ = (s) => document.querySelector(s);
const escapeHtml = (v) => String(v ?? '').replace(/[&<>'"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;',"'":'&#39;','"':'&quot;'}[c]));

const CODEX_CATALOGS = {
  biel_tan: {
    name: 'Biel-Tan Craftworld Eldar (Epic UK)',
    formations: 'data/biel_tan_formations_versions.json',
    units: 'data/biel_tan_units_versions.json'
  },
  black_legion: {
    name: 'Black Legion (Epic UK)',
    formations: 'data/black_legion_formations_versions.json',
    units: 'data/black_legion_units_versions.json'
  },
  codex_astartes: {
    name: 'Codex Astartes (Epic UK)',
    formations: 'data/codex_astartes_formations_versions.json',
    units: 'data/codex_astartes_units_versions.json'
  },
  necrons: {
    name: 'Necrons (Epic UK)',
    formations: 'data/necron_formations_versions.json',
    units: 'data/necron_units_versions.json'
  },
  steel_legion: {
    name: 'Imperial Guard - Steel Legion (Epic UK)',
    formations: 'data/steel_legion_formations_versions.json',
    units: 'data/steel_legion_units_versions.json'
  },
  tau: {
    name: 'Tau Third Phase Expansion (Epic UK)',
    formations: 'data/tau_formations_versions.json',
    units: 'data/tau_units_versions.json'
  },
  tyranids: {
    name: 'Tyranids (Epic UK)',
    formations: 'data/tyranids_formations_versions.json',
    units: 'data/tyranids_units_versions.json'
  },
  war_horde: {
    name: "Ghazgkhull Mag Uruk Thraka's War Horde (Epic UK)",
    formations: 'data/war_horde_formations_versions.json',
    units: 'data/war_horde_units_versions.json'
  }
};
let activeCodex = 'necrons';

async function loadCatalog() {
  const restored = localStorage.getItem(STATE_KEY);
  if (restored) {
    try { roster = JSON.parse(restored); } catch (_) {}
  }
  setupCodexSelect();
  await loadCodex(activeCodex);
  $('#armyName').value = roster.name;
  $('#armySize').value = String(roster.armySize);
  renderCatalog();
  renderRoster();
}

function setupCodexSelect() {
  const codexSelect = $('#codexSelect');
  codexSelect.innerHTML = Object.entries(CODEX_CATALOGS)
    .map(([key, codex]) => `<option value="${escapeHtml(key)}">${escapeHtml(codex.name)}</option>`).join('');
  codexSelect.value = activeCodex;
  codexSelect.onchange = async () => {
    activeCodex = codexSelect.value;
    await loadCodex(activeCodex);
    renderCatalog();
    renderRoster();
    saveState();
  };
}

async function loadCodex(codexId) {
  const catalog = CODEX_CATALOGS[codexId];
  if (!catalog) return;
  const [formations, units] = await Promise.all([
    fetch(catalog.formations).then(r => r.json()),
    fetch(catalog.units).then(r => r.json())
  ]);
  formationData = formations;
  unitData = units;
  setupVersionSelect();
}

function setupVersionSelect() {
  const select = $('#codexVersion');
  select.innerHTML = Object.entries(formationData.versions)
    .map(([key, value]) => `<option value="${escapeHtml(key)}">${escapeHtml(value.label)}</option>`).join('');
  activeVersion = formationData.versions[roster.version] ? roster.version : Object.keys(formationData.versions)[0];
  roster.version = activeVersion;
  select.value = activeVersion;
  select.onchange = () => {
    roster.version = select.value;
    activeVersion = select.value;
    renderCatalog();
    renderRoster();
    saveState();
  };
}

function getFormationVersion() { return formationData.versions[activeVersion]; }
function getUnitVersion() { return unitData.versions[activeVersion]; }

function renderCatalog() {
  const version = getFormationVersion();
  const query = $('#formationSearch').value.trim().toLowerCase();
  let count = 0;
  let html = '';
  for (const [categoryId, category] of Object.entries(version.categories || {})) {
    const formations = (category.formations || []).filter(f => f.name.toLowerCase().includes(query));
    if (!formations.length) continue;
    count += formations.length;
    html += `<h3 class="catalog-category">${escapeHtml(category.name)}</h3>`;
    formations.forEach(f => {
      html += `<article class="formation-card">
        <div class="formation-main"><h3>${escapeHtml(f.name)}</h3><div class="formation-meta">${baseUnitSummary(f)} · ${escapeHtml(String(f.points_cost))} pts</div></div>
        <div class="formation-actions">
          <button class="icon-btn" data-eye="${escapeHtml(f.id)}" aria-label="View ${escapeHtml(f.name)}">◉</button>
          <button class="add-btn" data-add="${escapeHtml(f.id)}">＋ Add</button>
        </div></article>`;
    });
  }
  $('#formationCount').textContent = count;
  $('#catalog').innerHTML = html || '<div class="empty-state"><div><strong>No formations found</strong>Try a different search.</div></div>';
}

function findFormation(id) {
  for (const category of Object.values(getFormationVersion().categories || {})) {
    const found = (category.formations || []).find(f => f.id === id);
    if (found) return found;
  }
}

function baseUnitSummary(f) {
  const units = f.base_units || f.options?.[0]?.base_units || [];
  if (!units.length) return f.special_rules ? 'Special character' : 'No base units';
  return units.map(u => u.count ? `${u.count}× ${u.unit || u.unit_pool?.join('/')}` : u.unit).join(', ');
}

function canonicalUnitName(name) {
  if (!name) return name;
  const replacements = {
    'Necron Destroyer':'Necron Destroyers','Necron Heavy Destroyer':'Necron Heavy Destroyers',
    'Necron Pariah':'Necron Pariahs','Necron Lord character':'Necron Lord'
  };
  return replacements[name] || name;
}

function findUnit(name) {
  const target = canonicalUnitName(name);
  const units = getUnitVersion()?.units || [];
  return units.find(u => u.name === target || u.name === name) ||
    units.find(u => target && (u.name.toLowerCase().includes(target.toLowerCase()) || target.toLowerCase().includes(u.name.toLowerCase())));
}

function openFormationEye(id) {
  const f = findFormation(id);
  if (!f) return;
  const names = getSelectableUnitNamesForFormation(f);
  const matched = [];
  names.forEach(name => {
    const unit = findUnit(name);
    if (unit && !matched.some(existing => existing.name === unit.name)) matched.push(unit);
  });
  if (matched.length === 1) showUnitDialog(matched[0]);
  else showFormationDialog(f, matched);
}

function showFormationDialog(f, units) {
  $('#dialogTitle').textContent = f.name;
  let html = `<div class="formation-details"><p>${escapeHtml(f.special_rules || baseUnitSummary(f))}</p>`;
  units.forEach(u => html += unitStatsHtml(u));
  if (!units.length) html += `<p class="unit-note">No individual unit datasheet is attached to this formation.</p>`;
  html += '</div>';
  $('#dialogStats').innerHTML = html;
  $('#unitDialog').showModal();
}

function showUnitDialog(unit) {
  $('#dialogTitle').textContent = unit.name;
  $('#dialogStats').innerHTML = unitStatsHtml(unit);
  $('#unitDialog').showModal();
}

function unitStatsHtml(unit) {
  const stats = [['Type',unit.type],['Speed',unit.speed],['Armour',unit.armour],['CC',unit.cc],['FF',unit.ff]];
  if (unit.type === 'WE') {
    const noteText = [unit.raw_notes, ...(unit.notes || [])].filter(Boolean).join(' ');
    const damageMatch = noteText.match(/(?:Dam(?:age)?\s*Cap(?:acity)?|DC)\s*[:\s]*([0-9]+)/i);
    if (damageMatch) stats.push(['DC', damageMatch[1]]);
  }
  let weapons = '';
  if (unit.weapons?.length) {
    weapons = `<table class="weapon-table"><thead><tr><th>Weapon</th><th>Range</th><th>Firepower</th></tr></thead><tbody>${unit.weapons.map(w => `<tr><td>${escapeHtml(w.name)}</td><td>${escapeHtml(w.range || '—')}</td><td>${escapeHtml(w.firepower || '—')}</td></tr>`).join('')}</tbody></table>`;
  }
  return `<div class="stats-grid">${stats.map(([k,v]) => `<div class="stat-box"><span>${k}</span><strong>${escapeHtml(v || '—')}</strong></div>`).join('')}</div>${weapons}${unit.notes?.length ? `<p class="unit-note"><strong>Notes:</strong> ${unit.notes.map(escapeHtml).join(', ')}</p>` : ''}`;
}

function addFormation(id) {
  const f = findFormation(id);
  if (!f) return;
  roster.formations.push({ instanceId: crypto.randomUUID ? crypto.randomUUID() : String(Date.now()+Math.random()), formationId: id, customName: f.name, optionIndex: 0, upgrades: {}, upgradeOptions: {}, upgradeCounts: {}, upgradePoolChoices: {} });
  renderRoster();
  saveState();
  toast(`${f.name} added`);
}

function totalCost() {
  return roster.formations.reduce((sum, entry) => sum + getEntryFormationCost(entry), 0);
}

function renderRoster() {
  $('#rosterTitle').textContent = roster.name || 'Untitled Detachment';
  $('#armyName').value = roster.name;
  $('#pointsLimit').textContent = roster.armySize;
  const total = totalCost();
  $('#totalPoints').textContent = total;
  const limit = Number(roster.armySize) || 0;
  $('#pointsBar').style.width = `${limit > 0 ? Math.min(100, total / limit * 100) : 0}%`;

  const validation = getArmyValidation();
  const validationMessages = [];
  if (validation.supportError) {
    validationMessages.push(validation.coreCount === 0
      ? `No core formations selected: ${validation.supportCount} support formation${validation.supportCount === 1 ? '' : 's'} requires at least one core formation (0 allowed).`
      : `Support formations exceed the limit: ${validation.supportCount} selected, ${validation.maxSupport} allowed.`);
  }
  if (validation.specialError) validationMessages.push(`Special formations exceed the points limit: ${validation.specialPoints} pts used, ${Math.floor(validation.maxSpecialPoints)} pts allowed.`);
  $('#armyValidation').innerHTML = validationMessages.length
    ? validationMessages.map(message => `<p class="validation-error">⚠ ${escapeHtml(message)}</p>`).join('')
    : '';

  if (!roster.formations.length) {
    $('#roster').innerHTML = '<div class="empty-state"><div><strong>Your detachment is empty</strong>Add a formation from the catalog to begin.</div></div>';
    return;
  }
  $('#roster').innerHTML = roster.formations.map(entry => {
    const f = findFormation(entry.formationId);
    if (!f) return '';
    const cost = f.options?.length ? f.options[entry.optionIndex || 0]?.points_cost : f.points_cost;
    let options = '';
    if (f.options?.length) {
      options = `<div class="upgrade-area"><div class="upgrade-row"><label for="option-${entry.instanceId}">Formation option</label><select id="option-${entry.instanceId}" data-option="${entry.instanceId}">${f.options.map((o,i) => `<option value="${i}" ${i === (entry.optionIndex||0) ? 'selected':''}>${escapeHtml(o.description)} — ${o.points_cost} pts</option>`).join('')}</select></div></div>`;
    }
    let upgrades = '';
    const selectedUpgradeCount = Object.values(entry.upgrades || {}).filter(Boolean).length;
    const upgradeLimit = getArmyValidation().upgradeLimit;
    const rows = (f.allowed_upgrades || []).map(id => {
      const u = getFormationVersion().upgrades?.[id];
      if (!u) return '';
      const selected = !!entry.upgrades?.[id];
      const disabled = !selected && upgradeLimit > 0 && selectedUpgradeCount >= upgradeLimit;
      const upgradeWithId = { ...u, id };
      const normalized = normalizeUpgrade(upgradeWithId, entry);
      const unitCost = getUpgradeCost(upgradeWithId, entry);
      const concreteOptionSelected = selected && u.options?.length && (entry.upgradeOptions?.[id] || 0) > 0;
      const optionSelect = selected && u.options?.length
        ? `<select class="upgrade-option" data-upgrade-option="${id}" data-instance="${entry.instanceId}" aria-label="${escapeHtml(u.name)} option">${u.options.map((option, index) => {
            const quantity = entry.upgradeCounts?.[id] ?? u.min_count ?? 1;
            const optionCost = option.total_points != null ? option.total_points : (option.points_per_unit != null ? calculatePricedQuantity(option.points_per_unit, quantity, u.pricing_notes) : 0);
            return `<option value="${index}" ${(entry.upgradeOptions?.[id] || 0) === index ? 'selected' : ''}>${escapeHtml(option.description)} — ${optionCost} pts</option>`;
          }).join('')}</select>`
        : '';
      const selectedOption = u.options?.[entry.upgradeOptions?.[id] || 0];
      const optionHasVariableCount = !!selectedOption && Number.isFinite(selectedOption.min_count) && Number.isFinite(selectedOption.max_count) && selectedOption.max_count > selectedOption.min_count;
      const upgradeHasVariableCount = !u.options?.length && u.min_count != null && u.max_count != null && u.max_count > u.min_count;
      const optionHasFixedUnits = !!selectedOption?.units?.some(unit => unit.count != null);
      const canChooseCount = !optionHasFixedUnits && (optionHasVariableCount || (!selectedOption && upgradeHasVariableCount));
      const minCount = optionHasVariableCount ? selectedOption.min_count : u.min_count;
      const maxCount = optionHasVariableCount ? selectedOption.max_count : u.max_count;
      const quantitySelect = selected && normalized?.range && normalized.range.max > normalized.range.min
        ? `<select class="upgrade-count" data-upgrade-count="${id}" data-instance="${entry.instanceId}" aria-label="${escapeHtml(u.name)} quantity">${Array.from({length: normalized.range.max - normalized.range.min + 1}, (_, i) => normalized.range.min + i).map(quantity => `<option value="${quantity}" ${(entry.upgradeCounts?.[id] || normalized.range.min) === quantity ? 'selected' : ''}>${quantity} units</option>`).join('')}</select>`
        : '';
      const poolSelect = selected && normalized?.pool?.length
        ? (() => {
            const maxCount = normalized.range?.max ?? normalized.quantity ?? 1;
            const minCount = normalized.range?.min ?? 1;
            const counts = getUpgradePoolCounts(entry, id, normalized.pool, minCount, maxCount);
            return `<div class="pool-area upgrade-pool-area">${normalized.pool.map(name => {
              const count = counts[name] || 0;
              return `<div class="pool-control"><button type="button" class="pool-step" data-upgrade-pool-minus="${escapeHtml(id)}" data-pool-name="${escapeHtml(name)}" data-instance="${entry.instanceId}" aria-label="Decrease ${escapeHtml(name)}">−</button><span class="pool-value">${count}</span><button type="button" class="pool-step" data-upgrade-pool-plus="${escapeHtml(id)}" data-pool-name="${escapeHtml(name)}" data-instance="${entry.instanceId}" aria-label="Increase ${escapeHtml(name)}">＋</button><span class="pool-name">${escapeHtml(name)}</span></div>`;
            }).join('')}</div>`;
          })()
        : '';
      return `<div class="upgrade-row ${disabled ? 'upgrade-disabled' : ''}"><label><input type="checkbox" data-upgrade="${id}" data-instance="${entry.instanceId}" ${selected ? 'checked':''} ${disabled ? 'disabled':''}> ${escapeHtml(u.name)}</label><span>+${unitCost || 0} pts</span>${optionSelect}${quantitySelect}${poolSelect}</div>`;
    }).join('');
    if (rows) upgrades = `<div class="upgrade-area">${rows}</div>`;
    const displayName = entry.customName ?? f.name;
    const unitSummary = getEntryUnitSummary(entry);
    const unitChips = unitSummary.length
      ? `<div class="unit-summary" aria-label="Units in formation">${unitSummary.map(text => `<span>${escapeHtml(text)}</span>`).join('')}</div>`
      : '';

    let basePools = '';
    const poolObjects = getFormationPoolObjects(f, entry);
    if (poolObjects.length) {
      basePools = poolObjects.map(({ unit, key }) => {
        const counts = getPoolCounts(entry, key, unit.unit_pool, unit.count);
        const total = Object.values(counts).reduce((sum, value) => sum + (Number(value) || 0), 0);
        const rows = unit.unit_pool.map(name => {
          const count = counts[name] || 0;
          return `<div class="pool-control"><button type="button" class="pool-step" data-pool-minus="${escapeHtml(key)}" data-pool-name="${escapeHtml(name)}" data-instance="${entry.instanceId}" aria-label="Decrease ${escapeHtml(name)}">−</button><span class="pool-value">${count}</span><button type="button" class="pool-step" data-pool-plus="${escapeHtml(key)}" data-pool-name="${escapeHtml(name)}" data-instance="${entry.instanceId}" aria-disabled="${total >= unit.count}" aria-label="Increase ${escapeHtml(name)}">＋</button><span class="pool-name">${escapeHtml(name)}</span></div>`;
        }).join('');
        return `<div class="pool-area"><div class="pool-heading">Choose ${unit.count} units (${total}/${unit.count})</div>${rows}</div>`;
      }).join('');
    }
    return `<article class="roster-card"><div class="roster-card-top"><input class="formation-name-input" data-name-instance="${entry.instanceId}" value="${escapeHtml(displayName)}" aria-label="Formation name"><span class="roster-cost">${escapeHtml(String(cost || 0))} pts</span><button class="remove-btn" data-remove="${entry.instanceId}" aria-label="Remove ${escapeHtml(displayName)}">×</button></div>${unitChips}${basePools}${options}${upgrades}</article>`;
  }).join('');
}

function saveState() {
  localStorage.setItem(STATE_KEY, JSON.stringify(roster));
  $('#saveStatus').textContent = '● Saved locally';
  clearTimeout(saveState.timer);
  saveState.timer = setTimeout(() => $('#saveStatus').textContent = '● Local autosave ready', 1400);
}

function exportJson() {
  const blob = new Blob([JSON.stringify(roster, null, 2)], {type:'application/json'});
  downloadBlob(blob, `${safeName(roster.name)}.json`);
}

function exportXml() {
  const esc = s => String(s ?? '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
  let xml = `<?xml version="1.0" encoding="UTF-8"?>\n<roster name="${esc(roster.name)}" codex="${esc(formationData.codex)}" version="${esc(roster.version)}" points="${totalCost()}" armySize="${esc(roster.armySize)}">\n`;
  roster.formations.forEach(entry => {
    const f = findFormation(entry.formationId);
    if (!f) return;
    xml += `  <formation id="${esc(f.id)}" name="${esc(entry.customName || f.name)}" points="${esc(f.points_cost)}">\n`;
    (Object.entries(entry.upgrades || {}).filter(([,v]) => v)).forEach(([id]) => xml += `    <upgrade id="${esc(id)}"/>\n`);
    xml += '  </formation>\n';
  });
  xml += '</roster>';
  downloadBlob(new Blob([xml], {type:'application/xml'}), `${safeName(roster.name)}.xml`);
}

function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a'); a.href = url; a.download = filename; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function safeName(name) { return (name || 'roster').replace(/[^a-z0-9]+/gi,'-').replace(/^-|-$/g,'').toLowerCase(); }

async function importRoster(file) {
  try {
    const text = await file.text();
    let imported;
    if (file.name.toLowerCase().endsWith('.xml')) {
      const doc = new DOMParser().parseFromString(text, 'application/xml');
      const root = doc.documentElement;
      imported = { name: root.getAttribute('name') || 'Imported Roster', version: root.getAttribute('version') || 'og', armySize: Number(root.getAttribute('armySize')) || 1500, formations: [] };
      doc.querySelectorAll('formation').forEach((node, i) => {
        const upgrades = {};
        node.querySelectorAll('upgrade').forEach(u => upgrades[u.getAttribute('id')] = true);
        imported.formations.push({ instanceId: `import-${i}-${Date.now()}`, formationId: node.getAttribute('id'), customName: node.getAttribute('name') || undefined, optionIndex: 0, upgrades });
      });
    } else imported = JSON.parse(text);
    if (!imported || !Array.isArray(imported.formations)) throw new Error('Invalid roster');
    roster = imported;
    activeVersion = formationData.versions[roster.version] ? roster.version : Object.keys(formationData.versions)[0];
    roster.version = activeVersion;
    $('#codexVersion').value = activeVersion;
    renderCatalog(); renderRoster(); saveState(); toast('Roster imported');
  } catch (error) { toast(error.message || 'Could not import roster'); }
}

function toast(message) {
  const el = $('#toast'); el.textContent = message; el.classList.add('show');
  clearTimeout(toast.timer); toast.timer = setTimeout(() => el.classList.remove('show'), 1800);
}

$('#formationSearch').addEventListener('input', renderCatalog);
$('#catalog').addEventListener('click', e => {
  const add = e.target.closest('[data-add]');
  const eye = e.target.closest('[data-eye]');
  if (add) addFormation(add.dataset.add);
  if (eye) openFormationEye(eye.dataset.eye);
});
$('#roster').addEventListener('click', e => {
  const remove = e.target.closest('[data-remove]');
  if (remove) { roster.formations = roster.formations.filter(x => x.instanceId !== remove.dataset.remove); renderRoster(); saveState(); }
  const minus = e.target.closest('[data-pool-minus]');
  const plus = e.target.closest('[data-pool-plus]');
  if (minus || plus) {
    const control = minus || plus;
    const entry = roster.formations.find(x => x.instanceId === control.dataset.instance);
    if (!entry) return;
    const f = findFormation(entry.formationId);
    const poolKey = control.dataset.poolMinus || control.dataset.poolPlus;
    const poolObject = getFormationPoolObjects(f, entry).find(x => x.key === poolKey);
    if (!poolObject) return;
    const counts = getPoolCounts(entry, poolObject.key, poolObject.unit.unit_pool, poolObject.unit.count);
    const name = control.dataset.poolName;
    if (minus) counts[name] = Math.max(0, (counts[name] || 0) - 1);
    if (plus) {
      const total = Object.values(counts).reduce((sum, value) => sum + (Number(value) || 0), 0);
      if (total < poolObject.unit.count) counts[name] = (counts[name] || 0) + 1;
    }
    renderRoster();
    saveState();
  }
  const upgradeMinus = e.target.closest('[data-upgrade-pool-minus]');
  const upgradePlus = e.target.closest('[data-upgrade-pool-plus]');
  if (upgradeMinus || upgradePlus) {
    const control = upgradeMinus || upgradePlus;
    const entry = roster.formations.find(x => x.instanceId === control.dataset.instance);
    if (!entry) return;
    const upgradeId = control.dataset.upgradePoolMinus || control.dataset.upgradePoolPlus;
    const upgrade = getFormationVersion().upgrades?.[upgradeId];
    if (!upgrade) return;
    const normalized = normalizeUpgrade({ ...upgrade, id: upgradeId }, entry);
    if (!normalized?.pool?.length) return;
    const maxCount = normalized.range?.max ?? normalized.quantity ?? 1;
    const counts = getUpgradePoolCounts(entry, upgradeId, normalized.pool, normalized.range?.min ?? 1, maxCount);
    const name = control.dataset.poolName;
    if (upgradeMinus) counts[name] = Math.max(0, (counts[name] || 0) - 1);
    if (upgradePlus) {
      const total = Object.values(counts).reduce((sum, value) => sum + (Number(value) || 0), 0);
      if (total < maxCount) counts[name] = (counts[name] || 0) + 1;
    }
    renderRoster();
    saveState();
  }
});
$('#roster').addEventListener('change', e => {
  if (e.target.dataset.upgrade) {
    const entry = roster.formations.find(x => x.instanceId === e.target.dataset.instance);
    if (entry) {
      entry.upgrades ||= {};
      const selectedCount = Object.values(entry.upgrades).filter(Boolean).length;
      const limit = getArmyValidation().upgradeLimit;
      if (e.target.checked && limit > 0 && selectedCount >= limit) {
        e.target.checked = false;
        toast(`This formation allows ${limit} upgrades maximum.`);
        return;
      }
      entry.upgrades[e.target.dataset.upgrade] = e.target.checked;
      renderRoster();
      saveState();
    }
  }
  if (e.target.dataset.option) {
    const entry = roster.formations.find(x => x.instanceId === e.target.dataset.option);
    if (entry) { entry.optionIndex = Number(e.target.value); renderRoster(); saveState(); }
  }
  if (e.target.dataset.upgradeOption) {
    const entry = roster.formations.find(x => x.instanceId === e.target.dataset.instance);
    if (entry) {
      entry.upgradeOptions ||= {};
      entry.upgradeOptions[e.target.dataset.upgradeOption] = Number(e.target.value);
      renderRoster();
      saveState();
    }
  }
  if (e.target.dataset.upgradeCount) {
    const entry = roster.formations.find(x => x.instanceId === e.target.dataset.instance);
    if (entry) {
      entry.upgradeCounts ||= {};
      entry.upgradeCounts[e.target.dataset.upgradeCount] = Number(e.target.value);
      renderRoster();
      saveState();
    }
  }
  if (e.target.dataset.upgradePool) {
    const entry = roster.formations.find(x => x.instanceId === e.target.dataset.instance);
    if (entry) {
      entry.upgradePoolChoices ||= {};
      entry.upgradePoolChoices[e.target.dataset.upgradePool] = e.target.value;
      renderRoster();
      saveState();
    }
  }
});
$('#armyName').addEventListener('input', e => { roster.name = e.target.value; $('#rosterTitle').textContent = roster.name || 'Untitled Detachment'; saveState(); });
$('#armySize').addEventListener('input', e => {
  const value = parseInt(e.target.value.replace(/[^0-9]/g,''), 10);
  roster.armySize = Number.isFinite(value) ? value : 0;
  renderRoster();
  saveState();
});
$('#closeDialog').addEventListener('click', () => $('#unitDialog').close());
$('#unitDialog').addEventListener('click', e => { if (e.target === $('#unitDialog')) $('#unitDialog').close(); });
$('#newRoster').addEventListener('click', () => { roster = { name:'Necron Detachment', version:activeVersion, armySize:Number($('#armySize').value), formations:[] }; $('#armyName').value = roster.name; renderRoster(); saveState(); });
$('#exportJson').addEventListener('click', exportJson);
$('#exportXml').addEventListener('click', exportXml);
$('#importRoster').addEventListener('click', () => $('#rosterFile').click());
$('#rosterFile').addEventListener('change', e => { if (e.target.files[0]) importRoster(e.target.files[0]); e.target.value = ''; });
$('#useForBattle').addEventListener('click', openBattleView);
$('#closeBattleDialog').addEventListener('click', () => $('#battleDialog').close());
$('#battleDialog').addEventListener('click', e => { if (e.target === $('#battleDialog')) $('#battleDialog').close(); });

loadCatalog().catch(error => {
  $('#catalog').innerHTML = `<div class="empty-state"><div><strong>Catalog could not be loaded</strong>Serve this folder with a local web server.</div></div>`;
  console.error(error);
});

function openBattleView() {
  $('#battleTitle').textContent = `${roster.name || 'Untitled Detachment'} · ${totalCost()} pts`;
  const groups = new Map();
  roster.formations.forEach(entry => {
    const f = findFormation(entry.formationId);
    if (!f) return;
    const key = f.id;
    if (!groups.has(key)) groups.set(key, { formation: f, entries: [] });
    groups.get(key).entries.push(entry);
  });

  let html = '';
  if (!groups.size) {
    html = '<div class="empty-state"><div><strong>No formations selected</strong>Add formations before opening battle view.</div></div>';
  } else {
    for (const { formation: f, entries } of groups.values()) {
      const count = entries.length;
      html += `<section class="battle-formation"><header><div><p class="eyebrow">${escapeHtml(f.id)}</p><h3>${escapeHtml(entries[0].customName || f.name)}</h3></div><span>${count} formation${count === 1 ? '' : 's'}</span></header>`;
      if (f.special_rules) html += `<p class="battle-rule"><strong>Special rule:</strong> ${escapeHtml(f.special_rules)}</p>`;
      if (f.restriction) html += `<p class="battle-rule"><strong>Restriction:</strong> ${escapeHtml(f.restriction)}</p>`;

      const unitNames = [];
      entries.forEach(entry => {
        getSelectedUnitNamesForEntry(entry).forEach(name => unitNames.push(name));
      });

      const uniqueNames = [...new Set(unitNames)];
      html += '<div class="battle-units">';
      for (const name of uniqueNames) {
        const unit = findUnit(name);
        html += `<article class="battle-unit"><header><h4>${escapeHtml(name)}</h4></header>${unit ? unitStatsHtml(unit) : '<p class="unit-note">Unit datasheet not found in the selected codex version.</p>'}</article>`;
      }
      html += '</div></section>';
    }
  }
  const armyRules = getUnitVersion()?.army_rules || [];
  if (armyRules.length) {
    html += `<section class="battle-army-rules"><header><p class="eyebrow">Codex rules</p><h3>Army Rules</h3></header><div class="army-rules-list">${armyRules.map(rule => `<article><h4>${escapeHtml(rule.name)}</h4><p>${escapeHtml(rule.text).replace(/\n/g, '<br>')}</p></article>`).join('')}</div></section>`;
  }
  $('#battleContent').innerHTML = html;
  $('#battleDialog').showModal();
}

function getFormationCategory(formationId) {
  for (const [categoryId, category] of Object.entries(getFormationVersion().categories || {})) {
    if ((category.formations || []).some(f => f.id === formationId)) return categoryId;
  }
  return null;
}

function getArmyValidation() {
  const version = getFormationVersion();
  const limits = version.army_limits || {};
  const entries = roster.formations.map(entry => ({ entry, formation: findFormation(entry.formationId), category: getFormationCategory(entry.formationId) })).filter(x => x.formation);
  const coreCategories = new Set([
    'phalanxes', 'companies', 'core_formations',
    'biel_tan_warhosts', 'black_legion_core_formations',
    'tyranid_core_formations', 'space_marine_detachments',
    'war_horde_formations'
  ]);
  const supportCategories = new Set([
    'support_formations', 'biel_tan_troupes',
    'black_legion_support_formations', 'tyranid_support_formations'
  ]);
  const coreCount = entries.filter(x => coreCategories.has(x.category)).length;
  const supportCount = entries.filter(x => supportCategories.has(x.category)).length;
  const maxSupport = coreCount * (limits.max_support_per_core || 2);
  const specialCategories = new Set(['harvesters', 'harvesters_and_aircraft', 'imperial_navy', 'titan_legion_battlegroups', 'air_caste_formations']);
  const specialEntries = entries.filter(x => specialCategories.has(x.category));
  const specialPoints = specialEntries.reduce((sum, x) => sum + getEntryFormationCost(x.entry), 0);
  const armyPoints = Number(roster.armySize) || 0;
  const maxSpecialPoints = armyPoints * (limits.max_special_points_fraction ?? 1 / 3);
  return {
    upgradeLimit: limits.max_upgrades_per_formation || 0,
    coreCount,
    supportCount,
    maxSupport,
    supportError: supportCount > maxSupport,
    specialPoints,
    maxSpecialPoints,
    specialError: armyPoints > 0 && specialPoints > maxSpecialPoints
  };
}

function getEntryUnitSummary(entry) {
  const f = findFormation(entry.formationId);
  if (!f) return [];
  const units = f.base_units?.length
    ? f.base_units
    : f.options?.[entry.optionIndex || 0]?.base_units || [];
  const counts = new Map();

  const add = (name, count, countLabel) => {
    if (!name) return;
    const normalizedCount = Number(count);
    if (Number.isFinite(normalizedCount) && normalizedCount <= 0) return;
    const key = countLabel ? `${name}|${countLabel}` : name;
    counts.set(key, (counts.get(key) || 0) + (Number.isFinite(normalizedCount) ? normalizedCount : 1));
  };

  units.forEach(u => {
    if (u.unit) add(u.unit, u.count);
    if (u.unit_pool?.length) {
      const poolIndex = units.indexOf(u);
      const poolKey = `base:${entry.optionIndex || 0}:${poolIndex}`;
      const counts = getPoolCounts(entry, poolKey, u.unit_pool, u.count);
      u.unit_pool.forEach(name => add(name, counts[name] || 0));
    }
  });
  if (f.options?.length) {
    const option = f.options[entry.optionIndex || 0];
    (option?.units || []).forEach(u => add(u.unit, u.count));
    if (option?.replacement) {
      const existing = counts.get(option.replacement.target);
      if (existing != null) {
        counts.delete(option.replacement.target);
        add(option.replacement.with, existing);
      } else {
        add(option.replacement.with, 1);
      }
    }
  }

  const upgrades = getFormationVersion().upgrades || {};
  Object.entries(entry.upgrades || {}).forEach(([id, selected]) => {
    if (!selected) return;
    const u = upgrades[id];
    if (!u) return;
    const normalized = normalizeUpgrade({ ...u, id }, entry);

    normalized?.unitEntries.forEach(unit => add(unit.unit, unit.count));

    if (u.replaces_unit) {
      const existing = counts.get(u.replaces_unit);
      if (existing != null) {
        counts.set(u.replaces_unit, Math.max(0, existing - normalized.quantity));
        if (counts.get(u.replaces_unit) === 0) counts.delete(u.replaces_unit);
      }
    }
  });

  return [...counts.entries()].filter(([, count]) => count > 0).map(([key, count]) => {
    const pool = key.endsWith('|pool');
    const name = pool ? key.slice(0, -5) : key;
    return `${count}× ${name}`;
  });
}

function calculatePricedQuantity(unitPrice, quantity, pricingNotes) {
  quantity = Number(quantity) || 1;
  if (/75pts\s+a\s+pair/i.test(pricingNotes || '') && /50pts\s+each/i.test(pricingNotes || '')) {
    const pairs = Math.floor(quantity / 2);
    const singles = quantity % 2;
    return pairs * 75 + singles * unitPrice;
  }
  return quantity * unitPrice;
}

function getUpgradeCost(upgrade, entry) {
  if (!upgrade) return 0;
  const optionIndex = entry?.upgradeOptions?.[upgrade.id] || 0;
  const option = upgrade.options?.[optionIndex];
  const quantity = entry?.upgradeCounts?.[upgrade.id]
    ?? option?.min_count
    ?? upgrade.min_count
    ?? 1;

  if (option) {
    if (option.total_points != null) return option.total_points;
    if (option.points_per_unit != null) {
      return calculatePricedQuantity(option.points_per_unit, quantity, upgrade.pricing_notes);
    }
  }

  if (upgrade.total_points != null) return upgrade.total_points;
  if (upgrade.points_per_unit != null) {
    return calculatePricedQuantity(upgrade.points_per_unit, quantity, upgrade.pricing_notes);
  }
  return 0;
}

function getEntryFormationCost(entry) {
  const f = findFormation(entry.formationId);
  if (!f) return 0;
  let cost = f.options?.length ? (f.options[entry.optionIndex || 0]?.points_cost ?? f.points_cost ?? 0) : (f.points_cost || 0);
  const upgrades = getFormationVersion().upgrades || {};
  Object.entries(entry.upgrades || {}).forEach(([id, selected]) => {
    if (!selected) return;
    const upgrade = { ...upgrades[id], id }; 
    cost += getUpgradeCost(upgrade, entry);
  });
  return cost;
}

function getUpgradeRange(upgrade, entry) {
  const option = upgrade.options?.[entry?.upgradeOptions?.[upgrade.id] || 0];
  const range = option?.min_count != null && option?.max_count != null
    ? option
    : option?.units?.find(unit => unit.min_count != null && unit.max_count != null);
  if (range) return { min: range.min_count, max: range.max_count };
  if (upgrade.min_count != null && upgrade.max_count != null) {
    return { min: upgrade.min_count, max: upgrade.max_count };
  }
  return null;
}

function normalizeUpgrade(upgrade, entry) {
  if (!upgrade) return null;
  const option = upgrade.options?.[entry?.upgradeOptions?.[upgrade.id] || 0] || null;
  const quantity = entry?.upgradeCounts?.[upgrade.id]
    ?? option?.min_count
    ?? option?.units?.find(u => u.min_count != null)?.min_count
    ?? upgrade.min_count
    ?? 1;

  const rangeSource = option?.min_count != null && option?.max_count != null
    ? option
    : option?.units?.find(u => u.min_count != null && u.max_count != null)
      || (upgrade.min_count != null && upgrade.max_count != null ? upgrade : null);

  const range = rangeSource
    ? { min: rangeSource.min_count, max: rangeSource.max_count }
    : null;

  const pool = option?.unit_pool?.length
    ? option.unit_pool
    : option?.units?.find(u => u.unit_pool?.length)?.unit_pool?.length
      ? option.units.find(u => u.unit_pool?.length).unit_pool
      : null;

  const unitEntries = [];
  const addUnitEntry = (unitName, count) => {
    if (unitName) unitEntries.push({ unit: unitName, count: count || 1 });
  };

  if (option?.units?.length) {
    option.units.forEach(unit => {
      if (unit.count != null) addUnitEntry(unit.unit, unit.count);
      else if (unit.min_count != null || unit.max_count != null) {
        const poolCounts = entry?.upgradePoolCounts?.[upgrade.id];
        if (pool && poolCounts) {
          pool.forEach(poolName => addUnitEntry(poolName, poolCounts[poolName] || 0));
        } else {
          const poolName = entry?.upgradePoolChoices?.[upgrade.id] || unit.unit || pool?.[0];
          addUnitEntry(poolName, quantity);
        }
      } else if (unit.unit) addUnitEntry(unit.unit, quantity);
    });
  } else if (pool?.length) {
    const poolCounts = entry?.upgradePoolCounts?.[upgrade.id];
    if (poolCounts) pool.forEach(poolName => addUnitEntry(poolName, poolCounts[poolName] || 0));
    else addUnitEntry(entry?.upgradePoolChoices?.[upgrade.id] || pool[0], quantity);
  } else if (upgrade.bundled_units?.length) {
    upgrade.bundled_units.forEach(unit => addUnitEntry(unit.unit, unit.count));
  } else if (upgrade.unit) {
    addUnitEntry(upgrade.unit, quantity);
  }

  return { upgrade, option, quantity, range, pool, unitEntries };
}

function getPoolCounts(entry, key, pool, targetTotal) {
  entry.poolChoices ||= {};
  if (!entry.poolChoices[key]) {
    entry.poolChoices[key] = {};
    pool.forEach((name, index) => entry.poolChoices[key][name] = index === 0 ? targetTotal : 0);
  }
  const counts = entry.poolChoices[key];
  pool.forEach(name => { if (!Number.isFinite(counts[name])) counts[name] = 0; });
  return counts;
}

function getUpgradePoolCounts(entry, upgradeId, pool, minCount, maxCount) {
  entry.upgradePoolCounts ||= {};
  if (!entry.upgradePoolCounts[upgradeId]) {
    entry.upgradePoolCounts[upgradeId] = {};
    let remaining = minCount;
    pool.forEach((name, index) => {
      const count = index === 0 ? Math.min(remaining, maxCount) : 0;
      entry.upgradePoolCounts[upgradeId][name] = count;
      remaining -= count;
    });
  }
  const counts = entry.upgradePoolCounts[upgradeId];
  pool.forEach(name => { if (!Number.isFinite(counts[name])) counts[name] = 0; });
  return counts;
}

function getFormationPoolObjects(f, entry) {
  const optionIndex = entry.optionIndex || 0;
  const units = f.options?.length
    ? f.options[optionIndex]?.base_units || []
    : f.base_units || [];
  return units.map((unit, index) => ({ unit, index, key: `base:${optionIndex}:${index}` })).filter(x => x.unit.unit_pool?.length);
}

function getSelectedPoolUnitNames(entry, pool, counts) {
  return pool.flatMap(name => Array.from({ length: counts[name] || 0 }, () => name));
}

function getSelectableUnitNamesForFormation(f) {
  const names = [];
  const addUnits = units => (units || []).forEach(unit => {
    unit.unit_pool?.forEach(name => names.push(name));
    if (unit.unit) names.push(unit.unit);
  });
  addUnits(f.base_units);
  (f.options || []).forEach(option => {
    addUnits(option.base_units);
    addUnits(option.units);
    if (option.replacement?.target) names.push(option.replacement.target);
    if (option.replacement?.with) names.push(option.replacement.with);
  });
  (f.allowed_upgrades || []).forEach(id => {
    const upgrade = getFormationVersion().upgrades?.[id];
    if (!upgrade) return;
    if (upgrade.unit) names.push(upgrade.unit);
    upgrade.bundled_units?.forEach(unit => names.push(unit.unit));
    upgrade.options?.forEach(option => {
      option.unit_pool?.forEach(name => names.push(name));
      option.units?.forEach(unit => {
        unit.unit_pool?.forEach(name => names.push(name));
        if (unit.unit) names.push(unit.unit);
      });
    });
  });
  return [...new Set(names.filter(Boolean))];
}

function getSelectedUnitNamesForEntry(entry) {
  const f = findFormation(entry.formationId);
  if (!f) return [];
  const names = [];
  getFormationPoolObjects(f, entry).forEach(({ unit, key }) => {
    const counts = getPoolCounts(entry, key, unit.unit_pool, unit.count);
    names.push(...getSelectedPoolUnitNames(entry, unit.unit_pool, counts));
  });
  const units = f.options?.length
    ? f.options[entry.optionIndex || 0]?.base_units || []
    : f.base_units || [];
  units.forEach(unit => {
    if (unit.unit) names.push(...Array.from({ length: unit.count || 1 }, () => unit.unit));
  });
  if (f.options?.length) {
    const option = f.options[entry.optionIndex || 0];
    option.units?.forEach(unit => {
      if (unit.unit) names.push(...Array.from({ length: unit.count || 1 }, () => unit.unit));
    });
  }
  Object.entries(entry.upgrades || {}).forEach(([id, selected]) => {
    if (!selected) return;
    const upgrade = getFormationVersion().upgrades?.[id];
    if (!upgrade) return;
    const normalized = normalizeUpgrade({ ...upgrade, id }, entry);
    normalized?.unitEntries.forEach(unit => {
      names.push(...Array.from({ length: unit.count || 1 }, () => unit.unit));
    });
  });
  return names;
}
