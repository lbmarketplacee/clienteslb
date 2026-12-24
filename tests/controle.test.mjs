import test from 'node:test'; import assert from 'node:assert/strict';
import { nomePessoa, periodo, resumirIa, juntarAcoes, resumirPessoas, resumirRobos, nomeRobo, escala } from '../controle-dados.js';
test('junta os nomes da mesma pessoa', () => { for (const n of ['Lídia', 'lidia@lbmarketplace.com.br', 'suporte@lbmarketplace.com.br']) assert.equal(nomePessoa(n), 'Lídia'); assert.equal(nomePessoa('Caroline'), 'Carol'); assert.equal(nomePessoa('robo'), 'robo'); assert.equal(nomePessoa(''), 'Sem identificação'); });
test('período no fuso de Brasília', () => { const t = Date.parse('2026-12-25T01:00:00Z'); assert.equal(periodo('hoje', t).de, '2026-12-24'); assert.equal(periodo('7', t).dias.length, 7); assert.equal(periodo('mes', t).dias.length, 24); });
test('gasto fecha com o total', () => { const r = resumirIa([{ custoBRL: 3, usuario: 'robo', tipo: 'lb_news', dia: 'a' }, { custoBRL: 2, usuario: 'Lídia', tipo: 'funil', dia: 'a' }, { custoBRL: 1, usuario: 'suporte@x', tipo: 'funil', dia: 'b' }]); assert.equal(r.total, 6); assert.equal(r.robos, 3); assert.equal(r.pessoas['Lídia'].gasto, 3); assert.equal(r.dias.a.equipe, 2); });
test('não conta a mesma ação duas vezes e agrupa lote', () => {
  const h = [{ usuario: 'Lídia', clienteId: 'c', clienteNome: 'Loja', acao: 'edição', quando: 1000 }, { clienteId: 'teste', usuario: 'Lincoln', acao: 'teste', quando: 5 }];
  const s = (q, o = {}) => ({ email: 'lidia@x', clienteId: 'c', area: 'shopee', acao: 'mudar_preco', ok: true, quando: q, ...o });
  const r = juntarAcoes(h, [s(2000), s(500000), s(510000), s(520000, { ok: false, erro: 'x' })]);
  assert.equal(r.length, 3); assert.equal(r.find((x) => x.vezes === 2).ok, true);
  const p = resumirPessoas(resumirIa([]), r); assert.equal(p[0].nome, 'Lídia'); assert.equal(p[0].acoes, 4); assert.equal(p[0].falhas, 1); assert.equal(p[0].lojas.size, 1); assert.equal(p.length, 5);
});
test('robôs: falhas e motivo', () => { const r = resumirRobos([{ tipo: 'cupom_ml', resultado: 'ok', quando: 1 }, { tipo: 'cupom_ml', resultado: 'erro', motivo: 'sem token', quando: 2 }]); assert.equal(r[0].falhas, 1); assert.equal(r[0].motivos['sem token'], 1); assert.equal(nomeRobo('aprovacao_promo_giro'), 'Aprovação: promoção pra girar estoque'); });
test('escala do gráfico', () => { assert.equal(escala(97.9), 100); assert.equal(escala(13), 20); assert.equal(escala(0), 1); });
test('teste do sistema não conta como falha', () => assert.equal(juntarAcoes([], [{ email: 'lincoln@x', acao: 'teste_registro', area: 'shopee', ok: false, quando: 1 }]).length, 0));
