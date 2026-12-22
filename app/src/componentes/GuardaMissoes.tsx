/* Anota as missões cumpridas (estado.missoesFeitas), para o prêmio em roupas ser entregue quando as peças chegarem, mesmo que uma
   sequência de dias quebre depois. Não mostra nada na tela. (2026-12-22, no lugar da comemoração dos brownies.) */
import { useEffect } from 'react';
import { useLoja } from '../estado/loja';
import { missoesDe } from '../lib/missoes';

export function GuardaMissoes() {
  const { estado, pronto, commit } = useLoja();
  const feitas = estado.missoesFeitas ?? [];
  const novas = pronto && estado.usuario ? missoesDe(estado, new Date()).filter((m) => m.cumprida && !feitas.includes(`missao:${m.id}`)).map((m) => `missao:${m.id}`) : [];
  const lista = novas.join(',');
  useEffect(() => {
    if (!lista) return;
    commit((e) => { e.missoesFeitas = [...new Set([...(e.missoesFeitas ?? []), ...lista.split(',')])]; });
  }, [lista, commit]);
  return null;
}
