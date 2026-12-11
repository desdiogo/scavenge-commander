# Scavenge Commander

*[Read in English](README.md)*

Planejador de coleta em massa para o **Tribal Wars**. Ele calcula a melhor forma de dividir suas tropas entre as opções de coleta, no tempo que você escolher, e mostra o plano completo. **Depois você envia cada lote com um clique.** Nada é enviado sozinho.

> Inspirado no *Mass Scavenging* de Sophie "Shinko to Kuma". Escrito do zero.

## Funções

- **Predefinições com 1 clique**: Ciclo curto (2h), Ciclo médio (4h), Dormir (8h) ou um tempo personalizado (`hh:mm`).
- **Perfis de tropas**: Ataque (bárbaros, cavalaria leve, arqueiros a cavalo), Defesa (lanceiros, espadachins, arqueiros), Todos (todas, menos o paladino). Salve seus próprios perfis com um nome, e carregue ou exclua quando quiser.
- **Reserva de segurança**: deixe um mínimo de cada unidade em casa em todas as aldeias, e crie regras por aldeia pela coordenada (`500|500 spear=1000 sword=200`). Opção para nunca enviar o paladino. Nobres nunca são enviados.
- **Prioridade de unidades** quando sobram tropas: maior carga primeiro, mais barato de repor primeiro ou proporcional.
- **Cronômetro e alertas**: contagem regressiva até a próxima coleta voltar, lista dos próximos retornos, som opcional (com botão de testar) e aviso no título da aba. Os alertas só avisam e nunca fazem nada no jogo.
- **Barra de resumo**: estimativa de madeira, argila e ferro da rodada, horário de retorno da última coleta, e número de aldeias, envios e lotes.
- **Tabela de prévia** (recolhível): tropas por opção, carga, saque e horário de retorno de cada aldeia.
- Funciona com várias páginas de aldeias e com grupos.
- Lê a velocidade do mundo, os valores da coleta e a carga das unidades do próprio jogo. Por isso funciona em qualquer mundo, inclusive nos que têm habilidades de paladino.
- Interface em **português do Brasil** e **inglês**, com detecção automática e troca no painel.

## Instalação

Crie um novo item na barra de acesso rápido com este link:

```
javascript:$.getScript('https://cdn.jsdelivr.net/gh/desdiogo/scavenge-commander@main/script.js');
```

## Como usar

1. Clique no item da barra de acesso rápido. Se você não estiver na tela de coleta em massa, o script leva você até ela. Clique de novo para abrir o painel.
2. Escolha um tempo (ou digite um personalizado) e um perfil de tropas.
3. Ajuste a reserva, a prioridade de unidades e as opções de coleta que quer usar.
4. Clique em **Calcular**. Aparecem o plano, o resumo e a prévia. Nada foi enviado ainda.
5. Clique em cada botão **Enviar lote** (até 50 envios por lote) para enviar.

## Jogo limpo

- Cada envio precisa de um clique seu. Nenhum timer, loop ou evento envia, clica ou recarrega nada.
- As requisições ao jogo têm pelo menos 200 ms de intervalo (no máximo 5 por segundo).
- Sem bibliotecas ou arquivos externos. Usa só o jQuery que o jogo já carrega.
- As configurações ficam salvas apenas no seu navegador (`localStorage`).

## Idiomas

| Idioma | Código |
|---|---|
| Português (Brasil) | `pt-BR` |
| English | `en` |

Quer outro idioma? As traduções ficam num único dicionário dentro do `script.js`. Veja a seção 8 do `CLAUDE.md`.

## Desenvolvimento

A especificação completa, as regras, o algoritmo e o checklist de testes estão no [`CLAUDE.md`](CLAUDE.md) (em inglês).

## Créditos

Inspirado no *Mass Scavenging v2.0* de Sophie "Shinko to Kuma". Nenhum trecho de código foi copiado.
