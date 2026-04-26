/* ============================================================
   FreshCart — Grocery Manager
   app.js — All application logic
   ============================================================ */

'use strict';

// ── Constants ────────────────────────────────────────────────────────────────
const STORAGE_KEY = 'freshcart_v2';

const CATEGORY_COLORS = {
  'Grains & Cereals':    { bg: '#fef3c7', color: '#92400e' },
  'Dairy & Eggs':        { bg: '#dbeafe', color: '#1e40af' },
  'Vegetables':          { bg: '#dcfce7', color: '#166534' },
  'Fruits':              { bg: '#fce7f3', color: '#9d174d' },
  'Meat & Seafood':      { bg: '#fee2e2', color: '#991b1b' },
  'Spices & Condiments': { bg: '#fef9c3', color: '#854d0e' },
  'Snacks & Beverages':  { bg: '#ede9fe', color: '#5b21b6' },
  'Oils & Fats':         { bg: '#ffedd5', color: '#9a3412' },
  'Pulses & Legumes':    { bg: '#d1fae5', color: '#065f46' },
  'Frozen Foods':        { bg: '#e0f2fe', color: '#0c4a6e' },
  'Bakery':              { bg: '#fdf4ff', color: '#7e22ce' },
  'Personal Care':       { bg: '#fce7f3', color: '#831843' },
  'Cleaning':            { bg: '#e7f3fe', color: '#1e3a5f' },
  'Other':               { bg: '#f3f4f6', color: '#374151' },
};

// ── State ────────────────────────────────────────────────────────────────────
let items          = [];
let editId         = null;
let activeCategory = 'All';
let sortField      = 'name';
let sortDir        = 1;
let showExpired    = false;

// ── Data Layer ───────────────────────────────────────────────────────────────
function loadData() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    items = raw ? JSON.parse(raw) : getDefaultItems();
  } catch (e) {
    items = getDefaultItems();
  }
}

function saveData() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
}

function uid() {
  return Math.random().toString(36).slice(2, 11);
}

function getDefaultItems() {
  const today = new Date();
  const d = (offset) => {
    const dt = new Date(today);
    dt.setDate(dt.getDate() + offset);
    return dt.toISOString().split('T')[0];
  };

  return [
    { id: uid(), name: 'Basmati Rice',         category: 'Grains & Cereals',    qty: 5,    unit: 'kg',     price: 120, threshold: 2,   expiry: d(180), supplier: 'India Gate', notes: '' },
    { id: uid(), name: 'Whole Milk',            category: 'Dairy & Eggs',        qty: 2,    unit: 'litre',  price: 60,  threshold: 1,   expiry: d(5),   supplier: 'Amul',       notes: 'Organic preferred' },
    { id: uid(), name: 'Tomatoes',              category: 'Vegetables',          qty: 1,    unit: 'kg',     price: 40,  threshold: 1,   expiry: d(7),   supplier: '',           notes: '' },
    { id: uid(), name: 'Lentils (Masoor Dal)',  category: 'Pulses & Legumes',    qty: 3,    unit: 'kg',     price: 90,  threshold: 1,   expiry: d(365), supplier: '',           notes: '' },
    { id: uid(), name: 'Sunflower Oil',         category: 'Oils & Fats',         qty: 0,    unit: 'litre',  price: 140, threshold: 1,   expiry: d(200), supplier: 'Fortune',    notes: '' },
    { id: uid(), name: 'Eggs',                  category: 'Dairy & Eggs',        qty: 12,   unit: 'pcs',    price: 8,   threshold: 6,   expiry: d(21),  supplier: '',           notes: '' },
    { id: uid(), name: 'Turmeric Powder',       category: 'Spices & Condiments', qty: 0.2,  unit: 'kg',     price: 200, threshold: 0.1, expiry: d(400), supplier: '',           notes: '' },
    { id: uid(), name: 'Mango Juice',           category: 'Snacks & Beverages',  qty: 6,    unit: 'pack',   price: 35,  threshold: 2,   expiry: d(60),  supplier: 'Tropicana',  notes: '' },
    { id: uid(), name: 'Apples',                category: 'Fruits',              qty: 1,    unit: 'kg',     price: 180, threshold: 1,   expiry: d(14),  supplier: '',           notes: '' },
    { id: uid(), name: 'Whole Wheat Bread',     category: 'Bakery',              qty: 1,    unit: 'pack',   price: 45,  threshold: 1,   expiry: d(4),   supplier: 'Britannia',  notes: '' },
  ];
}

// ── Status Helpers ───────────────────────────────────────────────────────────
function getStatus(item) {
  if (item.qty <= 0) return 'out';
  if (item.threshold && item.qty <= item.threshold) return 'low';
  return 'ok';
}

function isExpired(item) {
  if (!item.expiry) return false;
  return new Date(item.expiry) < new Date();
}

function isExpiringSoon(item) {
  if (!item.expiry) return false;
  const diffDays = (new Date(item.expiry) - new Date()) / 86400000;
  return diffDays >= 0 && diffDays <= 7;
}

function formatExpiry(expiry) {
  if (!expiry) return '—';
  const d    = new Date(expiry);
  const diff = Math.ceil((d - new Date()) / 86400000);
  const str  = d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: '2-digit' });

  if (diff < 0) return `<span style="color:var(--red-600);font-weight:600">${str} <span style="font-size:10px">(expired)</span></span>`;
  if (diff <= 3) return `<span style="color:var(--red-600);font-weight:600">${str} <span style="font-size:10px">(${diff}d)</span></span>`;
  if (diff <= 7) return `<span style="color:var(--amber-600);font-weight:600">${str} <span style="font-size:10px">(${diff}d)</span></span>`;
  return `<span style="color:var(--slate-500)">${str}</span>`;
}

function escHtml(s) {
  return String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

// ── Render: Category Filter ──────────────────────────────────────────────────
function renderCategoryFilter() {
  const cats = ['All', ...[...new Set(items.map(i => i.category))].sort()];
  document.getElementById('cat-filter').innerHTML = cats.map(cat => {
    const count = cat === 'All' ? items.length : items.filter(i => i.category === cat).length;
    return `<button class="cat-btn ${activeCategory === cat ? 'active' : ''}"
        onclick="setCategory('${cat.replace(/'/g, "\\'")}')">
        ${escHtml(cat)} <span class="cat-count">${count}</span>
      </button>`;
  }).join('');
}

// ── Render: Stats Sidebar ────────────────────────────────────────────────────
function renderStats() {
  const ok         = items.filter(i => getStatus(i) === 'ok').length;
  const low        = items.filter(i => getStatus(i) === 'low').length;
  const out        = items.filter(i => getStatus(i) === 'out').length;
  const totalValue = items.reduce((s, i) => s + i.qty * (i.price || 0), 0);
  const expiring   = items.filter(i => isExpiringSoon(i)).length;
  const health     = items.length ? Math.round((ok / items.length) * 100) : 0;

  document.getElementById('stat-total').textContent    = items.length;
  document.getElementById('stat-ok').textContent       = ok;
  document.getElementById('stat-low').textContent      = low;
  document.getElementById('stat-out').textContent      = out;
  document.getElementById('stat-value').textContent    = '₹' + totalValue.toLocaleString('en-IN', { maximumFractionDigits: 0 });
  document.getElementById('stat-expiring').textContent = expiring;
  document.getElementById('health-pct').textContent    = health + '%';

  const bar = document.getElementById('health-bar');
  bar.style.width      = health + '%';
  bar.style.background = health > 70 ? 'var(--green-500)' : health > 40 ? 'var(--amber-500)' : 'var(--red-500)';

  document.getElementById('topbar-total').textContent =
    '₹' + totalValue.toLocaleString('en-IN', { maximumFractionDigits: 0 }) + ' inventory';
}

// ── Render: Shopping List ────────────────────────────────────────────────────
function renderShoppingList() {
  const needy = items.filter(i => getStatus(i) === 'out' || getStatus(i) === 'low');
  const el    = document.getElementById('shopping-list');

  if (!needy.length) {
    el.innerHTML = '<div class="shop-empty">All items are well stocked!</div>';
    return;
  }

  el.innerHTML = needy.map(i => {
    const need = i.threshold ? `Need ${i.threshold + 1} ${i.unit}` : 'Restock needed';
    return `<div class="shop-item">
        <div class="shop-item-dot"></div>
        <span class="shop-item-name">${escHtml(i.name)}</span>
        <span class="shop-item-need">${need}</span>
      </div>`;
  }).join('');
}

// ── Render: Table ────────────────────────────────────────────────────────────
function getFilteredItems() {
  let data = [...items];

  if (activeCategory !== 'All') {
    data = data.filter(i => i.category === activeCategory);
  }

  if (!showExpired) {
    data = data.filter(i => !isExpired(i));
  }

  const q = document.getElementById('search-input').value.trim().toLowerCase();
  if (q) {
    data = data.filter(i =>
      i.name.toLowerCase().includes(q)          ||
      i.category.toLowerCase().includes(q)      ||
      (i.supplier || '').toLowerCase().includes(q) ||
      (i.notes    || '').toLowerCase().includes(q)
    );
  }

  data.sort((a, b) => {
    let va, vb;
    switch (sortField) {
      case 'qty':    va = a.qty;               vb = b.qty;               break;
      case 'price':  va = a.price || 0;        vb = b.price || 0;        break;
      case 'status': va = ['ok','low','out'].indexOf(getStatus(a));
                     vb = ['ok','low','out'].indexOf(getStatus(b));       break;
      case 'expiry': va = a.expiry || 'z';     vb = b.expiry || 'z';     break;
      default:       va = a.name.toLowerCase(); vb = b.name.toLowerCase();
    }
    if (va < vb) return -sortDir;
    if (va > vb) return  sortDir;
    return 0;
  });

  return data;
}

function renderTable() {
  const data  = getFilteredItems();
  const tbody = document.getElementById('item-table-body');

  if (!data.length) {
    tbody.innerHTML = `<tr><td colspan="8">
        <div class="empty-state">
          <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="var(--slate-300)"
            stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
            <path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z"/>
            <line x1="3" y1="6" x2="21" y2="6"/>
            <path d="M16 10a4 4 0 0 1-8 0"/>
          </svg>
          <p>No items found. Add your first grocery item!</p>
        </div>
      </td></tr>`;
    return;
  }

  tbody.innerHTML = data.map(item => {
    const status   = getStatus(item);
    const colStyle = CATEGORY_COLORS[item.category] || CATEGORY_COLORS['Other'];
    const value    = item.qty * (item.price || 0);

    let statusHtml;
    if (status === 'ok')  statusHtml = `<span class="status-pill status-ok"><span class="dot"></span>In Stock</span>`;
    if (status === 'low') statusHtml = `<span class="status-pill status-low"><span class="dot"></span>Low Stock</span>`;
    if (status === 'out') statusHtml = `<span class="status-pill status-out"><span class="dot"></span>Out of Stock</span>`;

    const expiredBadge = isExpired(item)
      ? `<span style="display:inline-block;margin-left:6px;background:var(--red-50);color:var(--red-600);font-size:10px;font-weight:600;padding:1px 6px;border-radius:4px;border:1px solid var(--red-200)">EXPIRED</span>`
      : '';

    return `<tr>
        <td>
          <span class="item-name">${escHtml(item.name)}</span>${expiredBadge}
          ${item.notes    ? `<div style="font-size:11px;color:var(--slate-400);margin-top:2px">${escHtml(item.notes)}</div>`    : ''}
          ${item.supplier ? `<div style="font-size:11px;color:var(--slate-400)">${escHtml(item.supplier)}</div>` : ''}
        </td>
        <td>
          <span class="category-pill" style="background:${colStyle.bg};color:${colStyle.color}">
            ${escHtml(item.category)}
          </span>
        </td>
        <td>
          <div class="qty-ctrl">
            <button class="qty-btn" onclick="adjustQty('${item.id}', -1)">−</button>
            <span class="qty-num">${+item.qty.toFixed(2)}</span>
            <button class="qty-btn" onclick="adjustQty('${item.id}',  1)">+</button>
            <span class="item-unit">${escHtml(item.unit)}</span>
          </div>
        </td>
        <td>${item.price ? '₹' + Number(item.price).toLocaleString('en-IN') : '—'}</td>
        <td>${statusHtml}</td>
        <td>${formatExpiry(item.expiry)}</td>
        <td style="font-weight:500;color:var(--green-700)">
          ${value > 0 ? '₹' + value.toLocaleString('en-IN', { maximumFractionDigits: 0 }) : '—'}
        </td>
        <td>
          <div class="row-actions" style="justify-content:flex-end">
            <button class="icon-btn" title="Edit" onclick="openModal('${item.id}')">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"
                stroke-linecap="round" stroke-linejoin="round">
                <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/>
                <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/>
              </svg>
            </button>
            <button class="icon-btn delete" title="Delete" onclick="deleteItem('${item.id}')">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"
                stroke-linecap="round" stroke-linejoin="round">
                <polyline points="3 6 5 6 21 6"/>
                <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/>
                <path d="M10 11v6"/><path d="M14 11v6"/>
                <path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/>
              </svg>
            </button>
          </div>
        </td>
      </tr>`;
  }).join('');

  renderSortIndicators();
}

function renderSortIndicators() {
  ['name', 'qty', 'price', 'expiry'].forEach(f => {
    const el = document.getElementById('sort-ind-' + f);
    if (el) el.textContent = sortField === f ? (sortDir === 1 ? '↑' : '↓') : '';
  });
}

function renderAll() {
  renderCategoryFilter();
  renderStats();
  renderShoppingList();
  renderTable();
}

// ── Actions ──────────────────────────────────────────────────────────────────
function setCategory(cat) {
  activeCategory = cat;
  renderAll();
}

function setSort(field) {
  if (sortField === field) sortDir *= -1;
  else { sortField = field; sortDir = 1; }
  document.getElementById('sort-select').value = field;
  renderTable();
}

function adjustQty(id, delta) {
  const item = items.find(i => i.id === id);
  if (!item) return;
  item.qty = Math.max(0, +(item.qty + delta).toFixed(2));
  saveData();
  renderAll();
}

function deleteItem(id) {
  const item = items.find(i => i.id === id);
  if (!item) return;
  if (!confirm(`Delete "${item.name}"?`)) return;
  items = items.filter(i => i.id !== id);
  saveData();
  renderAll();
  toast(`"${item.name}" removed`, 'warn');
}

function clearOutOfStock() {
  const oos = items.filter(i => getStatus(i) === 'out');
  if (!oos.length) { toast('No out-of-stock items', 'warn'); return; }
  if (!confirm(`Remove ${oos.length} out-of-stock item(s)?`)) return;
  items = items.filter(i => getStatus(i) !== 'out');
  saveData();
  renderAll();
  toast(`Removed ${oos.length} item(s)`, 'success');
}

function toggleExpired() {
  showExpired = !showExpired;
  document.getElementById('expired-btn-label').textContent = showExpired ? 'Hide Expired' : 'Show Expired';
  renderTable();
}

function exportShoppingList() {
  const needy = items.filter(i => getStatus(i) === 'out' || getStatus(i) === 'low');
  if (!needy.length) { toast('Shopping list is empty!', 'warn'); return; }

  const lines = ['FreshCart - Shopping List', '='.repeat(30), ''];
  needy.forEach(i => {
    lines.push(`• ${i.name} (${i.category})`);
    if (i.threshold) lines.push(`  Need: ${i.threshold + 1} ${i.unit}`);
    if (i.price)     lines.push(`  Est:  ₹${((i.threshold || 1) * i.price).toFixed(0)}`);
    lines.push('');
  });
  lines.push('Generated: ' + new Date().toLocaleString('en-IN'));

  const blob = new Blob([lines.join('\n')], { type: 'text/plain' });
  const a    = document.createElement('a');
  a.href     = URL.createObjectURL(blob);
  a.download = 'shopping-list.txt';
  a.click();
  toast('Shopping list exported!', 'success');
}

// ── Modal ────────────────────────────────────────────────────────────────────
function openModal(id) {
  editId      = id || null;
  const item  = id ? items.find(i => i.id === id) : null;

  document.getElementById('modal-title').textContent       = item ? 'Edit Item' : 'Add Item';
  document.getElementById('modal-save-btn').textContent    = item ? 'Save Changes' : 'Add Item';
  document.getElementById('f-name').value                  = item ? item.name                : '';
  document.getElementById('f-category').value             = item ? item.category             : '';
  document.getElementById('f-qty').value                   = item ? item.qty                 : '';
  document.getElementById('f-unit').value                  = item ? item.unit                : 'kg';
  document.getElementById('f-price').value                 = item ? (item.price      || '')  : '';
  document.getElementById('f-threshold').value             = item ? (item.threshold  || '')  : '';
  document.getElementById('f-expiry').value                = item ? (item.expiry     || '')  : '';
  document.getElementById('f-supplier').value              = item ? (item.supplier   || '')  : '';
  document.getElementById('f-notes').value                 = item ? (item.notes      || '')  : '';

  document.getElementById('modal-overlay').classList.add('open');
  setTimeout(() => document.getElementById('f-name').focus(), 100);
}

function closeModal() {
  document.getElementById('modal-overlay').classList.remove('open');
  editId = null;
}

function handleOverlayClick(e) {
  if (e.target === document.getElementById('modal-overlay')) closeModal();
}

function saveItem() {
  const name      = document.getElementById('f-name').value.trim();
  const category  = document.getElementById('f-category').value;
  const qty       = parseFloat(document.getElementById('f-qty').value);
  const unit      = document.getElementById('f-unit').value;
  const price     = parseFloat(document.getElementById('f-price').value)     || 0;
  const threshold = parseFloat(document.getElementById('f-threshold').value) || 0;
  const expiry    = document.getElementById('f-expiry').value;
  const supplier  = document.getElementById('f-supplier').value.trim();
  const notes     = document.getElementById('f-notes').value.trim();

  if (!name)           { toast('Please enter item name', 'error'); document.getElementById('f-name').focus(); return; }
  if (!category)       { toast('Please select a category', 'error'); return; }
  if (isNaN(qty) || qty < 0) { toast('Please enter a valid quantity', 'error'); return; }

  if (editId) {
    const idx    = items.findIndex(i => i.id === editId);
    items[idx]   = { ...items[idx], name, category, qty, unit, price, threshold, expiry, supplier, notes };
    toast(`"${name}" updated`, 'success');
  } else {
    items.push({ id: uid(), name, category, qty, unit, price, threshold, expiry, supplier, notes });
    toast(`"${name}" added`, 'success');
  }

  saveData();
  closeModal();
  renderAll();
}

// ── Toast Notifications ──────────────────────────────────────────────────────
function toast(msg, type = 'success') {
  const icons = { success: '✓', error: '✕', warn: '!' };
  const el    = document.createElement('div');
  el.className = `toast ${type}`;
  el.innerHTML = `<span style="width:18px;height:18px;border-radius:50%;background:rgba(255,255,255,0.25);display:inline-flex;align-items:center;justify-content:center;font-size:11px;flex-shrink:0">${icons[type] || '✓'}</span> ${escHtml(msg)}`;
  document.getElementById('toast-container').appendChild(el);
  setTimeout(() => el.remove(), 3000);
}

// ── Keyboard Shortcuts ───────────────────────────────────────────────────────
document.addEventListener('keydown', e => {
  const inField = e.target.closest('input, select, textarea');

  if ((e.key === 'n' || e.key === 'N') && !inField) {
    openModal();
  }
  if (e.key === 'Escape') {
    closeModal();
  }
  if ((e.key === 'f' || e.key === 'F') && !inField) {
    document.getElementById('search-input').focus();
    e.preventDefault();
  }
});

// Sync sort dropdown with column header clicks
document.getElementById('sort-select').addEventListener('change', function () {
  sortField = this.value;
  sortDir   = 1;
  renderTable();
});

// ── Init ─────────────────────────────────────────────────────────────────────
loadData();
renderAll();

// Notify on load if items need attention
const expiredItems  = items.filter(i => isExpired(i));
const expiringItems = items.filter(i => isExpiringSoon(i));

if (expiredItems.length) {
  setTimeout(() => toast(`${expiredItems.length} item(s) have expired!`, 'error'), 500);
} else if (expiringItems.length) {
  setTimeout(() => toast(`${expiringItems.length} item(s) expiring within 7 days`, 'warn'), 500);
}
