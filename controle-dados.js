// Contas da tela "Equipe e gastos" (24/12/2026). Só funções puras, testadas em tests/controle.test.mjs.
const ALIAS = { caroline: 'Carol', carol: 'Carol', lincoln: 'Lincoln', lidia: 'Lídia', 'lídia': 'Lídia', suporte: 'Lídia', guilherme: 'Guilherme', duda: 'Duda' };
export const EQUIPE = ['Lincoln', 'Carol', 'Lídia', 'Guilherme', 'Duda'];
// suporte@ virou lidia@ em 01/12/2026 (mesma conta)
export function nomePessoa(usuario, email) {
  const b = String(usuario || email || '').trim();
  if (!b) return 'Sem identificação';
  if (/^rob[oô]s?$/i.test(b)) return 'robo';
  const k = b.toLowerCase().split('@')[0].split(' ')[0];
  return ALIAS[k] || b.split('@')[0].replace(/^./, (c) => c.toUpperCase());
}
export const USO_IA = { lb_news: 'Notícias do Instagram', funil: 'Fotos dos anúncios', decoracao: 'Decoração de loja', capa_variacao: 'Capas por cor', video_iniciar: 'Vídeos', titulo: 'Títulos', atributos_shopee: 'Ficha técnica', texto_anuncio: 'Descrições', alexa: 'Alexa', raio_x: 'Raio-X da loja', reuniao: 'Resumo de reunião', assistente: 'Assistente LB', texto: 'Textos', whatsapp_sugestao: 'Sugestão de resposta', mcp: 'Conector do Muse', agente_voz: 'Escritório por voz', whatsapp_resposta: 'Respostas no WhatsApp', resposta_ml: 'Respostas no Mercado Livre', retorno_lead: 'Retorno aos leads', oferta_lead: 'Oferta pro lead', analise_lead: 'Análise de lead', relatorio_mensal: 'Relatório mensal', relatorio_semanal: 'Relatório semanal', prioridades_dia: 'Prioridades do dia', resposta_criador: 'Respostas a criadores (TikTok)' };
export const ROBOS = { impulsionar: 'Impulsionar anúncios (Shopee)', oferta_relampago: 'Oferta relâmpago', etiquetas_whatsapp: 'Etiquetas no WhatsApp', cupom_ml: 'Cupom do Mercado Livre', campanha_ml: 'Campanhas do Mercado Livre', plano_erp: 'Planos do ERP', promo_giro: 'Promoção pra girar estoque', vigia_envio: 'Vigia de envio', pergunta: 'Respostas no Mercado Livre', alerta_ads: 'Alerta de Ads', followup_lead: 'Retorno aos leads', lembrete_reuniao: 'Lembrete de reunião', categoria: 'Categoria dos produtos', link_aplicado: 'Link de preço aplicado', desconto_fixo: 'Desconto fixo', campanha_shein: 'Campanhas da SHEIN', padronizar: 'Padronizar descontos', mcp: 'Conector do Muse', catalogo_ml: 'Catálogo do Mercado Livre', analise_trafego: 'Análise de tráfego', cupom_fixo: 'Cupom fixo', pedido_produto: 'Pedido de produto', smart_ml: 'Promoção automática do ML', precos_cliente: 'Link de preços', relampago_smart_ml: 'Relâmpago do ML', ads: 'Shopee Ads', oferta_lead: 'Oferta pro lead', cobranca_whatsapp: 'Cobrança no WhatsApp', primeira_venda: 'Primeira venda', cupom: 'Cupons' };
const AREA = { shopee: 'Shopee', tiktok: 'TikTok', shein: 'SHEIN', ml: 'Mercado Livre', mercadolivre: 'Mercado Livre', asaas: 'Asaas', chaves: 'Chaves das lojas' };
const solto = (t) => { const s = String(t || '').replace(/_/g, ' ').trim(); return s ? s[0].toUpperCase() + s.slice(1) : 'Sem nome'; };
const curto = (t, n = 160) => { t = String(t); return t.length > n ? t.slice(0, n).replace(/\s+\S*$/, '') + '…' : t; };
export const nomeUso = (t) => USO_IA[t] || solto(t);
export const nomeRobo = (t) => ROBOS[t] || (/^aprovacao_/.test(t || '') ? 'Aprovação: ' + (ROBOS[t.slice(10)] || solto(t.slice(10))).toLowerCase() : solto(t));

export const diaBRT = (ms) => new Date(ms - 3 * 3600000).toISOString().slice(0, 10);
export function periodo(tipo, agora = Date.now()) {
  const ate = diaBRT(agora);
  const de = tipo === 'hoje' ? ate : tipo === '7' ? diaBRT(agora - 6 * 86400000) : ate.slice(0, 7) + '-01';
  const dias = []; for (let t = Date.parse(de + 'T15:00:00Z'); diaBRT(t) <= ate; t += 86400000) dias.push(diaBRT(t));
  return { de, ate, dias, inicio: Date.parse(de + 'T03:00:00Z') };
}
const soma = (o, k, v) => { o[k] = (o[k] || 0) + v; };
export function resumirIa(linhas) {
  const r = { total: 0, equipe: 0, robos: 0, dias: {}, pessoas: {}, porRobo: {} };
  for (const x of linhas) {
    const v = Number(x.custoBRL) || 0, q = nomePessoa(x.usuario, x.email);
    r.total += v; const d = r.dias[x.dia] ||= { equipe: 0, robos: 0 };
    if (q === 'robo') { r.robos += v; d.robos += v; soma(r.porRobo, nomeUso(x.tipo), v); continue; }
    r.equipe += v; d.equipe += v;
    const p = r.pessoas[q] ||= { gasto: 0, usos: 0, por: {} };
    p.gasto += v; p.usos++; soma(p.por, nomeUso(x.tipo), v);
  }
  return r;
}
// Junta o histórico do cliente (texto pronto) com o registro do servidor, sem repetir a mesma ação nem listar cada chamada de um lote
export function juntarAcoes(historico, auditoria, nomeLoja = {}) {
  const hist = historico.filter((h) => h.clienteId !== 'teste').map((h) => ({ quem: nomePessoa(h.email || h.usuario, h.usuario), quando: h.quando, loja: h.clienteNome || nomeLoja[h.clienteId] || '', clienteId: h.clienteId || '', acao: solto(h.acao), detalhe: h.detalhes || '', ok: true, vezes: 1 }));
  const srv = auditoria.filter((a) => !/^teste/.test(a.acao || '')).sort((a, b) => a.quando - b.quando), out = [], ult = {};
  for (const a of srv) {
    const quem = nomePessoa(a.email), cid = a.clienteId || '';
    if (a.ok && cid && hist.some((h) => h.quem === quem && h.clienteId === cid && Math.abs(h.quando - a.quando) < 90000)) continue;
    const k = [quem, cid, a.area, a.acao, a.ok].join('|'), u = ult[k];
    if (u && a.quando - u.quando < 120000) { u.vezes++; u.quando = a.quando; continue; }
    out.push(ult[k] = { quem, quando: a.quando, loja: nomeLoja[cid] || '', clienteId: cid, acao: solto(a.acao) + (AREA[a.area] ? ` (${AREA[a.area]})` : ''), detalhe: a.ok ? '' : (a.negado ? 'Sem permissão. ' : '') + (a.erro || 'Não deu certo'), ok: !!a.ok, vezes: 1 });
  }
  return [...hist, ...out].sort((a, b) => b.quando - a.quando);
}
export function resumirPessoas(ia, acoes) {
  const m = {}; const p = (n) => (m[n] ||= { nome: n, gasto: 0, usos: 0, por: {}, acoes: 0, falhas: 0, lojas: new Set(), ultima: 0, tipos: {} });
  EQUIPE.forEach(p);
  for (const [n, x] of Object.entries(ia.pessoas)) Object.assign(p(n), x);
  for (const a of acoes) { const x = p(a.quem); x.acoes += a.vezes; if (!a.ok) x.falhas += a.vezes; if (a.loja || a.clienteId) x.lojas.add(a.clienteId || a.loja); x.ultima = Math.max(x.ultima, a.quando); soma(x.tipos, a.acao, a.vezes); }
  return Object.values(m).sort((a, b) => b.gasto - a.gasto || b.acoes - a.acoes || a.nome.localeCompare(b.nome));
}
export function resumirRobos(log) {
  const m = {};
  for (const l of log) {
    const x = m[l.tipo] ||= { tipo: l.tipo, nome: nomeRobo(l.tipo), total: 0, falhas: 0, lojas: new Set(), ultima: 0, motivos: {} };
    x.total++; x.ultima = Math.max(x.ultima, l.quando); if (l.clienteId) x.lojas.add(l.clienteId);
    if (l.resultado === 'falhou' || l.resultado === 'erro') { x.falhas++; soma(x.motivos, curto(l.motivo || 'Sem motivo anotado'), 1); }
  }
  return Object.values(m).sort((a, b) => b.total - a.total);
}
export function escala(max) { if (!(max > 0)) return 1; const b = 10 ** Math.floor(Math.log10(max)); return [1, 2, 5, 10].map((k) => k * b).find((v) => v >= max); }
