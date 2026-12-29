// Regras de venda, licença e descarga. É o único sítio que decide quem pode descarregar o quê.
import { codigoLicenca, Erro } from './seguranca.mjs';
export const DIA = 864e5;
export function vendas(b) {
  const agora = () => Date.now();
  const oferta = id => b.um('select o.*, p.nome produto_nome, p.estado, p.tipo from ofertas o join produtos p on p.id=o.produto where o.id=? and o.activa=1', id);
  const emitir = (u, produto, c, pedido, t) => { const cod = codigoLicenca(); b.faz('insert into licencas(codigo,utilizador,produto,pedido,nome,ambito,duracao,inicio,fim,actualizacoes_ate) values(?,?,?,?,?,?,?,?,?,?)', cod, u, produto, pedido, c.nome, c.ambito, c.duracao, t, c.duracao === 'vitalicia' ? null : t + c.dias * DIA, c.actualizacoes ? t + c.actualizacoes * DIA : null); return cod; };
  /** Cria um pedido por pagar. As condições ficam copiadas: mudar o preço depois não muda o que o cliente aceitou. */
  function pedir(u, ofertaId) {
    const o = oferta(ofertaId); if (!o || o.estado !== 'publicado' || o.tipo !== 'pago') throw new Erro(404, 'Esta licença já não está disponível.');
    const c = { nome: o.nome, ambito: o.ambito, duracao: o.duracao, dias: o.dias, actualizacoes: o.actualizacoes };
    if (o.duracao === 'demonstracao') return b.junto(() => {
      if (b.um("select 1 from licencas where utilizador=? and produto=? and duracao='demonstracao'", u, o.produto)) throw new Erro(409, 'Já usou a demonstração desta ferramenta.');
      emitir(u, o.produto, c, null, agora()); return { demonstracao: true };
    });
    if (!(o.preco > 0)) throw new Erro(409, 'Esta licença ainda não tem preço.');
    const ja = b.um("select id from pedidos where utilizador=? and oferta=? and estado='pendente'", u, o.id); if (ja) return { pedido: ja.id };
    return { pedido: Number(b.faz('insert into pedidos(utilizador,produto,oferta,descricao,valor,condicoes,criado) values(?,?,?,?,?,?,?)', u, o.produto, o.id, `${o.produto_nome}: ${o.nome}`, o.preco, JSON.stringify(c), agora()).lastInsertRowid) };
  }
  /** Só aqui nasce uma licença paga. Chama-a a administração, depois de ver o dinheiro; uma ligação futura ao M-Pesa ou ao e-Mola entra por esta mesma função. */
  function confirmarPagamento(pedidoId, quem) {
    return b.junto(() => {
      const p = b.um('select * from pedidos where id=?', pedidoId); if (!p) throw new Erro(404, 'Pedido não encontrado.'); if (p.estado !== 'pendente') throw new Erro(409, 'Este pedido já foi tratado.');
      const t = agora(), c = JSON.parse(p.condicoes); b.faz("update pedidos set estado='pago',confirmado=?,confirmado_por=? where id=?", t, quem, p.id);
      return { codigo: emitir(p.utilizador, p.produto, c, p.id, t) };
    });
  }
  const valida = (l, t = agora()) => !!l.activa && (!l.fim || l.fim > t);
  const licencasDe = (u, produto) => b.todos('select * from licencas where utilizador=? and produto=?', u, produto);
  /** Paga: precisa de licença válida, e a versão tem de ter saído dentro do período de actualizações. A versão que já havia na compra fica sempre disponível. */
  function podeDescarregar(u, v) {
    if (u?.papel === 'admin') return true; if (v.estado !== 'publicado' || !v.publicada) return false; if (v.tipo === 'gratuito') return true;
    return !!u && licencasDe(u.id, v.produto).some(l => valida(l) && (!l.actualizacoes_ate || v.criado <= l.actualizacoes_ate));
  }
  const versao = id => b.um('select v.*, p.tipo, p.estado, p.nome produto_nome from versoes v join produtos p on p.id=v.produto where v.id=?', id);
  return { pedir, confirmarPagamento, podeDescarregar, versao, valida, emitir };
}
