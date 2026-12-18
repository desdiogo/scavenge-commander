# Scavenge Commander

*[Read in English](README.md)*

Planejador de coleta em massa para o **Tribal Wars**. Você escolhe por quanto tempo quer coletar e quais tropas usar. O script calcula como dividir as tropas de todas as aldeias entre as opções de coleta e mostra o plano completo. **Depois você envia cada lote com um clique.** Nada é enviado sozinho.

> Inspirado no *Mass Scavenging* de Sophie "Shinko to Kuma". Escrito do zero.

## Sumário

- [O que o script faz e o que não faz](#o-que-o-script-faz-e-o-que-não-faz)
- [Instalação](#instalação)
- [Uso rápido](#uso-rápido)
- [O painel, parte por parte](#o-painel-parte-por-parte)
  - [Barra de resumo](#barra-de-resumo)
  - [Tempo da coleta](#tempo-da-coleta)
  - [Tropas e reserva geral](#tropas-e-reserva-geral)
  - [Opções de coleta](#opções-de-coleta)
  - [Prioridade (quando sobram tropas)](#prioridade-quando-sobram-tropas)
  - [Reserva por aldeia](#reserva-por-aldeia)
  - [Perfis salvos](#perfis-salvos)
  - [Próximos retornos e alertas](#próximos-retornos-e-alertas)
  - [Calcular, lotes e prévia](#calcular-lotes-e-prévia)
- [Como o cálculo funciona](#como-o-cálculo-funciona)
- [Diferenças em relação ao Mass Scavenging](#diferenças-em-relação-ao-mass-scavenging)
- [Jogo limpo](#jogo-limpo)
- [Idiomas](#idiomas)
- [Problemas comuns](#problemas-comuns)
- [Desenvolvimento](#desenvolvimento)
- [Créditos](#créditos)

## O que o script faz e o que não faz

**Faz:**
- Lê as tropas em casa e as opções de coleta de **todas as aldeias**, inclusive quando elas ocupam várias páginas, e respeita o grupo selecionado.
- Calcula quantas tropas mandar em cada opção para que nenhuma coleta passe do tempo escolhido.
- Mostra um resumo e uma prévia, e divide os envios em lotes de até 50, enviados por um único botão.
- Avisa quando uma coleta volta, com contagem regressiva, aviso no painel e no título da aba.

**Não faz:**
- Não envia nada sozinho. Cada lote precisa de um clique seu.
- Não clica, não recarrega a página e não repete ações por conta própria.
- Não usa Pontos Premium na coleta.
- Não envia nobres, em nenhuma situação.
- Não toca sons.

**Requisito:** **Conta Premium**. A tela de coleta em massa, onde o script roda, é um recurso Premium.

## Instalação

**Nos mundos normais:** instale pela **Biblioteca de Scripts** do jogo depois que ele for aprovado. Os scripts da Biblioteca ficam hospedados no próprio jogo, e scripts hospedados fora dela não são aceitos.

**Para testar no mundo beta (ZZ1, `zz1.tribalwars.works`):** até a aprovação, dá para carregar pelo CDN na barra de acesso rápido:

1. No jogo, abra a configuração da **barra de acesso rápido** e adicione um item.
2. Preencha os campos:
   - **Nome:** `Scavenge Commander`, ou o nome que você quiser.
   - **URL alvo:**
     ```
     javascript:$.getScript('https://cdn.jsdelivr.net/gh/desdiogo/scavenge-commander@main/script.js');
     ```
   - **Imagem:** pode deixar vazio.
   - **Abrir em nova aba/janela:** deixe **desmarcado**.
3. Salve.

**Versão fixa (sem cache):** o `@main` pode ficar em cache por até 12 horas. Para usar sempre uma versão exata, troque `@main` pelo hash de um commit (`@d332b81...`) ou por uma tag de versão (`@v1.0.0`). Esses links nunca mudam de conteúdo.

**Aviso do jogo:** ao adicionar o item, o Tribal Wars mostra um aviso padrão. Ele lembra que um script tem acesso à sua conta e que scripts externos podem mudar sem você saber. Só use scripts de autores em quem você confia. Com o link fixado num commit ou numa tag, o código que você usa nunca muda.

**Regras do jogo:** nos mundos normais, use apenas scripts aprovados na Biblioteca de Scripts. O link do CDN acima serve só para testar no servidor beta.

## Uso rápido

1. Clique no item da barra de acesso rápido. Se você não estiver na tela de coleta em massa, o script leva você até ela. Clique de novo para abrir o painel.
2. Escolha o tempo: **Ciclo curto (2h)**, **Ciclo médio (4h)**, **Dormir (8h)** ou um tempo personalizado.
3. Escolha as tropas, por exemplo com os botões **Ataque**, **Defesa** ou **Todos**, e ajuste a reserva.
4. Clique em **Calcular**. Aparecem o resumo, o botão de envio e a prévia. Nada foi enviado ainda.
5. Clique em **Enviar lote 1 de N**. O botão passa para o próximo lote: clique de novo até enviar todos.

As configurações ficam salvas no seu navegador e voltam na próxima vez que você abrir o painel.

## O painel, parte por parte

### Barra de resumo

Fica no topo do painel e é atualizada a cada **Calcular**. Mostra:

| Item | O que significa |
|---|---|
| Madeira / Argila / Ferro | Estimativa do total que a rodada vai trazer, dividido entre os três recursos. |
| Tudo volta às | Horário (do servidor) em que a última coleta do plano volta, ou seja, quando todas as tropas já estão em casa. |
| Aldeias | Quantas aldeias vão enviar pelo menos uma coleta. |
| Envios | Total de coletas (uma por aldeia e opção). |
| Lotes | Em quantos lotes os envios foram divididos (até 50 envios cada), ou seja, quantos cliques são precisos para enviar tudo. |

### Tempo da coleta

Define a **duração máxima** de cada coleta. Nenhuma coleta do plano passa desse tempo.

| Botão | Tempo | Quando usar |
|---|---|---|
| Ciclo curto | 2h | Você vai estar online e quer coletar várias vezes. |
| Ciclo médio | 4h | Uso geral durante o dia. |
| Dormir | 8h | Para deixar coletando enquanto você está fora ou dormindo. |
| Personalizado | `hh:mm` | Qualquer tempo, por exemplo `03:30`. Minutos de 00 a 59. |

O botão do tempo em uso fica destacado. Digitar um tempo no campo personalizado tem o mesmo efeito de clicar num botão.

**Tempo inválido:** se o formato estiver errado (por exemplo `3h`, `02:75` ou `00:00`), aparece "Tempo inválido" embaixo do campo. O script mantém o último tempo válido e o **Calcular** não roda.

**Tempo mínimo:** toda coleta tem uma duração mínima, que depende da velocidade do mundo. Ela vem dos parâmetros `duration_initial_seconds` (30 minutos) × `duration_factor` da página. Num mundo de velocidade 1 fica perto de 30 minutos. No ZZ1 (x8) fica perto de 9min30s. O painel mostra esse mínimo embaixo do campo, considerando só as opções marcadas. Se o tempo escolhido for menor, o **Calcular** avisa "Tempo curto demais" e não monta o plano.

**Tempo curto ou longo?** Coletas curtas rendem **mais recursos por hora**, mas exigem que você envie mais vezes. Coletas longas rendem menos por hora, mas cobrem o tempo em que você não está jogando.

### Tropas e reserva geral

A tabela lista todas as unidades que podem coletar no mundo atual.

- **Usar:** marque as unidades que podem ser enviadas. As desmarcadas ficam sempre em casa.
- **Reserva** (a reserva geral): quantidade dessa unidade que fica em casa **em cada aldeia**. Passe o mouse sobre o título da coluna para ver essa explicação no painel. Exemplo: com reserva de 500 lanceiros, uma aldeia com 2.000 lanceiros pode enviar no máximo 1.500.

Os botões de perfil marcam as unidades de uma vez:

| Perfil | Unidades | Para que serve |
|---|---|---|
| **Ataque** | Bárbaro, Cavalaria leve, Arqueiro a cavalo | Usa só tropas de ataque e mantém a defesa em casa. |
| **Defesa** | Lanceiro, Espadachim, Arqueiro | Usa só tropas de defesa e mantém o ataque pronto. |
| **Todos** | Todas as unidades que coletam, menos o paladino | Rende o máximo de recursos. |

Esses botões só marcam as caixas. A reserva não muda e nada é enviado.

- **Nunca enviar o paladino:** vem marcado. Com essa opção ligada, o paladino nunca sai, mesmo que a caixa "Usar" dele esteja marcada.
- **Nobres** nunca são enviados. Não existe opção para mudar isso.
- Milícia, explorador, aríete e catapulta não coletam, por isso nem aparecem na tabela.

### Opções de coleta

São os 4 níveis de coleta do jogo, os mesmos da tela de coleta em massa: **Pequena Coleta**, **Média Coleta**, **Grande Coleta** e **Extrema Coleta** (em inglês: Lackadaisical Looters, Humble Haulers, Clever Collectors, Great Gatherers).

| Opção | Fator de saque | Diferença |
|---|---|---|
| 1 – Pequena Coleta | 10% da carga | A que mais aceita tropas para o mesmo tempo, mas é a que rende menos por tropa. |
| 2 – Média Coleta | 25% da carga | |
| 3 – Grande Coleta | 50% da carga | |
| 4 – Extrema Coleta | 75% da carga | Rende mais por tropa, mas aceita menos carga no mesmo tempo. |

Os fatores mostrados são os padrão do jogo. O script usa os valores que a página informar.

- Marque as opções que o script pode usar. Desmarcar uma faz o script nunca enviar tropas para ela.
- Mesmo marcadas, são ignoradas em cada aldeia as opções **bloqueadas** (ainda não liberadas) e as **em andamento** (já têm coleta rodando).
- A conferência é feita aldeia por aldeia. Uma aldeia com as 4 opções liberadas recebe até 4 envios, e outra com só 2 liberadas recebe até 2.

### Divisão entre as opções

Decide como as tropas de uma aldeia são divididas entre as opções livres.

| Modo | O que faz | Quando usar |
|---|---|---|
| **Todas voltam juntas** (padrão) | Dá a cada opção a carga que faz todas durarem o mesmo tempo, então elas voltam quase juntas. Se as tropas não enchem o tempo escolhido, tudo volta **antes**. Se sobram tropas, cada opção vai cheia até o tempo escolhido. | Você quer mandar tudo de novo de uma vez. A rodada fica mais curta, então dá para mandar mais vezes. |
| **Maior saque (encher a mais alta primeiro)** | Enche a Extrema, depois a Grande, a Média e a Pequena, cada uma até o tempo escolhido. | Você não vai voltar logo (por exemplo, à noite) e quer o máximo numa rodada só. As opções voltam em horários diferentes. |

Exemplo (mundo x8, 2 h, 1.000 lanceiros, 500 espadachins e 200 cavalarias leves, as 4 opções livres): *Todas voltam juntas* traz tudo de volta em cerca de **1h03**. *Maior saque* traz mais nessa rodada, mas três opções demoram as **2h** inteiras e a quarta só 16 minutos.

Por causa das unidades inteiras e do arredondamento para baixo, pode haver alguns segundos de diferença entre as opções. O tempo escolhido nunca é ultrapassado.

### Prioridade (quando sobram tropas)

Para o tempo escolhido, cada opção só aceita uma carga máxima. Quando a aldeia tem **mais tropas do que essa carga**, a prioridade decide quais tropas vão e quais ficam em casa.

| Modo | Como escolhe | Vantagem | Quando usar |
|---|---|---|---|
| **Maior carga primeiro** | Começa pelas unidades que carregam mais (cavalaria leve 80, arqueiro a cavalo e cavalaria pesada 50, lanceiro 25...). | Envia **menos unidades** para a mesma carga, então sobram mais tropas em casa. | Padrão. Bom para manter o máximo de tropas disponíveis. |
| **Mais barato de repor primeiro** | Começa pelas unidades com menor custo (madeira + argila + ferro) por ponto de carga. O lanceiro costuma ser o mais barato. | Arrisca as tropas que custam menos. As caras ficam em casa. | Quando você quer proteger as tropas caras, como a cavalaria. |
| **Proporcional** | Envia a **mesma fração** de cada unidade marcada (por exemplo, 40% de cada) e usa o espaço que sobrar com as de maior carga. | A composição em casa continua equilibrada. | Quando você quer que cada aldeia continue com um pouco de tudo. |

**Exemplo:** uma opção aceita 4.000 de carga e a aldeia tem 1.000 lanceiros (25.000 de carga) e 100 cavalarias leves (8.000).
- *Maior carga primeiro:* envia 50 cavalarias leves (4.000). Ficam em casa 50 cavalarias e todos os 1.000 lanceiros.
- *Mais barato de repor primeiro:* envia 160 lanceiros (4.000). Ficam em casa 840 lanceiros e todas as 100 cavalarias.
- *Proporcional:* envia cerca de 12% de cada: 121 lanceiros e 12 cavalarias (3.985). O espaço que sobra é pequeno demais para mais uma unidade.

Quando **faltam** tropas, todas as tropas disponíveis vão de qualquer jeito, e a prioridade quase não faz diferença.

### Reserva por aldeia

Serve para deixar em casa uma quantidade **diferente** em aldeias específicas. Escreva uma aldeia por linha, com a coordenada seguida das unidades:

```
500|500 spear=1000 sword=200
501|498 light=300
# linhas que começam com # são ignoradas
```

Mais exemplos:

| Linha | O que faz |
|---|---|
| `500\|500 spear=1000 sword=200` | Na aldeia 500\|500, guarda 1.000 lanceiros e 200 espadachins. |
| `501\|498 light=300` | Na 501\|498, guarda 300 cavalarias leves. As outras unidades seguem a reserva geral. |
| `502\|497 spear=0` | Na 502\|497, pode mandar todos os lanceiros, mesmo com reserva geral de lanceiros. |
| `503\|500 spear:500, axe:2000; light:100` | Também vale `:` no lugar de `=` e separar com vírgula ou ponto e vírgula. |
| `504\|501 Spear = 800` | Espaços em volta do `=` e maiúsculas também valem. |
| `505\|502 archer=300 marcher=50` | Arqueiros e arqueiros a cavalo: **só em mundos com arqueiros**. |

- Para as unidades que você colocar na linha, essa reserva **substitui** a reserva geral. As unidades que você não colocar continuam com a reserva geral.
  - Exemplo: com reserva geral de 500 lanceiros e 500 espadachins e a linha `500|500 spear=1000`, a aldeia 500|500 guarda 1.000 lanceiros e 500 espadachins.
- Aceita `=` ou `:` (`spear:1000`) e separa unidades por espaço, vírgula ou ponto e vírgula. Maiúsculas e minúsculas tanto faz.
- Uma linha com erro é ignorada **inteira**, e o painel mostra embaixo da caixa o número da linha e o motivo:

  | Mensagem | O que corrigir |
  |---|---|
  | "Linha 2 ignorada: comece com a coordenada da aldeia." | A linha precisa começar com `xxx\|yyy`. Ex.: `spear=500` sozinho não vale. |
  | "Linha 2 ignorada: "spear1000" não está no formato unidade=quantidade." | Falta o `=` ou `:`. Escreva `spear=1000`. |
  | "Linha 2 ignorada: a unidade "archer" não existe neste mundo. Use: …" | O código está errado ou a unidade não existe no mundo. A mensagem lista os códigos que valem. |

- **Mundos sem arqueiros:** `archer` e `marcher` só valem em mundos com arqueiros. Em outro mundo, a linha inteira é ignorada, inclusive as outras unidades dela. Se você copiar suas regras de um mundo para outro, tire essas unidades.
- Se o script não conseguir descobrir a coordenada de uma aldeia, a reserva por aldeia não vale para ela. Nesse caso aparece um aviso com o número de aldeias afetadas.

Códigos das unidades:

| Código | Unidade | Carga padrão |
|---|---|---|
| `spear` | Lanceiro | 25 |
| `sword` | Espadachim | 15 |
| `axe` | Bárbaro | 10 |
| `archer` | Arqueiro | 10 |
| `light` | Cavalaria leve | 80 |
| `marcher` | Arqueiro a cavalo | 50 |
| `heavy` | Cavalaria pesada | 50 |
| `knight` | Paladino | 100 |

A tabela do painel mostra só as unidades que existem no mundo. Use apenas os códigos que aparecem nela.

### Perfis salvos

Guardam **todas as configurações de envio** com um nome: tempo, unidades marcadas, reserva geral, reserva por aldeia, opção do paladino, opções de coleta, divisão entre as opções e prioridade.

- **Salvar:** digite um nome e clique. Um nome que já existe é substituído.
- **Carregar:** escolha o perfil na lista e clique. As configurações são preenchidas no painel.
- **Excluir:** remove o perfil escolhido.

Os perfis só preenchem as configurações. Para enviar, você ainda precisa clicar em **Calcular** e depois nos lotes. O idioma não faz parte dos perfis.

**Perfis de tropas × perfis salvos:** os botões Ataque/Defesa/Todos só marcam unidades. Um perfil salvo guarda tudo, por exemplo "Noite", com 8h, reserva maior e só tropas de defesa.

### Próximos retornos e alertas

- **Próxima volta:** aldeia e opção da próxima coleta a voltar, com contagem regressiva e horário.
- **Lista:** as próximas 10 coletas a voltar.
- Ao abrir, o painel só conhece as coletas da página que está na tela. Depois do **Calcular**, passa a conhecer as de todas as páginas, e os envios feitos pelo painel também entram na lista.
- **Aviso no painel:** quando uma coleta volta, uma faixa amarela diz quantas voltaram, com um botão **OK** para fechar.
- **Aviso no título da aba:** quando uma coleta volta, o título da aba ganha `(!) Coleta voltou`. O título volta ao normal quando você clica no painel ou em **OK** no aviso.
- Os alertas **só avisam**. Não enviam, não clicam e não recarregam nada.
- A aba precisa estar aberta para os alertas funcionarem.

### Calcular, lotes e prévia

- **Calcular** lê de novo todas as páginas de aldeias e monta o plano. **Não envia nada.**
- Depois do cálculo, os envios são divididos em lotes de até 50 e aparece **um botão**: **Enviar lote 1 de N (X envios)**. Um clique envia um lote.
- Depois de cada lote, o botão passa para o próximo (**Enviar lote 2 de N**…). Ele espera o seu próximo clique: nada é enviado sozinho.
- O botão fica travado enquanto o lote é enviado e por cerca de 1 segundo depois, para que um clique duplo não envie dois lotes.
- Acima do botão, uma linha mostra o progresso: *X de N lotes enviados*. É só texto, então leitores de tela também anunciam.
- Quando tudo foi enviado, o botão dá lugar a *Todos os lotes foram enviados*. Se o jogo recusou alguns envios, o painel diz quantos.
- Se um lote falhar, os outros ficam **bloqueados** e o botão some. Clique em **Calcular** de novo para gerar um plano novo com os dados atualizados.
- Se você mudar **qualquer configuração** depois de calcular, o botão some até você calcular de novo. Assim nunca é enviado um plano antigo.
- Se o grupo escolhido não tiver aldeias, o painel avisa e pede para escolher outro grupo na tela de coleta em massa. O aviso "Plano calculado" só aparece quando há algo para enviar.
- Também aparecem a quantidade de aldeias ignoradas e o motivo: sem tropas disponíveis, menos de 10 de população para enviar, sem praça de reunião ou sem opção livre.
- **Mostrar prévia** abre uma tabela com, por aldeia: as tropas de cada opção, a carga total, o saque estimado e o horário de retorno. As opções bloqueadas e em andamento aparecem marcadas. Com muitas aldeias, a tabela rola dentro de uma caixa (cerca de 400 px de altura) e o cabeçalho continua visível. Se a prévia estiver aberta quando você clicar em **Calcular** de novo, ela continua aberta e mostra o novo plano.

## Como o cálculo funciona

Para cada aldeia:

1. **Tropas disponíveis** = tropas em casa − reserva (a reserva por aldeia substitui a geral nas unidades que ela citar). Só entram as unidades marcadas. O paladino só entra se a opção "Nunca enviar o paladino" estiver desligada, e o nobre nunca entra.
2. **Opções possíveis:** as liberadas, livres e marcadas.
3. **Carga máxima de cada opção** para o tempo escolhido, pela fórmula do jogo, usando os valores da própria página. A velocidade do mundo nunca fica fixa no código, então o script funciona em qualquer mundo.
   ```
   duração = ((carga² × 100 × fator_saque²) ^ expoente + segundos_iniciais) × fator_duração
   ```
4. **Preenchimento:** as opções são preenchidas da que rende mais para a que rende menos (4 → 3 → 2 → 1), na ordem da prioridade escolhida.
   - *Todas voltam juntas:* o script acha o menor tempo (nunca maior que o escolhido) em que as opções livres, juntas, carregam todas as tropas disponíveis, e cada opção recebe a carga máxima para esse tempo. Unidades que não couberam (só unidades inteiras) vão para o espaço que sobra até o tempo escolhido.
   - *Maior saque:* cada opção recebe tropas até a carga máxima para o tempo escolhido.
5. **Pelo menos 10 de população por envio:** o jogo recusa envios menores (por exemplo, 10 lanceiros, 3 cavalarias leves, 2 cavalarias pesadas ou 1 paladino). Se um envio ficaria menor, o script deixa de usar a opção que rende menos e divide as tropas de novo entre as melhores. Uma aldeia com menos de 10 de população para enviar é ignorada.
6. **Arredondamento sempre para baixo:** nenhuma coleta passa do tempo.
7. **Carga das unidades:** vem do jogo e é multiplicada pelo **fator de carga da aldeia** (`unit_carry_factor`), que muda com as habilidades dos paladinos e as bandeiras de saque, por exemplo.
8. **Saque estimado** = carga × fator de saque da opção, dividido em três partes iguais para cada envio, como o jogo faz. Madeira e argila recebem um terço arredondado para o inteiro mais próximo, e o ferro fica com o resto. Exemplos: 40 → 13 de madeira, 13 de argila e 14 de ferro; 9.302 → 3.101 de madeira, 3.101 de argila e 3.100 de ferro. É uma estimativa.

## Diferenças em relação ao Mass Scavenging

| | Mass Scavenging v2.0 | Scavenge Commander |
|---|---|---|
| Tempo | Dois tempos, um para ataque e outro para defesa, escolhido pelo tipo de tropa que a aldeia mais tem. | Um tempo para todas as aldeias, com botões prontos (2h/4h/8h) e tempo personalizado. |
| Seleção de tropas | Caixas por unidade. | Caixas por unidade e perfis de 1 clique (Ataque, Defesa, Todos). |
| Reserva | Uma reserva geral por unidade. | Reserva geral e **reserva por aldeia** (por coordenada). |
| Paladino | Pode ser marcado como qualquer unidade. | Opção para **nunca enviar**, ligada por padrão. Nobres nunca. |
| Quando sobram tropas | Ordem de envio fixa, escolhida pelo usuário. | **3 modos de prioridade:** maior carga, mais barato de repor, proporcional. |
| Quando faltam tropas | Por padrão espalha as tropas entre as opções para voltarem juntas. Há uma opção para priorizar as que rendem mais. | A mesma escolha: **Todas voltam juntas** (padrão) ou **Maior saque**. |
| Carga das unidades | Valores padrão × fator de carga da aldeia. | Lê do jogo quando possível × fator de carga da aldeia. |
| Fator de saque | Fixo no código. | Lido da página, com os valores padrão como reserva. |
| Limite de carga no envio | Sem limite (`carry_max` muito alto). | A carga exata do envio, uma garantia extra de não passar do tempo. |
| Pontos Premium | Botão opcional que envia usando a versão Premium da coleta, que aumenta o saque mas gasta Pontos Premium a cada envio. | Nunca gasta Pontos Premium: todo envio é uma coleta normal. Só precisa da Conta Premium para abrir a tela de coleta em massa. |
| Resumo antes de enviar | — | Barra com recursos estimados, quando tudo volta, aldeias, envios e lotes. |
| Prévia | Mostra os envios de um lote. | Tabela recolhível com tropas, carga, saque e retorno de cada aldeia. |
| Cronômetro e alertas | — | Próximos retornos, contagem regressiva, aviso no painel e no título da aba (sem som). |
| Perfis salvos | Salva uma configuração. | Vários perfis com nome (salvar, carregar, excluir). |
| Idiomas | Vários idiomas na interface. | Português (Brasil) e inglês, com detecção automática e seletor. |

## Jogo limpo

- Cada envio precisa de um clique seu. Nenhum timer, loop ou evento envia, clica ou recarrega nada.
- As requisições ao jogo, tanto leitura de páginas quanto envios, têm pelo menos **200 ms** de intervalo (no máximo 5 por segundo).
- Sem bibliotecas ou arquivos externos. O script é JavaScript puro e usa só as funções do próprio jogo para enviar.
- As configurações ficam salvas só no seu navegador (`localStorage`, chave `scavengeCommander_v1`).

## Idiomas

| Idioma | Código |
|---|---|
| Português (Brasil) | `pt-BR` |
| English | `en` |

O idioma é escolhido assim:
1. o que você escolheu no seletor **Idioma** do painel, se já escolheu;
2. senão, português, se o site terminar em `.com.br` (o servidor brasileiro);
3. senão, inglês (inclusive no mundo beta ZZ1).

A escolha no seletor fica salva, então você só escolhe uma vez.

Os nomes das opções de coleta seguem o idioma do painel, mesmo num servidor de outro idioma (como o ZZ1, em inglês).

Quer outro idioma? As traduções ficam num único dicionário dentro do `script.js`. Veja a seção 8 do [`CLAUDE.md`](CLAUDE.md).

## Problemas comuns

| Sintoma | O que fazer |
|---|---|
| As opções aparecem como "Opção 1, 2, 3, 4" e/ou aparece "Não foi possível ler os dados" | O script não conseguiu ler os dados da página. Rode `ScavengeCommander.debug()` no Console (F12) e abra uma issue com o resultado. Ele mostra só nomes de campos e quantidades, sem os dados da sua conta. |
| "O jogo pediu a verificação contra bots" | Resolva a verificação no jogo e clique em **Calcular** de novo. |
| "Tempo curto demais" | O tempo escolhido é menor que a coleta mais curta possível no mundo. Use um tempo igual ou maior que o mínimo mostrado embaixo do campo de tempo. |
| "Nenhum envio possível com essas configurações" | Confira se há unidades marcadas, se a reserva não está alta demais e se há opções marcadas e liberadas. |
| O botão de envio sumiu | Uma configuração mudou depois do cálculo, ou um lote falhou. Clique em **Calcular** de novo. |
| "Sem coordenada conhecida..." | O script não achou a coordenada de algumas aldeias, então a reserva por aldeia não vale para elas. A reserva geral continua valendo. |
| O link antigo continua carregando a versão anterior | O `@main` fica em cache. Use o link com o hash do commit ou com a tag de versão. |

## Desenvolvimento

A especificação completa, as regras, o algoritmo e o checklist de testes estão no [`CLAUDE.md`](CLAUDE.md) (em inglês).

**Testar com poucas aldeias:** para ver vários lotes com poucas aldeias, rode `ScavengeCommander.setBatchSize(1)` no Console (F12) e clique em **Calcular**. Cada lote passa a ter um envio só, e o painel mostra um aviso de "modo de teste". O valor não fica salvo: recarregue a página para voltar a 50.

## Créditos

Inspirado no *Mass Scavenging v2.0* de Sophie "Shinko to Kuma". Nenhum trecho de código foi copiado.
