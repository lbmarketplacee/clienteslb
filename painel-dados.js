// Contas do Dashboard novo (24/12/2026). Funções puras, testadas em tests/painel.test.mjs.
// ---- cópia de lb-shopee-gmv/lib/resumo.js (analisarCliente) e lojaPausada: mudou lá, copiar aqui (o teste compara) ----
const msP = (v) => (v?.toMillis ? v.toMillis() : v?._seconds ? v._seconds * 1000 : Number(v) || 0);
const lojaPausada = (c, agora) => c?.ofertaRelampagoAuto === false || msP(c?.ofertaRelampagoPausadaAte) > agora;
const DIA = 86400000;
// "AAAA-MM-DDTHH:mm" (horário de Brasília) ou só a data → ms
export function msBRT(v) {
  if (!v) return null;
  const s = String(v); const m = s.match(/^(\d{4}-\d{2}-\d{2})(?:T(\d{2}:\d{2}))?/);
  return m ? Date.parse(`${m[1]}T${m[2] || '23:59'}:00-03:00`) : null;
}
const temShopee = (c) => !!(c.shopeeErpShopId || c.shopeeMktShopId);
const temTiktok = (c) => !!c.tiktokShopCipher;
const ERRO_CONEXAO = /refresh_token|token.*(expir|inv[aá]lid)|expired|reconect|invalid_access_token|error_auth/i;

export function analisarCliente(c, agora) {
  const p = []; // problemas: {tipo, texto, grave}
  const fim = (v) => msBRT(v);
  const dias = (ms) => Math.ceil((ms - agora) / DIA);
  if (temShopee(c)) {
    if (c.shopeeAdsShopId && c.adsSaldoAtual != null && Number(c.adsSaldoAtual) <= 0) p.push({ tipo: 'ads_zerado', texto: 'Ads Shopee zerado' });
    const atr = Number(c.saudeShopee?.pedidos?.atrasados) || 0;
    if (atr > 0) p.push({ tipo: 'atrasados', texto: `${atr} pedido(s) atrasado(s) na Shopee`, n: atr, grave: true });
    const fd = fim(c.descontoFixoFim);
    if (!fd || fd < agora) p.push({ tipo: 'sem_desconto', texto: 'Shopee sem desconto fixo', grave: true, mp: 'shopee' });
    else if (fd - agora <= 7 * DIA) p.push({ tipo: 'vencendo', texto: `desconto fixo Shopee vence em ${dias(fd)} dia(s)` });
    const fc = fim(c.cupomFim);
    if (c.cupomShopeeAuto !== false && (!fc || fc < agora || c.cupomAtivo === false)) p.push({ tipo: 'sem_cupom', texto: 'Shopee sem cupom fixo', grave: true, mp: 'shopee' });
    else if (fc && fc >= agora && fc - agora <= 7 * DIA) p.push({ tipo: 'vencendo', texto: `cupom Shopee vence em ${dias(fc)} dia(s)` }); // 15/12/2026: cupom automático desligado e sem data dava "vence em -20802 dia(s)" (Aconsull)
    // relâmpago Shopee: o robô roda 10x/dia e grava o resultado da última rodada. "A Shopee não liberou horário" não é falha.
    const naoEleg = Number(c.ofertaRelampagoNaoElegivelAte) > agora;
    const resOf = String(c.ofertaRelampagoAutoUltimoResultado || '');
    const horasSemRobo = c.ofertaRelampagoUltimaVerificacao ? (agora - Number(c.ofertaRelampagoUltimaVerificacao)) / 3600000 : null;
    if (!naoEleg && !lojaPausada(c, agora)) {
      if (/^Erro/i.test(resOf) && !ERRO_CONEXAO.test(resOf)) p.push({ tipo: 'sem_oferta', texto: `Shopee: robô de relâmpago com erro (${resOf.replace(/^Erro:\s*/i, '').slice(0, 60)})`, grave: true, mp: 'shopee' });
      else if (/^N[aã]o consegui ler o desconto/i.test(resOf)) p.push({ tipo: 'sem_oferta', texto: 'Shopee: desconto fixo marcado no sistema não existe mais (marcar o atual em Shopee → Descontos)', grave: true, mp: 'shopee' });
      else if (/^Nenhum/i.test(resOf)) p.push({ tipo: 'sem_oferta', texto: `Shopee: ${/estoque/i.test(resOf) ? 'nenhum produto do desconto com estoque' : /delisted|deslistad|removid/i.test(resOf) ? 'produtos do desconto fora do ar' : 'nenhuma relâmpago criada'}`, grave: true, mp: 'shopee' });
      else if (/requisitos da Oferta Rel/i.test(resOf)) p.push({ tipo: 'sem_oferta', texto: 'Shopee: a própria Shopee não libera relâmpago pra essa loja (requisitos da loja — o robô tenta de novo a cada 7 dias)', grave: true, mp: 'shopee' });
      else if (horasSemRobo != null && horasSemRobo > 48) p.push({ tipo: 'sem_oferta', texto: `Shopee: robô de relâmpago não passa há ${Math.round(horasSemRobo)}h`, grave: true, mp: 'shopee' });
    }
  }
  if (temTiktok(c)) {
    if (c.tiktokOfertaAuto !== false && !(Number(c.tiktokOfertaCobertaAte) * 1000 > agora)) p.push({ tipo: 'sem_oferta', texto: 'TikTok sem oferta relâmpago agendada', grave: true, mp: 'tiktok' });
    // cupom do TikTok: a API só deixa LER (criar é no Seller Center) — o resumo grava tiktokCupomFim/VerificadoEm todo dia
    if (c.tiktokCupomVerificadoEm) {
      const fc = Number(c.tiktokCupomFim) * 1000;
      if (!(fc > agora)) p.push({ tipo: 'sem_cupom', texto: 'TikTok sem cupom da loja ativo (criar no Seller Center)', grave: true, mp: 'tiktok' });
      else if (fc - agora <= 15 * DIA) p.push({ tipo: 'vencendo', texto: `cupom TikTok vence em ${dias(fc)} dia(s)`, mp: 'tiktok' });
    }
    const ft = fim(c.descontoFixoFimTiktok);
    if (!ft || ft < agora) p.push({ tipo: 'sem_desconto', texto: 'TikTok sem desconto fixo', grave: true, mp: 'tiktok' });
    else if (ft - agora <= 15 * DIA) p.push({ tipo: 'vencendo', texto: `desconto fixo TikTok vence em ${dias(ft)} dia(s)` });
  }
  const erros = [['Shopee ERP', c.saudeErro], ['Shopee financeiro', c.financeiroErro], ['Shopee Marketing', c.ofertaRelampagoAutoUltimoResultado], ['GMV', Array.isArray(c.gmvDiarioErros) ? c.gmvDiarioErros.join(' ') : c.gmvDiarioErros]];
  const caidas = [...new Set(erros.filter(([, e]) => e && ERRO_CONEXAO.test(String(e))).map(([q]) => q))];
  if (caidas.length) p.push({ tipo: 'conexao', texto: `conexão caída (${caidas.join(', ')}) — reconectar`, grave: true });
  return p;
}
// ---- fim da cópia ----

// mais urgente primeiro; cupom e Ads zerado são comuns e não contam como "precisa de atenção"
const ORDEM = ['conexao', 'atrasados', 'sem_desconto', 'sem_oferta', 'vencendo', 'sem_cupom', 'ads_zerado'];
export const URGENTE = new Set(['conexao', 'atrasados', 'sem_desconto', 'sem_oferta']);
const plural = (t) => t.replace(/(\d+) pedido\(s\) atrasado\(s\)/, (_, n) => `${n} ${n === '1' ? 'pedido atrasado' : 'pedidos atrasados'}`).replace(/(\d+) dia\(s\)/, (_, n) => `${n} ${n === '1' ? 'dia' : 'dias'}`).replace(' — reconectar', '');
export function problemas(c, agora) {
  return analisarCliente(c, agora).map((p) => ({ ...p, texto: plural(p.texto).replace(/^./, (x) => x.toUpperCase()) })).sort((a, b) => ORDEM.indexOf(a.tipo) - ORDEM.indexOf(b.tipo));
}

export const diaBRT = (ms) => new Date(ms - 3 * 3600000).toISOString().slice(0, 10);
export const horaBRT = (ms) => new Date(ms - 3 * 3600000).toISOString().slice(11, 16);
export const menosDias = (dia, n) => new Date(Date.parse(dia + 'T12:00:00Z') - n * 86400000).toISOString().slice(0, 10);
const chaveMes = (dia) => dia.slice(0, 7).replace('-', '_');
export const mesAnterior = (dia) => { const [a, m] = dia.split('-').map(Number); return m === 1 ? `${a - 1}-12-01` : `${a}-${String(m - 1).padStart(2, '0')}-01`; };
const MPS = ['shopee', 'tiktok', 'ml'];
const somaMp = (h) => (h ? MPS.reduce((t, k) => t + (Number(h[k]) || 0), 0) : 0);
export const minutos = (h) => Number(h.slice(0, 2)) * 60 + Number(h.slice(3, 5));

// Quanto já tinha vendido até aquela hora; null quando a gravação do dia começa depois
export function vendidoAte(serie, hora) {
  let v = null; for (const p of serie || []) { if (p.h > hora) break; v = p.total; } return v;
}
export const variacao = (a, b) => (b > 0 ? ((a - b) / b) * 100 : null);

export function montarLojas({ clientes, hoje, dias, dia, agora }) {
  const vHoje = Object.fromEntries((hoje?.lojas || []).map((l) => [l.id, l]));
  const ant = chaveMes(mesAnterior(dia)), nDia = Number(dia.slice(8));
  return clientes.filter((c) => c.ativo !== false && String(c.nome || '').trim()).map((c) => {
    const h = c.gmvHistorico || {}, mes = h[chaveMes(dia)], a = h[ant]?.ateDia;
    const comparavel = a && nDia - Number(a.dia) >= 0 && nDia - Number(a.dia) <= 1; // o corte do mês passado é gravado 1x por dia
    const pr = problemas(c, agora);
    return { id: c.id, nome: String(c.nome || '').trim(), logo: /^https:/.test(c.logoUrl || '') ? c.logoUrl : '', resp: String(c.responsavelGeral || '').toLowerCase(),
      hoje: Number(vHoje[c.id]?.valor) || 0, pedidos: Number(vHoje[c.id]?.pedidos) || 0, mes: somaMp(mes), porMp: Object.fromEntries(MPS.map((k) => [k, Number(mes?.[k]) || 0])),
      antes: comparavel ? somaMp(a) : null, varMes: comparavel ? variacao(somaMp(mes), somaMp(a)) : null,
      dias: dias.map((d) => Number(d?.lojas?.[c.id]) || 0), problemas: pr, urgente: pr.some((p) => URGENTE.has(p.tipo)) };
  });
}
export function resumoMes(lojas) {
  const c = lojas.filter((l) => l.antes > 0); // só quem já vendia, pra loja nova não inflar
  const atual = c.reduce((t, l) => t + l.mes, 0), antes = c.reduce((t, l) => t + l.antes, 0);
  return { total: lojas.reduce((t, l) => t + l.mes, 0), antes, var: variacao(atual, antes) };
}
// O que o Dashboard atual soma a mais: campo automático velho de cliente que já saiu
export function sobraInativos(clientes, dia) {
  const l = clientes.filter((c) => c.ativo === false && c.gmvHistorico && !c.gmvHistorico[chaveMes(dia)]).map((c) => (Number(c.gmvShopeeAutomatico) || 0) + (Number(c.tiktokGmv) || 0) + (Number(c.gmvMlAutomatico) || 0)).filter(Boolean);
  return { n: l.length, valor: l.reduce((a, b) => a + b, 0) };
}
export const caindo = (l) => l.varMes != null && l.varMes <= -20 && l.antes >= 1000;
export function filtrar(lojas, { filtro = 'todas', resp = '', txt = '', ordem = 'mes' } = {}) {
  const sem = (t) => t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''), q = sem(txt.trim());
  const l = lojas.filter((x) => (filtro === 'todas' || (filtro === 'atencao' ? x.urgente : filtro === 'caindo' ? caindo(x) : !x.hoje)) && (!resp || x.resp === resp) && (!q || sem(x.nome).includes(q)));
  const v = { mes: (x) => x.mes, hoje: (x) => x.hoje, var: (x) => x.varMes ?? -1e9 }[ordem];
  return l.sort((a, b) => v(b) - v(a) || b.mes - a.mes || a.nome.localeCompare(b.nome));
}
export function escala(max) { if (!(max > 0)) return 1; const b = 10 ** Math.floor(Math.log10(max)); return [1, 1.5, 2, 3, 4, 5, 6, 8, 10].map((k) => k * b).find((v) => v >= max * 0.999); }
