import test from 'node:test'; import assert from 'node:assert/strict'; import { existsSync } from 'node:fs';
import * as P from '../painel-dados.js';
const T = Date.parse('2026-12-24T22:00:00Z');
const base = { id: 'a', nome: 'Loja A', ativo: true, shopeeErpShopId: 1, tiktokShopCipher: 'x', saudeShopee: { pedidos: { atrasados: 1 } }, descontoFixoFim: '2026-12-27', cupomFim: '2027-03-01', gmvHistorico: { '2026_12': { shopee: 100, tiktok: 20, ml: 0 }, '2026_11': { shopee: 500, ateDia: { dia: 24, shopee: 200, tiktok: 0, ml: 0 } } } };
test('mesma regra de alerta do servidor', async (t) => {
  const f = new URL('../../lb-shopee-gmv/lib/resumo.js', import.meta.url); if (!existsSync(f)) return t.skip();
  const { analisarCliente } = await import(f);
  for (const c of [base, {}, { ...base, descontoFixoFim: null, gmvDiarioErros: ['invalid_access_token'] }, { shopeeErpShopId: 1, ofertaRelampagoAuto: false }, { shopeeErpShopId: 1, ofertaRelampagoAutoUltimoResultado: 'Nenhum produto com estoque', shopeeAdsShopId: 1, adsSaldoAtual: 0 }]) assert.deepEqual(P.analisarCliente(c, T), analisarCliente(c, T));
});
test('urgente vem primeiro e com texto certo', () => { const p = P.problemas(base, T); assert.equal(p[0].texto, '1 pedido atrasado na Shopee'); assert.ok(p.some((x) => x.texto === 'Desconto fixo Shopee vence em 4 dias')); });
test('lojas: só ativas, mês contra o mesmo dia do mês passado', () => {
  const l = P.montarLojas({ clientes: [base, { ...base, id: 'b', ativo: false }, { id: 'c', nome: 'Nova', gmvHistorico: { '2026_12': { ml: 30 } } }], hoje: { lojas: [{ id: 'a', valor: 9, pedidos: 1 }] }, dias: [{ lojas: { a: 5 } }, null], dia: '2026-12-24', agora: T });
  assert.equal(l.length, 2); assert.equal(l[0].mes, 120); assert.equal(l[0].varMes, -40); assert.deepEqual(l[0].dias, [5, 0]); assert.equal(l[1].varMes, null);
  const r = P.resumoMes(l); assert.equal(r.total, 150); assert.equal(r.var, -40);
  assert.equal(P.filtrar(l, { filtro: 'parada' })[0].id, 'c'); assert.equal(P.filtrar(l, { txt: 'lojá' }).length, 1); assert.equal(P.filtrar(l, { filtro: 'atencao' }).length, 1);
});
test('compara na mesma hora', () => { const s = [{ h: '10:40', total: 5 }, { h: '11:00', total: 9 }]; assert.equal(P.vendidoAte(s, '10:59'), 5); assert.equal(P.vendidoAte(s, '09:00'), null); });
test('virada de ano e sobra de quem saiu', () => { assert.equal(P.mesAnterior('2027-01-05'), '2026-12-01'); assert.equal(P.menosDias('2027-01-01', 7), '2026-12-25'); assert.deepEqual(P.sobraInativos([{ ativo: false, gmvHistorico: {}, tiktokGmv: 10 }, base], '2026-12-24'), { n: 1, valor: 10 }); });
test('escala', () => { assert.equal(P.escala(91045), 100000); assert.equal(P.escala(126483), 150000); assert.equal(P.escala(0), 1); });
