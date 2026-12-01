// ===== Yaha apni categories aur amounts badal sakte ho =====
const CATS = [
  ['Breakfast','🍳'],['Lunch','🍛'],['Dinner','🍽️'],['Chai/Snacks','☕'],
  ['Travel','🚌'],['Petrol','⛽'],['Friend ko diya','🤝'],['Udhaar wapas','↩️'],
  ['Recharge','📱'],['Shopping','🛍️'],['Medical','💊'],['Other','➕'],
];
const AMOUNTS = [10,15,20,50,70,80,100,150,200,300,500,1000];
// ==========================================================

const $ = id => document.getElementById(id);
const rs = n => '₹' + Math.round(n * 100) / 100;
const emoji = c => (CATS.find(x => x[0] === c) || [0, '💸'])[1];
const nowMonth = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' }).slice(0, 7);
const nowDate = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });

let month = nowMonth(), cat = null, toastTimer;

function toast(msg, undoFn) {
  const t = $('toast');
  t.innerHTML = '<span></span>';
  t.firstChild.textContent = msg;
  if (undoFn) {
    const b = document.createElement('button'); b.textContent = 'UNDO';
    b.onclick = () => { undoFn(); t.classList.remove('show'); };
    t.appendChild(b);
  }
  t.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('show'), 4000);
}

function shiftMonth(n) {
  let [y, m] = month.split('-').map(Number);
  m += n; if (m < 1) { m = 12; y--; } if (m > 12) { m = 1; y++; }
  month = `${y}-${String(m).padStart(2, '0')}`;
  load();
}

function buildButtons() {
  $('cats').innerHTML = '';
  CATS.forEach(([name, e]) => {
    const b = document.createElement('button');
    b.innerHTML = `<span class="e">${e}</span>${name}`;
    b.onclick = () => { cat = name; [...$('cats').children].forEach(x => x.classList.remove('sel')); b.classList.add('sel'); };
    $('cats').appendChild(b);
  });
  AMOUNTS.forEach(a => {
    const b = document.createElement('button');
    b.textContent = a; b.onclick = () => save(a);
    $('amts').appendChild(b);
  });
}

async function save(amount) {
  amount = Number(amount);
  if (!cat) return toast('Pehle category chuno 👆');
  if (!(amount > 0)) return toast('Amount daalo');
  try {
    const r = await fetch('/api/expenses', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ category: cat, amount, note: $('note').value.trim(), date: $('date').value || nowDate() }),
    });
    if (!r.ok) throw new Error();
    const { id } = await r.json();
    $('custom').value = ''; $('note').value = '';
    toast(`${emoji(cat)} ${cat} ${rs(amount)} add ho gaya`, async () => {
      await fetch('/api/expenses/' + id, { method: 'DELETE' }); load();
    });
    load();
  } catch { toast('Save nahi hua, internet/DB check karo'); }
}

async function del(id) {
  if (!confirm('Ye entry delete karni hai?')) return;
  await fetch('/api/expenses/' + id, { method: 'DELETE' }); load();
}

function monthName(m) {
  const [y, mm] = m.split('-').map(Number);
  return new Date(y, mm - 1, 1).toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });
}

async function load() {
  $('monthLabel').textContent = monthName(month);
  try {
    const d = await (await fetch('/api/summary?month=' + month)).json();
    if (d.error) throw new Error(d.error);
    $('total').textContent = rs(d.total);
    $('today').textContent = rs(d.today);
    $('week').textContent = rs(d.week);

    $('breakdown').innerHTML = d.categories.length ? '' : '<div class="empty">Abhi koi kharcha nahi</div>';
    d.categories.forEach(c => {
      const el = document.createElement('div'); el.style.marginBottom = '10px';
      el.innerHTML = `<div class="row" style="border:0;padding:0"><span class="e">${emoji(c.category)}</span><span class="m"></span><b>${rs(c.amount)}</b></div><div class="bar"><i style="width:${(c.amount / d.total) * 100}%"></i></div>`;
      el.querySelector('.m').textContent = c.category;
      $('breakdown').appendChild(el);
    });

    const list = $('list'); list.innerHTML = d.expenses.length ? '' : '<div class="empty">Koi entry nahi</div>';
    const days = {};
    d.expenses.forEach(x => (days[x.date] = days[x.date] || []).push(x));
    Object.keys(days).forEach(date => {
      const sum = days[date].reduce((s, x) => s + x.amount, 0);
      const h = document.createElement('div'); h.className = 'dayhead';
      h.innerHTML = '<span></span><b></b>';
      h.children[0].textContent = new Date(date + 'T00:00:00').toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' });
      h.children[1].textContent = rs(sum);
      list.appendChild(h);
      days[date].forEach(x => {
        const r = document.createElement('div'); r.className = 'row';
        r.innerHTML = `<span class="e">${emoji(x.category)}</span><div class="m"><span></span><small></small></div><b>${rs(x.amount)}</b><button class="x">✕</button>`;
        r.querySelector('.m span').textContent = x.category;
        r.querySelector('small').textContent = x.note || '';
        r.querySelector('.x').onclick = () => del(x.id);
        list.appendChild(r);
      });
    });
  } catch (e) { toast('Data load nahi hua: ' + e.message); }
}

$('prev').onclick = () => shiftMonth(-1);
$('next').onclick = () => shiftMonth(1);
$('addBtn').onclick = () => save($('custom').value);
$('custom').addEventListener('keydown', e => { if (e.key === 'Enter') save($('custom').value); });
$('date').value = nowDate();
buildButtons(); load();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js');
