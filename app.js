const TFS = ['1m','5m','15m','30m','1h','4h','1d','1w'];
let tf = '5m', sym = 'BTCUSDT', ws = null, loadId = 0;

const $ = id => document.getElementById(id);
const box = $('chart');

const chart = LightweightCharts.createChart(box, {
  layout: { background: { color: '#0e1116' }, textColor: '#7d8794' },
  grid: { vertLines: { color: '#1a2029' }, horzLines: { color: '#1a2029' } },
  timeScale: { timeVisible: true, secondsVisible: false, borderColor: '#2b323c' },
  rightPriceScale: { borderColor: '#2b323c' },
  crosshair: { mode: 0 }
});

const series = chart.addCandlestickSeries({
  upColor: '#26a69a', downColor: '#ef5350',
  wickUpColor: '#26a69a', wickDownColor: '#ef5350', borderVisible: false
});

new ResizeObserver(() =>
  chart.applyOptions({ width: box.clientWidth, height: box.clientHeight })
).observe(box);

// Botones de temporalidad
TFS.forEach(t => {
  const b = document.createElement('button');
  b.textContent = t;
  b.dataset.tf = t;
  b.onclick = () => { tf = t; load(); };
  $('tfs').appendChild(b);
});

$('sym').addEventListener('change', e => {
  sym = e.target.value.trim().toUpperCase();
  load();
});

function mark() {
  document.querySelectorAll('#tfs button')
    .forEach(b => b.classList.toggle('on', b.dataset.tf === tf));
}

async function load() {
  const id = ++loadId;
  mark();
  $('status').textContent = 'cargando…';
  if (ws) { ws.onclose = null; ws.close(); ws = null; }
  try {
    const r = await fetch(`https://api.binance.com/api/v3/klines?symbol=${sym}&interval=${tf}&limit=500`);
    if (!r.ok) throw new Error('HTTP ' + r.status);
    const rows = await r.json();
    if (id !== loadId) return; // el usuario ya cambió de plazo o símbolo
    series.setData(rows.map(k => ({
      time: k[0] / 1000, open: +k[1], high: +k[2], low: +k[3], close: +k[4]
    })));
    chart.timeScale().fitContent();
    live(id);
  } catch (e) {
    $('status').textContent = 'error: ' + e.message;
  }
}

function live(id) {
  ws = new WebSocket(`wss://stream.binance.com:9443/ws/${sym.toLowerCase()}@kline_${tf}`);
  ws.onopen = () => {
    if (id === loadId) $('status').textContent = `${sym} · ${tf} · en vivo`;
  };
  ws.onmessage = m => {
    if (id !== loadId) return;
    const k = JSON.parse(m.data).k;
    series.update({ time: k.t / 1000, open: +k.o, high: +k.h, low: +k.l, close: +k.c });
    $('price').textContent = (+k.c).toLocaleString();
  };
  ws.onclose = () => {
    if (id === loadId) $('status').textContent = 'desconectado';
  };
}

load();