// ══════════════════════════════
//   BACKEND SIMULATION (localStorage)
// ══════════════════════════════

const DB = {
  getUsers() { try { return JSON.parse(localStorage.getItem('if_users') || '{}'); } catch { return {}; } },
  saveUsers(u) { localStorage.setItem('if_users', JSON.stringify(u)); },
  getSession() { try { return JSON.parse(localStorage.getItem('if_session') || 'null'); } catch { return null; } },
  setSession(u) { localStorage.setItem('if_session', JSON.stringify(u)); },
  clearSession() { localStorage.removeItem('if_session'); },
  getUserInvoices(uid) { try { return JSON.parse(localStorage.getItem('if_inv_' + uid) || '[]'); } catch { return []; } },
  saveUserInvoices(uid, invs) { localStorage.setItem('if_inv_' + uid, JSON.stringify(invs)); }
};

function hashPass(p) {
  let h = 0;
  for (let i = 0; i < p.length; i++) { h = ((h << 5) - h) + p.charCodeAt(i); h |= 0; }
  return 'h_' + Math.abs(h).toString(36) + p.length;
}

function apiRegister(name, email, password) {
  const users = DB.getUsers();
  if (users[email]) return { ok: false, error: 'An account with this email already exists.' };
  if (password.length < 8) return { ok: false, error: 'Password must be at least 8 characters.' };
  const uid = 'u_' + Date.now().toString(36);
  users[email] = { uid, name, email, hash: hashPass(password), created: Date.now() };
  DB.saveUsers(users);
  return { ok: true, user: { uid, name, email } };
}

function apiLogin(email, password) {
  const users = DB.getUsers();
  const u = users[email];
  if (!u) return { ok: false, error: 'No account found with this email.' };
  if (u.hash !== hashPass(password)) return { ok: false, error: 'Incorrect password.' };
  return { ok: true, user: { uid: u.uid, name: u.name, email: u.email } };
}

// ══════════════════════════════
//   AUTH UI
// ══════════════════════════════

function switchAuthTab(tab) {
  document.getElementById('tab-login-btn').classList.toggle('active', tab === 'login');
  document.getElementById('tab-signup-btn').classList.toggle('active', tab === 'signup');
  document.getElementById('login-form').style.display = tab === 'login' ? '' : 'none';
  document.getElementById('signup-form').style.display = tab === 'signup' ? '' : 'none';
}

function togglePass(id, btn) {
  const el = document.getElementById(id);
  if (el.type === 'password') { el.type = 'text'; btn.textContent = '🙈'; }
  else { el.type = 'password'; btn.textContent = '👁'; }
}

function checkStrength(v) {
  const fill = document.getElementById('strength-fill');
  let score = 0;
  if (v.length >= 8) score++;
  if (/[A-Z]/.test(v)) score++;
  if (/[0-9]/.test(v)) score++;
  if (/[^A-Za-z0-9]/.test(v)) score++;
  const colors = ['#e05c5c','#e07c3c','#f0c040','#3ecf8e'];
  fill.style.width = (score * 25) + '%';
  fill.style.background = colors[score - 1] || '#e05c5c';
}

function doLogin() {
  const email = document.getElementById('login-email').value.trim();
  const pass = document.getElementById('login-pass').value;
  const err = document.getElementById('login-error');
  err.className = 'auth-error';
  if (!email || !pass) { err.textContent = 'Please fill in all fields.'; err.className = 'auth-error show'; return; }
  const res = apiLogin(email, pass);
  if (!res.ok) { err.textContent = res.error; err.className = 'auth-error show'; return; }
  DB.setSession(res.user);
  enterApp(res.user);
}

function doSignup() {
  const name = document.getElementById('signup-name').value.trim();
  const email = document.getElementById('signup-email').value.trim();
  const pass = document.getElementById('signup-pass').value;
  const pass2 = document.getElementById('signup-pass2').value;
  const err = document.getElementById('signup-error');
  const succ = document.getElementById('signup-success');
  err.className = 'auth-error'; succ.className = 'auth-success';
  if (!name || !email || !pass) { err.textContent = 'Please fill in all fields.'; err.className = 'auth-error show'; return; }
  if (pass !== pass2) { err.textContent = 'Passwords do not match.'; err.className = 'auth-error show'; return; }
  const res = apiRegister(name, email, pass);
  if (!res.ok) { err.textContent = res.error; err.className = 'auth-error show'; return; }
  succ.textContent = '✓ Account created! Signing you in...'; succ.className = 'auth-success show';
  DB.setSession(res.user);
  setTimeout(() => enterApp(res.user), 800);
}

function demoLogin() {
  const demoUser = { uid: 'demo_user', name: 'Demo User', email: 'demo@invoiceforge.app' };
  DB.setSession(demoUser);
  enterApp(demoUser);
}

function doLogout() {
  DB.clearSession();
  document.getElementById('app-screen').style.display = 'none';
  document.getElementById('auth-screen').style.display = 'flex';
  document.getElementById('login-pass').value = '';
  showToast('👋', 'Signed out successfully');
}

function enterApp(user) {
  document.getElementById('auth-screen').style.display = 'none';
  document.getElementById('app-screen').style.display = 'block';
  const initials = user.name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0,2);
  document.getElementById('nav-avatar').textContent = initials;
  document.getElementById('dd-avatar').textContent = initials;
  document.getElementById('nav-username').textContent = user.name.split(' ')[0];
  document.getElementById('dd-name').textContent = user.name;
  document.getElementById('dd-email').textContent = user.email;
  updateSavedCount(user.uid);
  initApp();
}

function toggleDropdown() {
  document.getElementById('user-dropdown').classList.toggle('open');
}
document.addEventListener('click', e => {
  const pill = document.querySelector('.user-pill');
  if (pill && !pill.contains(e.target)) document.getElementById('user-dropdown').classList.remove('open');
});

// ══════════════════════════════
//   SAVE / LOAD INVOICES
// ══════════════════════════════

function getCurrentUser() { return DB.getSession(); }

function saveInvoice() {
  const user = getCurrentUser();
  if (!user) return;
  const invs = DB.getUserInvoices(user.uid);
  const invNum = document.getElementById('invoiceNum')?.value || 'INV-???';
  const toName = document.getElementById('toName')?.value || 'Unknown Client';
  const cur = getCurrency();
  const sub = items.reduce((a, i) => a + i.qty * i.rate, 0);
  const taxPct = parseFloat(document.getElementById('taxRate')?.value) || 0;
  const discPct = parseFloat(document.getElementById('discount')?.value) || 0;
  const discAmt = sub * discPct / 100;
  const taxAmt = (sub - discAmt) * taxPct / 100;
  const total = sub - discAmt + taxAmt;

  const inv = {
    id: 'inv_' + Date.now(),
    num: invNum,
    client: toName,
    total: cur + formatNum(total),
    status: document.getElementById('statusSelect')?.value,
    date: document.getElementById('issueDate')?.value,
    saved: Date.now(),
    data: getFormSnapshot()
  };

  const idx = invs.findIndex(i => i.num === invNum);
  if (idx >= 0) invs[idx] = inv; else invs.unshift(inv);
  DB.saveUserInvoices(user.uid, invs);
  updateSavedCount(user.uid);
  showToast('💾', `Invoice ${invNum} saved!`);
}

function getFormSnapshot() {
  return {
    fromName: document.getElementById('fromName')?.value,
    fromTagline: document.getElementById('fromTagline')?.value,
    fromEmail: document.getElementById('fromEmail')?.value,
    fromPhone: document.getElementById('fromPhone')?.value,
    fromAddress: document.getElementById('fromAddress')?.value,
    toName: document.getElementById('toName')?.value,
    toEmail: document.getElementById('toEmail')?.value,
    toPhone: document.getElementById('toPhone')?.value,
    toAddress: document.getElementById('toAddress')?.value,
    invoiceNum: document.getElementById('invoiceNum')?.value,
    issueDate: document.getElementById('issueDate')?.value,
    dueDate: document.getElementById('dueDate')?.value,
    currency: document.getElementById('currency')?.value,
    taxRate: document.getElementById('taxRate')?.value,
    discount: document.getElementById('discount')?.value,
    notes: document.getElementById('notes')?.value,
    payInstructions: document.getElementById('payInstructions')?.value,
    status: document.getElementById('statusSelect')?.value,
    items: JSON.parse(JSON.stringify(items))
  };
}

function loadSnapshot(snap) {
  const fields = ['fromName','fromTagline','fromEmail','fromPhone','fromAddress','toName','toEmail','toPhone','toAddress','invoiceNum','issueDate','dueDate','currency','taxRate','discount','notes','payInstructions'];
  fields.forEach(f => { const el = document.getElementById(f); if (el && snap[f] !== undefined) el.value = snap[f]; });
  if (snap.status) document.getElementById('statusSelect').value = snap.status;
  items = snap.items || [];
  itemIdCounter = items.length ? Math.max(...items.map(i => i.id)) : 0;
  renderItems();
  updatePreview();
}

function updateSavedCount(uid) {
  const invs = DB.getUserInvoices(uid);
  document.getElementById('saved-count').textContent = invs.length;
}

function showSavedInvoices() {
  document.getElementById('user-dropdown').classList.remove('open');
  const user = getCurrentUser();
  if (!user) return;
  const invs = DB.getUserInvoices(user.uid);
  const panel = document.getElementById('saved-panel');
  const list = document.getElementById('saved-list');

  if (!invs.length) {
    list.innerHTML = '<div style="padding:24px;color:var(--text2);text-align:center;font-size:0.875rem;">No saved invoices yet. Click 💾 Save to save your first invoice.</div>';
  } else {
    list.innerHTML = invs.map(inv => `
      <div style="display:flex;align-items:center;justify-content:space-between;padding:14px 24px;border-bottom:1px solid var(--border);">
        <div style="display:flex;align-items:center;gap:14px;">
          <div style="font-family:'DM Mono',monospace;font-size:0.8rem;color:var(--accent)">${inv.num}</div>
          <div>
            <div style="font-size:0.875rem;font-weight:500;">${inv.client}</div>
            <div style="font-size:0.75rem;color:var(--text2);">${inv.date || 'No date'}</div>
          </div>
        </div>
        <div style="display:flex;align-items:center;gap:12px;">
          <div style="font-family:'DM Mono',monospace;font-size:0.9rem;color:var(--text)">${inv.total}</div>
          <span class="status-badge ${inv.status === 'paid' ? 'badge-paid' : inv.status === 'overdue' ? 'badge-overdue' : 'badge-pending'}" style="display:inline-flex;align-items:center;gap:5px;padding:3px 10px;border-radius:20px;font-size:0.7rem;font-weight:600;">${inv.status}</span>
          <button class="btn btn-ghost btn-sm" onclick="loadInvoice('${inv.id}')">Load</button>
          <button class="btn btn-danger btn-sm" onclick="deleteInvoice('${inv.id}')">✕</button>
        </div>
      </div>
    `).join('');
  }

  panel.style.display = 'block';
  panel.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function hideSavedPanel() { document.getElementById('saved-panel').style.display = 'none'; }

function loadInvoice(id) {
  const user = getCurrentUser();
  if (!user) return;
  const invs = DB.getUserInvoices(user.uid);
  const inv = invs.find(i => i.id === id);
  if (!inv || !inv.data) return;
  loadSnapshot(inv.data);
  hideSavedPanel();
  showToast('📄', `Loaded invoice ${inv.num}`);
}

function deleteInvoice(id) {
  const user = getCurrentUser();
  if (!user) return;
  let invs = DB.getUserInvoices(user.uid);
  invs = invs.filter(i => i.id !== id);
  DB.saveUserInvoices(user.uid, invs);
  updateSavedCount(user.uid);
  showSavedInvoices();
  showToast('🗑', 'Invoice deleted');
}

// ══════════════════════════════
//   APP INIT
// ══════════════════════════════

let items = [];
let itemIdCounter = 0;

function initApp() {
  const today = new Date();
  const due = new Date(today); due.setDate(due.getDate() + 30);
  document.getElementById('issueDate').value = fmt(today);
  document.getElementById('dueDate').value = fmt(due);
  document.getElementById('invoiceNum').value = 'INV-' + String(Math.floor(Math.random() * 900) + 100);
  items = []; itemIdCounter = 0;
  addItem('Website Design & Development', 1, 3500);
  addItem('SEO Optimization Package', 1, 800);
  addItem('Monthly Maintenance', 3, 150);
  document.getElementById('fromName').value = 'Acme Studio';
  document.getElementById('fromTagline').value = 'Creative Design Agency';
  document.getElementById('fromEmail').value = 'hello@acmestudio.io';
  document.getElementById('fromPhone').value = '+1 (555) 010-0200';
  document.getElementById('fromAddress').value = '123 Design Ave\nSan Francisco, CA 94107';
  document.getElementById('toName').value = 'Client Corp.';
  document.getElementById('toEmail').value = 'accounts@clientcorp.com';
  document.getElementById('toAddress').value = '456 Business Blvd\nNew York, NY 10001';
  document.getElementById('notes').value = 'Thank you for your business! Please make payment within 30 days.';
  document.getElementById('taxRate').value = '8.5';
  updatePreview();
}

function fmt(d) { return d.toISOString().split('T')[0]; }

function switchTab(el, name) {
  document.querySelectorAll('.tab').forEach(t => t.classList.remove('active'));
  el.classList.add('active');
  ['sender', 'client', 'settings'].forEach(t => {
    const el2 = document.getElementById('tab-' + t);
    if (el2) el2.style.display = t === name ? '' : 'none';
  });
}

function addItem(desc = '', qty = 1, rate = 0) {
  const id = ++itemIdCounter;
  items.push({ id, desc, qty, rate });
  renderItems();
  updatePreview();
}

function renderItems() {
  const list = document.getElementById('items-list');
  list.innerHTML = '';
  items.forEach((item, i) => {
    const row = document.createElement('div');
    row.className = 'item-row';
    const total = (item.qty * item.rate).toFixed(2);
    row.innerHTML = `
      <input value="${item.desc}" placeholder="Item description" oninput="items[${i}].desc=this.value;updateTotals();updatePreview()"/>
      <input type="number" value="${item.qty}" min="0" step="1" oninput="items[${i}].qty=parseFloat(this.value)||0;refreshTotal_${item.id}();updatePreview()" style="text-align:center"/>
      <input type="number" value="${item.rate}" min="0" step="0.01" oninput="items[${i}].rate=parseFloat(this.value)||0;refreshTotal_${item.id}();updatePreview()"/>
      <div class="item-total" id="itotal-${item.id}">${getCurrency()}${formatNum(total)}</div>
      <button class="remove-btn" onclick="removeItem(${item.id})">✕</button>
    `;
    window['refreshTotal_' + item.id] = () => {
      const t = (items[i].qty * items[i].rate).toFixed(2);
      const el = document.getElementById('itotal-' + item.id);
      if (el) el.textContent = getCurrency() + formatNum(t);
      updateTotals();
    };
    list.appendChild(row);
  });
  updateTotals();
}

function removeItem(id) {
  items = items.filter(i => i.id !== id);
  renderItems();
  updatePreview();
}

function getCurrency() { return document.getElementById('currency')?.value || '$'; }
function formatNum(n) { return parseFloat(n).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }

function updateTotals() {
  const cur = getCurrency();
  const sub = items.reduce((a, i) => a + i.qty * i.rate, 0);
  const discPct = parseFloat(document.getElementById('discount')?.value) || 0;
  const taxPct = parseFloat(document.getElementById('taxRate')?.value) || 0;
  const discAmt = sub * discPct / 100;
  const taxAmt = (sub - discAmt) * taxPct / 100;
  const total = sub - discAmt + taxAmt;
  document.getElementById('subtotalDisp').textContent = cur + formatNum(sub);
  const dr = document.getElementById('discountRow');
  if (discPct > 0) { dr.style.display = 'flex'; document.getElementById('discountLabel').textContent = `Discount (${discPct}%)`; document.getElementById('discountDisp').textContent = `-${cur}${formatNum(discAmt)}`; } else { dr.style.display = 'none'; }
  const tr = document.getElementById('taxRow');
  if (taxPct > 0) { tr.style.display = 'flex'; document.getElementById('taxLabel').textContent = `Tax (${taxPct}%)`; document.getElementById('taxDisp').textContent = cur + formatNum(taxAmt); } else { tr.style.display = 'none'; }
  document.getElementById('totalDisp').textContent = cur + formatNum(total);
}

function updatePreview() {
  updateTotals();
  const cur = getCurrency();
  const sub = items.reduce((a, i) => a + i.qty * i.rate, 0);
  const discPct = parseFloat(document.getElementById('discount')?.value) || 0;
  const taxPct = parseFloat(document.getElementById('taxRate')?.value) || 0;
  const discAmt = sub * discPct / 100;
  const taxAmt = (sub - discAmt) * taxPct / 100;
  const total = sub - discAmt + taxAmt;
  const status = document.getElementById('statusSelect')?.value || 'pending';
  const statusMap = { paid: ['inv-status-paid', '● PAID'], pending: ['inv-status-pending', '○ PENDING'], overdue: ['inv-status-overdue', '⚠ OVERDUE'] };
  const [statusCls, statusTxt] = statusMap[status];
  const fromName = document.getElementById('fromName')?.value || 'Your Business';
  const fromTagline = document.getElementById('fromTagline')?.value || '';
  const fromEmail = document.getElementById('fromEmail')?.value || '';
  const fromPhone = document.getElementById('fromPhone')?.value || '';
  const fromAddress = (document.getElementById('fromAddress')?.value || '').replace(/\n/g, '<br>');
  const toName = document.getElementById('toName')?.value || 'Client';
  const toEmail = document.getElementById('toEmail')?.value || '';
  const toPhone = document.getElementById('toPhone')?.value || '';
  const toAddress = (document.getElementById('toAddress')?.value || '').replace(/\n/g, '<br>');
  const invNum = document.getElementById('invoiceNum')?.value || 'INV-001';
  const issueDate = document.getElementById('issueDate')?.value || '';
  const dueDate = document.getElementById('dueDate')?.value || '';
  const notes = document.getElementById('notes')?.value || '';
  const payInstructions = document.getElementById('payInstructions')?.value || '';

  const itemsHTML = items.map(item => `
    <div class="inv-item-row">
      <div class="inv-item-desc">${item.desc || '—'}</div>
      <div class="inv-item-qty">${item.qty}</div>
      <div class="inv-item-rate">${cur}${formatNum(item.rate)}</div>
      <div class="inv-item-amt">${cur}${formatNum(item.qty * item.rate)}</div>
    </div>
  `).join('');

  const discRow = discPct > 0 ? `<div class="inv-totals-row"><span>Discount (${discPct}%)</span><span class="val" style="color:#3ecf8e">-${cur}${formatNum(discAmt)}</span></div>` : '';
  const taxRow2 = taxPct > 0 ? `<div class="inv-totals-row"><span>Tax (${taxPct}%)</span><span class="val">${cur}${formatNum(taxAmt)}</span></div>` : '';
  const notesHTML = notes ? `<div class="inv-notes"><strong style="color:#1a1a2e;font-size:0.7rem;text-transform:uppercase;letter-spacing:1px">Note:</strong> ${notes}${payInstructions ? '<br><strong style="color:#1a1a2e;font-size:0.7rem;text-transform:uppercase;letter-spacing:1px">Payment:</strong> ' + payInstructions : ''}</div>` : '';

  document.getElementById('invoice-preview').innerHTML = `
    <div class="inv-header">
      <div class="inv-logo-area">
        <div class="inv-company">${fromName}</div>
        ${fromTagline ? `<div class="inv-tagline">${fromTagline}</div>` : ''}
      </div>
      <div class="inv-badge-area">
        <div class="inv-word">INVOICE</div>
        <div class="inv-number">#${invNum}</div>
      </div>
    </div>
    <div class="inv-meta">
      <div class="inv-meta-item"><div class="meta-label">Issue Date</div><div class="meta-value">${issueDate || '—'}</div></div>
      <div class="inv-meta-item"><div class="meta-label">Due Date</div><div class="meta-value">${dueDate || '—'}</div></div>
      <div class="inv-meta-item"><div class="meta-label">Invoice No.</div><div class="meta-value">${invNum}</div></div>
      <div class="inv-meta-item"><div class="meta-label">Amount Due</div><div class="meta-value" style="color:#c49020">${cur}${formatNum(total)}</div></div>
    </div>
    <div class="inv-parties">
      <div>
        <div class="party-label from-label">From</div>
        <div class="party-name">${fromName}</div>
        <div class="party-details">${fromAddress}${fromAddress ? '<br>' : ''}${fromEmail}${fromEmail && fromPhone ? ' · ' : ''}${fromPhone}</div>
      </div>
      <div>
        <div class="party-label to-label">Bill To</div>
        <div class="party-name">${toName}</div>
        <div class="party-details">${toAddress}${toAddress ? '<br>' : ''}${toEmail}${toEmail && toPhone ? ' · ' : ''}${toPhone}</div>
      </div>
    </div>
    <div class="inv-items">
      <div class="inv-items-head"><span>Description</span><span>Qty</span><span>Rate</span><span style="text-align:right">Amount</span></div>
      ${itemsHTML || '<div class="inv-item-row" style="color:#8891aa;font-size:0.8rem;">No items added yet.</div>'}
    </div>
    <div class="inv-totals">
      <div class="inv-totals-box">
        <div class="inv-totals-row"><span>Subtotal</span><span class="val">${cur}${formatNum(sub)}</span></div>
        ${discRow}${taxRow2}
        <div class="inv-grand"><span>Total Due</span><span class="inv-grand-amt">${cur}${formatNum(total)}</span></div>
      </div>
    </div>
    ${notesHTML}
    <div class="inv-footer">
      <div class="inv-footer-txt">Generated by InvoiceForge · ${fromEmail || 'invoiceforge.app'}</div>
      <div class="inv-footer-status ${statusCls}">${statusTxt}</div>
    </div>
  `;

  items.forEach((item) => {
    const el = document.getElementById('itotal-' + item.id);
    if (el) el.textContent = cur + formatNum(item.qty * item.rate);
  });
}

async function downloadPDF() {
  const invNum = document.getElementById('invoiceNum')?.value || 'invoice';
  const preview = document.getElementById('invoice-preview');
  showToast('⏳', 'Generating PDF…');
  try {
    const canvas = await html2canvas(preview, {
      scale: 3, useCORS: true, backgroundColor: '#ffffff',
      logging: false, scrollX: 0, scrollY: 0
    });
    const imgData = canvas.toDataURL('image/png');
    const A4_W = 210, A4_H = 297;
    const { jsPDF } = window.jspdf;
    const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
    const canvasW = canvas.width, canvasH = canvas.height;
    const imgW = A4_W, imgH = A4_W * (canvasH / canvasW);
    if (imgH <= A4_H) {
      pdf.addImage(imgData, 'PNG', 0, 0, imgW, imgH);
    } else {
      const pageHeightPx = Math.floor(canvasW * (A4_H / A4_W));
      let yOffset = 0;
      while (yOffset < canvasH) {
        const sliceH = Math.min(pageHeightPx, canvasH - yOffset);
        const sliceCanvas = document.createElement('canvas');
        sliceCanvas.width = canvasW; sliceCanvas.height = sliceH;
        sliceCanvas.getContext('2d').drawImage(canvas, 0, -yOffset);
        const sliceImg = sliceCanvas.toDataURL('image/png');
        if (yOffset > 0) pdf.addPage();
        pdf.addImage(sliceImg, 'PNG', 0, 0, A4_W, (sliceH / canvasW) * A4_W);
        yOffset += sliceH;
      }
    }
    pdf.save(`invoice-${invNum}.pdf`);
    showToast('✓', 'PDF downloaded successfully!');
  } catch (e) {
    console.error('PDF error:', e);
    showToast('❌', 'PDF failed — trying print fallback…');
    setTimeout(() => {
      const content = document.getElementById('invoice-preview').outerHTML;
      const win = window.open('', '_blank', 'width=900,height=700');
      win.document.write(`<!DOCTYPE html><html><head>
        <link href="https://fonts.googleapis.com/css2?family=Playfair+Display:wght@400;700;900&family=DM+Mono:wght@300;400;500&family=DM+Sans:wght@300;400;500;600&display=swap" rel="stylesheet"/>
        <style>body{margin:0;padding:20px;background:#fff;font-family:'DM Sans',sans-serif;}${[...document.styleSheets].map(s=>{try{return[...s.cssRules].map(r=>r.cssText).join('\n')}catch{return''}}).join('\n')}</style>
        </head><body>${content}<script>window.onload=()=>{window.print();window.close();}<\/script></body></html>`);
      win.document.close();
    }, 500);
  }
}

function clearAll() {
  if (!confirm('Clear all data and start fresh?')) return;
  items = [];
  renderItems();
  ['fromName','fromTagline','fromEmail','fromPhone','fromAddress','toName','toEmail','toPhone','toAddress','notes','payInstructions'].forEach(id => { const el = document.getElementById(id); if (el) el.value = ''; });
  document.getElementById('taxRate').value = '0';
  document.getElementById('discount').value = '0';
  document.getElementById('invoiceNum').value = 'INV-001';
  updatePreview();
  showToast('✓', 'Cleared!');
}

function showToast(icon, msg, dur = 2500) {
  const t = document.getElementById('toast');
  document.getElementById('toast-icon').textContent = icon;
  document.getElementById('toast-msg').textContent = msg;
  t.classList.add('show');
  setTimeout(() => t.classList.remove('show'), dur);
}

window.addEventListener('DOMContentLoaded', () => {
  const session = DB.getSession();
  if (session) { enterApp(session); }
});