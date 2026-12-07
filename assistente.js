// Assistente LB (07/12/2026) — janela de chat com IA no sistema. Só Lincoln, Carol e Lídia (o servidor confere de novo).
// Backend: lb-shopee-gmv/api/assistente.js. Alteração em loja só pelo botão Confirmar (a IA não confirma sozinha).
import { getApps } from 'https://www.gstatic.com/firebasejs/10.13.0/firebase-app.js';
import { getAuth, onAuthStateChanged } from 'https://www.gstatic.com/firebasejs/10.13.0/firebase-auth.js';

const API = 'https://lb-shopee-gmv.vercel.app/api/assistente';
const EQUIPE = ['lincoln@lbmarketplace.com.br', 'caroline@lbmarketplace.com.br', 'lidia@lbmarketplace.com.br'];
const S = { id: null, enviando: false, aberto: false, user: null, tarefa: null, vistos: new Set(), poll: null };
const ADMINS = ['lincoln@lbmarketplace.com.br', 'caroline@lbmarketplace.com.br'];
const ehAdmin = () => ADMINS.includes(String(S.user?.email || '').toLowerCase());
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const ROT = { buscar_conhecimento: 'consultou a base', faturamento_hoje: 'faturamento de hoje', faturamento_cliente: 'faturamento do cliente', resumo_operacao: 'resumo da operação', listar_clientes: 'clientes', buscar_produto: 'buscou produto', consultar_pedido: 'consultou pedido', ler_cliente: 'leu a ficha', planejar_alteracao: 'planejou alteração', ler_firestore: 'leu o banco', web_search: 'pesquisou na web', propor_tarefa: 'propôs tarefa pro Executor' };

// markdown simples (seguro: escapa tudo antes)
function md(t) {
  const linhas = esc(t).split('\n'); let html = '', lista = false;
  const inl = (s) => s.replace(/`([^`]+)`/g, '<code>$1</code>').replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>').replace(/(^|[\s(])\*([^*\s][^*]*)\*/g, '$1<i>$2</i>')
    .replace(/(https:\/\/[^\s<)]+)/g, '<a href="$1" target="_blank" rel="noopener">$1</a>');
  for (const l of linhas) {
    const m = l.match(/^\s*(?:[-•*]|\d+[.)])\s+(.*)$/);
    if (m) { if (!lista) { html += '<ul>'; lista = true; } html += `<li>${inl(m[1])}</li>`; continue; }
    if (lista) { html += '</ul>'; lista = false; }
    const h = l.match(/^#{1,4}\s+(.*)$/);
    html += h ? `<div class="as-h">${inl(h[1])}</div>` : l.trim() ? `<p>${inl(l)}</p>` : '';
  }
  return html + (lista ? '</ul>' : '');
}

const CSS = `
#asBtn{position:fixed;right:24px;bottom:24px;z-index:9998;width:54px;height:54px;border-radius:50%;border:1px solid var(--ds-accent);background:var(--ds-accent);color:var(--ds-on-accent);box-shadow:var(--ds-shadow-pop);cursor:pointer;display:flex;align-items:center;justify-content:center}
#asBtn svg{width:24px;height:24px}
#asPainel{position:fixed;right:24px;bottom:90px;z-index:9999;width:440px;max-width:calc(100vw - 24px);height:680px;max-height:calc(100vh - 110px);background:var(--ds-surface);color:var(--ds-text);border:1px solid var(--ds-border);border-radius:var(--ds-radius);box-shadow:var(--ds-shadow-pop);display:none;flex-direction:column;font-family:var(--ds-font);overflow:hidden}
#asPainel.on{display:flex}
#asPainel .as-cab{display:flex;align-items:center;gap:8px;padding:12px 14px;border-bottom:1px solid var(--ds-border)}
#asPainel .as-cab b{flex:1;font-size:15px;font-weight:600}
#asPainel .as-cab button{background:none;border:1px solid var(--ds-border);color:var(--ds-text-2);border-radius:var(--ds-radius-sm);padding:5px 9px;font:500 12px var(--ds-font);cursor:pointer}
#asPainel .as-cab button:hover{background:var(--ds-hover)}
#asMsgs{flex:1;overflow-y:auto;padding:14px;display:flex;flex-direction:column;gap:10px}
.as-m{max-width:92%;font-size:14px;line-height:1.5;padding:9px 12px;border-radius:var(--ds-radius-sm);word-wrap:break-word}
.as-m p{margin:0 0 6px}.as-m p:last-child{margin:0}.as-m ul{margin:4px 0 6px 18px;padding:0}.as-m li{margin:2px 0}
.as-m code{background:var(--ds-surface-2);padding:1px 5px;border-radius:4px;font-size:12.5px}
.as-m a{color:var(--ds-accent-text)}
.as-m .as-h{font-weight:600;margin:6px 0 4px}
.as-eu{align-self:flex-end;background:var(--ds-accent-soft);color:var(--ds-text)}
.as-ia{align-self:flex-start;background:var(--ds-surface-2)}
.as-nota{align-self:center;background:none;border:1px dashed var(--ds-border-strong);color:var(--ds-text-2);font-size:12.5px;white-space:pre-wrap}
.as-usou{font-size:11.5px;color:var(--ds-text-3);margin-bottom:4px}
.as-plano{align-self:stretch;border:1px solid var(--ds-warn);border-radius:var(--ds-radius-sm);padding:10px 12px;font-size:13px;background:var(--ds-surface)}
.as-plano pre{white-space:pre-wrap;font:12.5px/1.45 var(--ds-font);margin:0 0 8px;max-height:220px;overflow:auto}
.as-plano button,.as-limite button{background:var(--ds-accent);color:var(--ds-on-accent);border:0;border-radius:var(--ds-radius-sm);padding:8px 14px;font:600 13px var(--ds-font);cursor:pointer}
.as-plano button:disabled{opacity:.5;cursor:default}
.as-tarefa{align-self:stretch;border:1px solid var(--ds-accent);border-radius:var(--ds-radius-sm);padding:10px 12px;font-size:13px;background:var(--ds-surface)}
.as-tarefa b{display:block;margin-bottom:4px}
.as-tarefa pre{white-space:pre-wrap;font:12.5px/1.45 var(--ds-font);margin:0 0 8px;max-height:160px;overflow:auto;color:var(--ds-text-2)}
.as-tarefa button,.as-ok button{background:var(--ds-accent);color:var(--ds-on-accent);border:0;border-radius:var(--ds-radius-sm);padding:8px 14px;font:600 13px var(--ds-font);cursor:pointer;margin-right:6px}
.as-tarefa button:disabled,.as-ok button:disabled{opacity:.5;cursor:default}
.as-ok button.neg{background:var(--ds-surface-2);color:var(--ds-text);border:1px solid var(--ds-border)}
.as-ok{align-self:stretch;border:1px solid var(--ds-warn);border-radius:var(--ds-radius-sm);padding:10px 12px;font-size:13px}
.as-ok code{display:block;white-space:pre-wrap;margin:6px 0 8px;font-size:12px}
.as-fer{align-self:flex-start;font-size:12px;color:var(--ds-text-3);font-family:var(--ds-font-mono,monospace);max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
#asStatus{display:none;padding:7px 14px;border-bottom:1px solid var(--ds-border);font-size:12.5px;color:var(--ds-text-2);align-items:center;gap:8px}
#asStatus.on{display:flex}#asStatus span{flex:1}
#asStatus button{background:none;border:1px solid var(--ds-border);color:var(--ds-text-2);border-radius:var(--ds-radius-sm);padding:3px 8px;font:500 12px var(--ds-font);cursor:pointer}
.as-pens{align-self:flex-start;color:var(--ds-text-3);font-size:13px}
.as-erro{align-self:stretch;color:var(--ds-neg);font-size:13px}
.as-limite{align-self:stretch;border:1px solid var(--ds-neg);border-radius:var(--ds-radius-sm);padding:10px 12px;font-size:13px}
.as-vazio{color:var(--ds-text-2);font-size:13.5px;line-height:1.6}
.as-vazio button{display:block;width:100%;text-align:left;margin-top:6px;background:var(--ds-surface-2);border:1px solid var(--ds-border);color:var(--ds-text);border-radius:var(--ds-radius-sm);padding:8px 10px;font:13px var(--ds-font);cursor:pointer}
.as-vazio button:hover{background:var(--ds-hover)}
#asHist{position:absolute;inset:49px 0 0 0;background:var(--ds-surface);overflow-y:auto;padding:8px;display:none}
#asHist.on{display:block}
#asHist button{display:block;width:100%;text-align:left;background:none;border:0;border-bottom:1px solid var(--ds-border);color:var(--ds-text);padding:10px 8px;font:13.5px var(--ds-font);cursor:pointer}
#asHist button:hover{background:var(--ds-hover)}
#asHist em{display:block;font-style:normal;font-size:11.5px;color:var(--ds-text-3)}
.as-rod{border-top:1px solid var(--ds-border);padding:10px;display:flex;gap:8px;align-items:flex-end}
.as-rod textarea{flex:1;resize:none;min-height:40px;max-height:160px;background:var(--ds-bg);color:var(--ds-text);border:1px solid var(--ds-border-strong);border-radius:var(--ds-radius-sm);padding:9px 10px;font:14px/1.4 var(--ds-font)}
.as-rod button{background:var(--ds-accent);color:var(--ds-on-accent);border:0;border-radius:var(--ds-radius-sm);padding:10px 14px;font:600 14px var(--ds-font);cursor:pointer}
.as-rod button:disabled{opacity:.5;cursor:default}
@media (max-width:600px){#asPainel{right:0;bottom:0;width:100vw;max-width:100vw;height:100dvh;max-height:100dvh;border-radius:0}#asBtn{bottom:76px;right:14px}}
`;

const ICONE = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l1.9 4.6L18.5 9.5l-4.6 1.9L12 16l-1.9-4.6L5.5 9.5l4.6-1.9z"/><path d="M19 15l.8 2 2 .8-2 .8-.8 2-.8-2-2-.8 2-.8z"/></svg>';
const SUGESTOES = ['Quanto a LB faturou hoje e quem mais vendeu?', 'O que precisa de ação nas lojas agora?', 'Como funciona a etiqueta com declaração no ERP?', 'Quais são as regras da Roma Aviamentos?'];

function montar() {
  if (document.getElementById('asBtn')) return;
  const st = document.createElement('style'); st.textContent = CSS; document.head.append(st);
  const btn = document.createElement('button'); btn.id = 'asBtn'; btn.title = 'Assistente LB'; btn.setAttribute('aria-label', 'Assistente LB'); btn.innerHTML = ICONE;
  const p = document.createElement('div'); p.id = 'asPainel';
  p.innerHTML = `<div class="as-cab"><b>Assistente LB</b><button id="asNova" title="Nova conversa">Nova</button><button id="asVerHist" title="Conversas anteriores">Conversas</button><button id="asVerTar" title="Tarefas do Executor LB na nuvem" style="display:none">Tarefas</button><button id="asFechar" aria-label="Fechar">✕</button></div>
  <div id="asStatus"><span></span><button id="asParar">Parar</button><button id="asSair">Sair</button></div><div id="asHist"></div><div id="asMsgs"></div>
  <div class="as-rod"><textarea id="asTxt" rows="1" placeholder="Pergunte qualquer coisa da LB ou do ERP…"></textarea><button id="asEnviar">Enviar</button></div>`;
  document.body.append(btn, p);
  btn.onclick = () => { S.aberto = !S.aberto; p.classList.toggle('on', S.aberto); if (S.aberto) { if (!document.getElementById('asMsgs').children.length) vazio(); document.getElementById('asTxt').focus(); } };
  p.querySelector('#asFechar').onclick = () => { S.aberto = false; p.classList.remove('on'); };
  p.querySelector('#asNova').onclick = () => { sairTarefa(); S.id = null; document.getElementById('asHist').classList.remove('on'); vazio(); };
  if (ehAdmin()) p.querySelector('#asVerTar').style.display = '';
  p.querySelector('#asVerTar').onclick = listaTarefas;
  p.querySelector('#asSair').onclick = () => { sairTarefa(); vazio(); };
  p.querySelector('#asParar').onclick = async () => { if (!S.tarefa) return; try { await api('tarefa_parar', { id: S.tarefa }); add('Pedido de parar enviado.', 'as-m as-nota'); } catch (e) { add(esc(e.message), 'as-erro'); } };
  p.querySelector('#asVerHist').onclick = historico;
  const ta = p.querySelector('#asTxt');
  ta.oninput = () => { ta.style.height = 'auto'; ta.style.height = Math.min(160, ta.scrollHeight) + 'px'; };
  ta.onkeydown = (e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); enviar(); } };
  p.querySelector('#asEnviar').onclick = () => enviar();
}

const caixa = () => document.getElementById('asMsgs');
const rolar = () => { const c = caixa(); c.scrollTop = c.scrollHeight; };
function add(html, cls) { const d = document.createElement('div'); d.className = cls; d.innerHTML = html; caixa().append(d); rolar(); return d; }
function vazio() {
  caixa().innerHTML = '';
  const d = add(`Oi${S.user ? ', ' + esc(nomeCurto()) : ''}! Sei tudo do sistema da LB e do Seller ERP e consulto as lojas ao vivo. Alteração de estoque, preço, relâmpago ou Ads só acontece quando você aperta <b>Confirmar</b>.${SUGESTOES.map((s) => `<button>${esc(s)}</button>`).join('')}`, 'as-vazio');
  d.querySelectorAll('button').forEach((b) => (b.onclick = () => enviar(b.textContent)));
}
const nomeCurto = () => ({ 'lincoln@lbmarketplace.com.br': 'patrão', 'caroline@lbmarketplace.com.br': 'Carol', 'lidia@lbmarketplace.com.br': 'Lídia' })[S.user?.email] || '';
function msgIa(r) { return (r.usou?.length ? `<div class="as-usou">${esc([...new Set(r.usou.map((u) => ROT[u] || u))].join(' · '))}</div>` : '') + (r.texto ? md(r.texto) : ''); }
function plano(pl) {
  const d = add(`<pre>${esc(pl.texto)}</pre><button>Confirmar</button>`, 'as-plano');
  const b = d.querySelector('button');
  b.onclick = async () => {
    b.disabled = true; b.textContent = 'Aplicando…';
    try { const r = await api('confirmar', { id: S.id, codigo: pl.codigo }); add(esc(r.texto || r.erro || '—'), 'as-m as-nota'); b.textContent = r.ok ? 'Feito' : 'Não deu'; }
    catch (e) { add(esc(e.message), 'as-erro'); b.disabled = false; b.textContent = 'Confirmar'; }
  };
}

async function api(acao, corpo, get) {
  const tk = await S.user.getIdToken();
  const url = `${API}?acao=${acao}${get ? '&' + new URLSearchParams(get) : ''}`;
  const r = await fetch(url, corpo ? { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + tk }, body: JSON.stringify(corpo) } : { headers: { Authorization: 'Bearer ' + tk } });
  const d = await r.json().catch(() => ({ ok: false, erro: `Erro ${r.status}` }));
  if (r.status >= 500 || r.status === 403) throw new Error(d.erro || `Erro ${r.status}`);
  return d;
}

function contexto() {
  const tela = document.querySelector('.nav-item.active')?.textContent?.trim().replace(/\s+/g, ' ').slice(0, 60) || '';
  const sel = document.getElementById('ljSel');
  const naLoja = sel && sel.offsetParent !== null && sel.value;
  return { tela, clienteTela: naLoja ? sel.options[sel.selectedIndex]?.textContent?.trim() : '' };
}

async function enviar(txt, forcar) {
  const ta = document.getElementById('asTxt');
  const texto = String(txt ?? ta.value).trim(); if (!texto || S.enviando) return;
  if (S.tarefa) { // dentro de uma tarefa: a mensagem vai pro Executor
    ta.value = ''; ta.oninput();
    try { const r = await api('tarefa_msg', { id: S.tarefa, texto }); if (!r.ok) add(esc(r.erro), 'as-erro'); else puxar(); } catch (e) { add(esc(e.message), 'as-erro'); }
    return;
  }
  if (!forcar) { if (caixa().querySelector('.as-vazio')) caixa().innerHTML = ''; add(esc(texto).replace(/\n/g, '<br>'), 'as-m as-eu'); ta.value = ''; ta.oninput(); }
  S.enviando = true; document.getElementById('asEnviar').disabled = true;
  const t0 = Date.now(); const pens = add('Pensando…', 'as-pens');
  const tic = setInterval(() => { const s = Math.round((Date.now() - t0) / 1000); pens.textContent = s < 8 ? 'Pensando…' : s < 40 ? `Consultando… ${s}s` : `Ainda trabalhando… ${s}s`; }, 1000);
  try {
    const r = await api('enviar', { id: S.id, texto, ...contexto(), ...(forcar ? { forcar: true } : {}) });
    if (!r.ok && r.limite === true) {
      const d = add(`${esc(r.erro)}${S.user.email !== 'lidia@lbmarketplace.com.br' ? '<br><br><button>Seguir mesmo assim</button>' : ''}`, 'as-limite');
      const b = d.querySelector('button'); if (b) b.onclick = () => { d.remove(); enviar(texto, true); };
      return;
    }
    if (!r.ok) { add(esc(r.erro || 'Não deu.'), 'as-erro'); return; }
    S.id = r.id;
    for (const m of r.respostas || []) if (m.texto || m.usou?.length) add(msgIa(m), 'as-m as-ia');
    for (const pl of r.planos || []) plano(pl);
    for (const tf of r.tarefas || []) cartaoTarefa(tf);
    if (r.recusou) add('A IA não quis responder isso.', 'as-erro');
    if (r.incompleto) add('Parei no meio (tempo). Mande "continua" que eu sigo.', 'as-m as-nota');
  } catch (e) { add(esc(e.message), 'as-erro'); }
  finally { clearInterval(tic); pens.remove(); S.enviando = false; document.getElementById('asEnviar').disabled = false; }
}

// ===== Executor LB (agente na nuvem) =====
function cartaoTarefa(tf) {
  const d = add(`<b>Tarefa pro Executor LB: ${esc(tf.titulo)}</b><pre>${esc(tf.pedido)}</pre><div style="font-size:12px;color:var(--ds-text-3);margin-bottom:8px">Repositórios: ${esc((tf.repos || []).join(', '))} · limite US$ 15 por tarefa</div><button>Executar na nuvem</button>`, 'as-tarefa');
  const b = d.querySelector('button');
  b.onclick = async () => {
    b.disabled = true; b.textContent = 'Começando…';
    try {
      const r = await api('tarefa_criar', { titulo: tf.titulo, pedido: tf.pedido, repos: tf.repos, conversa: S.id });
      if (!r.ok) { add(esc(r.erro), 'as-erro'); b.disabled = false; b.textContent = 'Executar na nuvem'; return; }
      b.textContent = 'Rodando'; abrirTarefa(r.id);
    } catch (e) { add(esc(e.message), 'as-erro'); b.disabled = false; b.textContent = 'Executar na nuvem'; }
  };
}
const STATUS = { running: 'trabalhando…', rescheduling: 'retomando…', end_turn: 'terminou — pode mandar mais coisa', requires_action: 'esperando o seu OK', budget_reached: 'parou no limite de gasto', terminated: 'encerrada', idle: 'parada' };
function sairTarefa() { S.tarefa = null; clearTimeout(S.poll); S.poll = null; document.getElementById('asStatus')?.classList.remove('on'); }
function abrirTarefa(id) {
  sairTarefa(); document.getElementById('asHist').classList.remove('on');
  S.tarefa = id; S.vistos = new Set(); caixa().innerHTML = '';
  const st = document.getElementById('asStatus'); st.classList.add('on'); st.querySelector('span').textContent = 'Executor LB · carregando…';
  puxar();
}
function itemTarefa(x) {
  if (x.tipo === 'msg') return add(md(x.texto), 'as-m as-ia');
  if (x.tipo === 'eu') return add(esc(x.texto.replace(/<contexto>[\s\S]*?<\/contexto>\s*/g, '')).replace(/\n/g, '<br>'), 'as-m as-eu');
  if (x.tipo === 'erro') return add(esc(x.texto), 'as-erro');
  if (x.tipo === 'ferramenta' && x.pedeOk && !x.respondido) {
    const d = add(`Pede o seu OK pra: <b>${esc(x.nome)}</b><code>${esc(x.det)}</code><button>Permitir</button><button class="neg">Negar</button>`, 'as-ok');
    const [sim, nao] = d.querySelectorAll('button');
    const responder = async (permitir) => { sim.disabled = nao.disabled = true; try { const r = await api('tarefa_ok', { id: S.tarefa, tool_use_id: x.id, permitir }); (permitir ? sim : nao).textContent = r.ok ? (permitir ? 'Permitido' : 'Negado') : 'Não deu'; puxar(); } catch (e) { add(esc(e.message), 'as-erro'); sim.disabled = nao.disabled = false; } };
    sim.onclick = () => responder(true); nao.onclick = () => responder(false);
    return d;
  }
  if (x.tipo === 'ferramenta') return add(esc(`${x.nome}${x.det ? ' · ' + x.det : ''}`), 'as-fer');
  return null;
}
async function puxar() {
  const id = S.tarefa; if (!id) return; clearTimeout(S.poll);
  try {
    const r = await api('tarefa', null, { id });
    if (S.tarefa !== id) return;
    if (!r.ok) { add(esc(r.erro), 'as-erro'); return; }
    for (const x of r.itens || []) { if (S.vistos.has(x.id) || !x.id) continue; S.vistos.add(x.id); itemTarefa(x); }
    const custo = r.custoUSD != null ? ` · US$ ${r.custoUSD.toFixed(2)} de ${r.orcamentoUSD}` : '';
    document.querySelector('#asStatus span').textContent = `Executor LB · ${esc(r.titulo)} · ${STATUS[r.status] || r.status}${custo}`;
    const ativo = ['running', 'rescheduling', 'requires_action'].includes(r.status);
    S.poll = setTimeout(puxar, ativo ? 4000 : 20000);
  } catch (e) { if (S.tarefa === id) S.poll = setTimeout(puxar, 10000); }
}
async function listaTarefas() {
  const h = document.getElementById('asHist');
  h.classList.add('on'); h.innerHTML = '<div class="as-pens" style="padding:10px">Carregando…</div>';
  try {
    const r = await api('tarefas');
    h.innerHTML = (r.tarefas || []).map((c) => `<button data-id="${esc(c.id)}">${esc(c.titulo)}<em>${new Date(c.criadoEm).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })} · ${esc(STATUS[c.status] || c.status)}</em></button>`).join('') || '<div class="as-vazio" style="padding:10px">Nenhuma tarefa ainda. Peça no chat algo de código ou várias etapas que o assistente propõe a tarefa.</div>';
    h.querySelectorAll('[data-id]').forEach((b) => (b.onclick = () => abrirTarefa(b.dataset.id)));
  } catch (e) { h.innerHTML = `<div class="as-erro" style="padding:10px">${esc(e.message)}</div>`; }
}

async function historico() {
  const h = document.getElementById('asHist');
  if (h.classList.toggle('on') === false) return;
  h.innerHTML = '<div class="as-pens" style="padding:10px">Carregando…</div>';
  try {
    const r = await api('conversas');
    h.innerHTML = (r.conversas || []).map((c) => `<button data-id="${esc(c.id)}">${esc(c.titulo)}<em>${c.atualizadoEm ? new Date(c.atualizadoEm).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : ''}</em></button>`).join('') || '<div class="as-vazio" style="padding:10px">Nenhuma conversa ainda.</div>';
    h.querySelectorAll('[data-id]').forEach((b) => (b.onclick = () => abrir(b.dataset.id)));
  } catch (e) { h.innerHTML = `<div class="as-erro" style="padding:10px">${esc(e.message)}</div>`; }
}
async function abrir(id) {
  sairTarefa(); document.getElementById('asHist').classList.remove('on');
  caixa().innerHTML = '<div class="as-pens">Abrindo…</div>';
  try {
    const r = await api('abrir', null, { id });
    caixa().innerHTML = ''; S.id = id;
    for (const m of r.mensagens || []) add(m.de === 'eu' ? esc(m.texto).replace(/\n/g, '<br>') : m.de === 'nota' ? esc(m.texto) : msgIa(m), m.de === 'eu' ? 'as-m as-eu' : m.de === 'nota' ? 'as-m as-nota' : 'as-m as-ia');
  } catch (e) { caixa().innerHTML = `<div class="as-erro">${esc(e.message)}</div>`; }
}

// espera o app do Firebase do sistema e só mostra pra equipe interna (fora do portal do cliente / comercial / conexão)
const t = setInterval(() => {
  if (!getApps().length) return; clearInterval(t);
  onAuthStateChanged(getAuth(getApps()[0]), (u) => setTimeout(() => { // espera o sistema marcar o modo (portal/comercial…)
    const fora = ['modo-portal', 'modo-comercial', 'modo-conexao', 'modo-revisor'].some((c) => document.body.classList.contains(c));
    S.user = u && EQUIPE.includes(String(u.email).toLowerCase()) && !fora ? u : null;
    // pra quem usa o Assistente LB, ele entra no lugar da bolha antiga da LBIA (o resto da equipe continua com a LBIA)
    const lbia = document.getElementById('lbiaBubbleBtn'); if (lbia) lbia.style.display = S.user ? 'none' : '';
    if (S.user) { document.getElementById('lbiaPanel')?.classList.add('hidden'); montar(); }
    else { document.getElementById('asBtn')?.remove(); document.getElementById('asPainel')?.remove(); }
  }, 1200));
}, 300);
