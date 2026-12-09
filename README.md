<div align="center">

<img src="docs/banner.svg" alt="Radar Social: inteligência competitiva em redes sociais, com IA" width="100%" />

<br />

**Informe o seu @ do Instagram. A IA entende o seu negócio, encontra os concorrentes, compara posts, anúncios e sites, descobre quem está por trás de cada empresa e diz o que fazer.**

<br />

![Bun](https://img.shields.io/badge/runtime-Bun-f9f1e1?logo=bun&logoColor=black)
![Elysia](https://img.shields.io/badge/API-Elysia-7a5af8)
![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178c6?logo=typescript&logoColor=white)
![Vite](https://img.shields.io/badge/front-Vite-646cff?logo=vite&logoColor=white)
![IA](https://img.shields.io/badge/IA-Claude%20%C2%B7%20OpenAI%20%C2%B7%20Gemini%20%C2%B7%20local-ee46bc)
![Dados](https://img.shields.io/badge/dados-Monid-12b76a)
![Licença](https://img.shields.io/badge/licen%C3%A7a-MIT-lightgrey)
![Idioma](https://img.shields.io/badge/idioma-pt--BR-fdb022)

[Funcionalidades](#-funcionalidades) · [Exemplo](#-exemplo-de-uso) · [Como funciona](#-como-funciona) · [Arquitetura](#-arquitetura) · [Início rápido](#-início-rápido) · [Configuração](#-configuração) · [Custos](#-custos) · [API](#-api) · [Segurança](#-segurança-e-privacidade)

</div>

---

## O que é

O **Radar Social** é uma ferramenta para times de marketing que querem entender o mercado em que competem, sem planilha e sem garimpar perfil por perfil.

Você informa o seu perfil do Instagram. A ferramenta:

1. lê o seu perfil, os seus posts e o seu site;
2. usa IA para **entender o seu negócio** (nicho, público, ofertas, tom de voz);
3. **descobre concorrentes** sozinha (ou usa os que você indicar) e coleta os mesmos dados deles;
4. compara números, anúncios, sites e conversas do mercado;
5. descobre **quem é o dono** de cada empresa concorrente;
6. gera um relatório com **o que está funcionando para os concorrentes e ações priorizadas para você**;
7. e, se você quiser, **volta a coletar sozinha** toda semana e mostra o que mudou.

Os dados das redes vêm do [Monid](https://monid.ai), um catálogo de endpoints pago por uso (a maior parte do que o Radar usa é gratuita ou custa frações de centavo). A inteligência vem do Claude no seu computador ou de qualquer API que você conecte.

---

## ✨ Funcionalidades

### 🧠 Análise guiada por IA

- **Entende o seu negócio** a partir da bio, dos posts e do site: nicho, público-alvo, ofertas, tom de voz e diferenciais.
- **Descobre concorrentes automaticamente**: gera termos de busca a partir do seu negócio, procura perfis no Instagram e a IA escolhe os melhores (diretos, indiretos e referências), explicando o porquê de cada um.
- Você pode **indicar concorrentes que já conhece**, dizer **o que quer que a IA faça** (ex.: "quero vender mais pós-graduações") e escolher **quantos concorrentes** analisar.
- Acompanhamento em tempo real de cada etapa, com custo acumulado.
- **Cancelar a qualquer momento**: errou o @? O botão **Cancelar análise** interrompe na hora as consultas ao Monid e a chamada da IA que estavam rodando, descarta a análise (ela não vai para o histórico) e devolve você ao formulário com tudo preenchido.
- **Falha rápida com @ errado**: se o seu perfil não existe ou não é público, a análise para em cerca de 20 segundos com uma mensagem clara, em vez de gastar tempo e saldo coletando dados de um perfil que não existe. Um concorrente digitado que não existe é ignorado, com aviso, e o resto segue.

### 👥 Concorrentes sob o seu controle

- Tabela com seguidores, engajamento, frequência de posts, nota do site e nível de ameaça.
- **"Não é concorrente"**: remova um perfil que a IA sugeriu errado. Os números são recalculados na hora, o perfil vai para uma lista de **ignorados** (com botão de restaurar) e **nunca mais é sugerido** nas próximas análises daquele perfil.
- **Atualizar e buscar substituto**: a IA troca o removido por outro candidato e refaz as recomendações.
- **Adicionar concorrente** depois da análise pronta.

### 📸 Posts: galeria, filtros e detalhe

- **Galeria** com Instagram, TikTok e Facebook, ordenada por **relevância** (engajamento relativo ao tamanho de cada conta), mais vistos, mais comentados, mais curtidos, mais compartilhados ou mais recentes.
- Filtros por **perfil** (todos, só o seu, só concorrentes, um específico) e por **formato** (foto, vídeo, carrossel).
- **Curtidas que o Instagram esconde**: para quem lê de fora, o Instagram devolve o valor falso `3` em posts recentes e em colaborações. O Radar reconhece isso, mostra **"–"** no lugar e deixa o post **fora das médias e do cálculo de engajamento** (comentários e visualizações continuam valendo), em vez de usar um número errado.
- **Detalhe do post**: curtidas, comentários, views, engajamento, comparação com a **média do perfil**, posição entre os posts da conta, dia e hora de publicação (e se foi no melhor horário do perfil), legenda completa, hashtags e os **comentários mais curtidos**.

### 📊 Dashboard de posts

Gráficos interativos (SVG puro, sem bibliotecas), com a métrica à sua escolha (engajamento relativo, curtidas, comentários ou visualizações):

| Gráfico | Responde |
|---|---|
| **Resumo** | Seu melhor post, o melhor do mercado (e quantas vezes maior que o seu) e a sua posição |
| **Quem mais entrega** | Média por perfil, com a mediana dos concorrentes |
| **Post campeão de cada perfil** | O seu mais visto contra o mais visto de cada concorrente |
| **Tendência ao longo do tempo** | Passe o mouse para ver o post (miniatura, legenda, valor) e clique para abrir |
| **Ritmo de publicação** | Posts por semana de cada perfil |
| **Melhores dias e horários** | Mapa de calor por dia e período, do mercado e do seu perfil |
| **Formatos que funcionam** | Foto, vídeo e carrossel: mercado contra você |
| **Mapa de posicionamento** | Frequência × engajamento × audiência |

Todo número é clicável: barras, formatos, células do mapa de calor e bolhas abrem a **lista de posts por trás dele**.

### 📣 Anúncios dos concorrentes

Dados da **Biblioteca de Anúncios da Meta** (Brasil): anúncios ativos, novos nos últimos 30 dias, há quanto tempo cada um está no ar, formato, CTA, página de destino e plataformas. Anúncio ativo há mais de 30 dias é marcado como **provável vencedor**, porque ninguém mantém no ar um anúncio que não converte. A página do anunciante precisa estar ligada ao Instagram do perfil; se a correspondência for só pelo nome, a tela avisa para você conferir, para não atribuir anúncios de outra empresa.

### 🌐 Análise de sites

Nota de **0 a 100** para o site do link da bio (inclusive seguindo agregadores de link), comparada com a dos concorrentes: HTTPS, velocidade de resposta, título, meta description, H1, Open Graph, dados estruturados, texto alternativo das imagens, **Pixel da Meta**, Analytics, TikTok Pixel, WhatsApp, formulários e CTAs, com a lista do que melhorar e do que já está bom.

### 🕵️ Quem está por trás

A partir do **CNPJ**, mostra empresa, situação, data de abertura, capital, porte, atividade, **quadro de sócios e administradores** (olhando dentro de holdings), e perfis profissionais, com uma **leitura da IA** (quem controla, estrutura societária, sinais para o marketing e confiança da leitura).

- O CNPJ é achado na bio, no site (inclusive política de privacidade e termos) ou, como plano B, por busca conferida pela IA contra o cadastro da Receita. Quando não há certeza, a tela mostra candidatos para você escolher, ou deixa você **informar o CNPJ**.
- Só dados cadastrais públicos de empresa. **Nada de e-mail ou telefone pessoal.**

### 🌍 Mercado

Conversas no **Reddit**, resultados do **Google** (Brasil) e vídeos em alta no **TikTok** para as palavras-chave do seu negócio, com as oportunidades que a IA enxerga.

### ✅ Recomendações

Resumo executivo, pontos fortes e fracos, **ações priorizadas** (prioridade, impacto, esforço, prazo e KPI, com caixa para marcar o que já foi feito), o que está funcionando para cada concorrente, **ideias de conteúdo** com gancho, lacunas e ganhos rápidos do seu site, oportunidades e riscos.

### ⏱️ Monitoramento recorrente

Ligue o monitoramento de uma análise e escolha a frequência (**diária, semanal ou mensal**). A cada coleta o Radar compara com a anterior e mostra:

- seguidores ganhos ou perdidos, posts novos e **posts acima do normal**;
- anúncios que **começaram ou pararam**, mudanças de ritmo e de nota do site;
- um **resumo da IA** com destaques e "para agir";
- um **gráfico de evolução** (seguidores, engajamento, posts por semana, anúncios ativos, nota do site).

### 🔎 Histórico profundo

Modo **Rápido** (12 posts por perfil, grátis) ou **Profundo** (36 posts no Instagram e 30 vídeos no TikTok por perfil, cerca de US$ 0,01 por perfil) para tendências e mapas de calor mais confiáveis.

### ⚙️ Configurações na própria tela

Conecte a **chave do Monid** e escolha a **IA** (ver [Configuração](#-configuração)), com botão de **testar conexão**. Na primeira execução, um aviso guia o que falta.

---

## 🎬 Exemplo de uso

Um teste real, feito com um perfil que não estava na base: **`@cobasi`**, modo **Profundo**, 2 concorrentes automáticos, com busca de donos e todas as plataformas.

1. Em **Nova análise**, informar `cobasi`, o objetivo ("aumentar vendas online de ração e produtos pet") e marcar o histórico profundo.
2. A tela de progresso lista cada etapa com o custo acumulado (34 etapas, **US$ 0,054** no total). Em qualquer momento dá para **Cancelar análise**.
3. A IA entendeu o negócio (rede de pet shop com loja física, e-commerce, app e WhatsApp), buscou candidatos e escolheu `@nascimentoracoes` e `@petsuppliesplus`.
4. O resultado trouxe, para cada perfil, seguidores, engajamento, 36 posts, vídeos do TikTok, páginas do Facebook, anúncios da Meta (40 ativos no `@cobasi`), nota do site (79 contra 65 e 35) e quadro societário quando o CNPJ foi encontrado.
5. A IA gerou o resumo executivo, **8 ações priorizadas** e **6 ideias de conteúdo**. O destaque foi o gargalo de conversão: site sem Pixel da Meta, H1 e Open Graph, com 40 anúncios ativos mandando tráfego para ele.

Dados que o provedor não tem não derrubam a análise. Neste teste, um concorrente sem anúncios, sem TikTok e sem página no Facebook, e uma busca do Reddit que devolveu 404, aparecem como etapas com aviso, e o relatório segue com o que existe.

---

## 🔄 Como funciona

```mermaid
flowchart LR
    A["Seu @ do Instagram"] --> B["Coleta seu perfil,<br/>posts e site"]
    B --> C["IA entende<br/>o seu negócio"]
    C --> D["Busca e escolhe<br/>concorrentes"]
    D --> E["Coleta dos concorrentes:<br/>posts · anúncios · site · sócios"]
    E --> F["Escuta de mercado<br/>Reddit · Google · TikTok"]
    F --> G["Métricas + IA gera<br/>as recomendações"]
    G --> H["Dashboard e relatório"]
    G --> I["Monitoramento recorrente"]
    I -. "volta a coletar e<br/>mostra o que mudou" .-> E
```

As chamadas ao Monid têm **cache de 6 horas** em disco e rodam com concorrência limitada, para não gastar saldo repetindo consultas.

---

## 🏗️ Arquitetura

Duas partes pequenas, em **TypeScript** de ponta a ponta, que conversam por uma API REST:

```mermaid
flowchart TB
    subgraph Web["web/  ·  Vite + TypeScript (sem framework)"]
        APP["app.ts<br/>estado, rotas e eventos"] --> VIEWS["views.ts · charts.ts<br/>renderizadores puros (string → HTML/SVG)"]
    end
    subgraph Server["server/  ·  Bun + Elysia + TypeScript"]
        API["index.ts<br/>rotas REST + arquivos do front"] --> JOBS["jobs.ts<br/>pipeline da análise"]
        JOBS --> COL["collectors.ts · ads.ts · site.ts · owners.ts"]
        JOBS --> AI["ai.ts<br/>Claude local · Anthropic · OpenAI-compatível"]
        JOBS --> AN["analyze.ts<br/>métricas e insights (sem IA)"]
        API --> MON["monitor.ts<br/>snapshots, diff e agendador"]
        COL --> MONID["monid.ts<br/>CLI do Monid, cache e concorrência"]
        JOBS -. "cancel.ts<br/>AbortController por análise" .-> MONID
    end
    APP -- "fetch /api" --> API
    MONID --> EXT[("Monid · BrasilAPI")]
    AI --> LLM[("Claude / API")]
    JOBS --> DATA[("data/<br/>jobs · cache · monitores")]
```

**Camadas e responsabilidades**

| Camada | Arquivos | Regra de ouro |
|---|---|---|
| **Rotas** | `server/index.ts` | Só valida a entrada e delega. Escuta em `127.0.0.1`; rotas de configuração só aceitam a própria máquina |
| **Pipeline** | `server/jobs.ts` | Orquestra as etapas, guarda o progresso e o custo, e persiste o resultado em `data/jobs/` |
| **Coletores** | `server/collectors.ts`, `ads.ts`, `site.ts`, `owners.ts`, `discover.ts` | Um por fonte. Devolvem dados normalizados e **nunca lançam**: erro vira `{ error }` |
| **Acesso a dados** | `server/monid.ts` | Único ponto que fala com o Monid: cache em disco (6 h), no máximo 4 chamadas em paralelo, download de respostas grandes |
| **Análise** | `server/analyze.ts` | Métricas e insights **determinísticos**, sem IA e sem custo |
| **IA** | `server/ai.ts`, `settings.ts` | Interface única (`askJSON`) sobre os provedores; o resto do código não sabe qual IA está ligada |
| **Monitoramento** | `server/monitor.ts` | Guarda snapshots, calcula o que mudou, gera alertas e resumo; um agendador no processo dispara as coletas |
| **Cancelamento** | `server/cancel.ts` | Cada análise roda com um `AbortController` (via `AsyncLocalStorage`). Cancelar encerra os processos filhos e as requisições em andamento |
| **Tipos** | `shared/types.ts` | Contrato único (`Post`, `Account`, `Job`…) usado pelo servidor e pelo front |
| **Front** | `web/src/` | Estado simples em `app.ts`; `views.ts` e `charts.ts` só transformam dados em HTML/SVG, então rodam e são testados fora do navegador |

**Fluxo de uma análise**

1. `POST /api/jobs` cria a análise e a roda em segundo plano; o front acompanha por polling em `GET /api/jobs/:id`.
2. O pipeline coleta o seu perfil primeiro. Se ele não existir, **falha rápido**.
3. A IA entende o negócio e escolhe os concorrentes entre os candidatos encontrados.
4. Concorrentes são coletados em paralelo (com o limite do `monid.ts`). Cada etapa é registrada com tempo e custo.
5. `analyze.ts` calcula os números; a IA escreve as recomendações a partir deles.
6. O resultado é salvo em `data/jobs/<id>.json`. O monitoramento, se ligado, repete a coleta e compara com o último snapshot.

**Decisões de projeto**

- **Números sem IA, texto com IA.** Toda métrica vem de código determinístico; a IA só interpreta. Assim os números são auditáveis.
- **Dado ausente nunca vira zero.** Curtida escondida, perfil sem posts e métrica indisponível ficam fora das contas em vez de distorcer as médias.
- **Fontes e IA trocáveis.** Trocar de provedor de dados é editar um coletor; trocar de IA é uma configuração.
- **Sem framework e sem biblioteca de gráfico no front.** Os renderizadores são funções puras, e os gráficos são SVG escrito à mão.
- **Tudo local.** Sem banco de dados: arquivos JSON em `data/`, fora do Git.

---

## 🚀 Início rápido

**Requisitos**

- [Bun](https://bun.sh) 1.1 ou superior (roda o servidor TypeScript direto, sem compilar)
- Node.js (só para instalar o CLI do Monid)
- Uma conta no [Monid](https://app.monid.ai) com saldo
- Uma IA: o [Claude Code](https://claude.com/claude-code) instalado na sua máquina **ou** uma chave de API

**Instalação**

```bash
git clone https://github.com/AbnerSilvaBarbosa/radar-social.git
cd radar-social

npm i -g @monid-ai/cli     # CLI do Monid (uma vez)
bun install
bun run start              # gera o front (Vite) e sobe em http://localhost:3000
```

Para desenvolver com recarga automática, use dois terminais: `bun run dev` (API em `:3000`) e `bun run dev:web` (front com Vite em `:5173`, que encaminha `/api` para a API).

**Primeiro uso**

1. Abra <http://localhost:3000> e vá em **Configurações** (menu lateral).
2. Cole a chave do Monid (crie em <https://app.monid.ai/access/api-keys>) e clique em **Salvar e testar**.
3. Escolha a IA e clique em **Testar conexão**.
4. Volte para **Nova análise**, informe o seu @ e clique em **Analisar**.

---

## 🔧 Configuração

### Chave do Monid

Fica guardada no cofre do próprio CLI do Monid (`monid keys`), nunca no repositório. Pela tela de Configurações ou pelo terminal:

```bash
monid keys add -k monid_live_SUACHAVE -l main
```

### Inteligência artificial: dois modos

| Modo | Quando usar | O que é preciso |
|---|---|---|
| **Usar o Claude desta máquina** | Você roda a ferramenta no seu computador | [Claude Code](https://claude.com/claude-code) instalado e logado (`claude auth login`). Usa a sua própria assinatura. |
| **Conectar uma API** | Hospedar, usar em equipe, ou sem o Claude Code | Chave de API do provedor, pago por uso |

Provedores de API suportados: **Anthropic**, **OpenAI**, **OpenRouter**, **Google Gemini** e **local ou personalizado** (qualquer API compatível com a da OpenAI, como Ollama e LM Studio).

> **Por que não existe um botão "Entrar com Claude" para todo mundo?**
> As [regras da Anthropic](https://code.claude.com/docs/en/legal-and-compliance) não permitem que apps de terceiros ofereçam login do Claude.ai nem usem as credenciais de assinatura de outras pessoas. Por isso o modo "Claude desta máquina" só chama o binário oficial que **você mesmo** já logou, e a ferramenta nunca vê nem guarda o seu login. Para hospedar ou compartilhar, use chaves de API.

### Variáveis de ambiente (opcionais)

Tudo pode ser feito pela tela. Copie `.env.example` se quiser fixar algo:

| Variável | Padrão | Para que serve |
|---|---|---|
| `PORT` | `3000` | Porta do servidor |
| `HOST` | `127.0.0.1` | Endereço de escuta. Mude só se souber o que está fazendo |
| `SETTINGS_TOKEN` | – | Permite alterar configurações de fora da máquina (header `x-settings-token`) |
| `CACHE_HOURS` | `6` | Validade do cache das chamadas ao Monid |
| `ANTHROPIC_API_KEY` | – | Alternativa à tela de Configurações |
| `AI_MODEL` | – | Modelo padrão da IA |
| `CLAUDE_BIN` / `MONID_BIN` | `claude` / `monid` | Caminho dos CLIs |

---

## 💸 Custos

A maioria dos endpoints usados é **gratuita** (com limite diário por workspace) ou custa **frações de centavo**. Valores de referência, medidos em testes reais:

| Item | Custo |
|---|---|
| Perfil, posts (12), TikTok, Reddit, comentários, LinkedIn (camada grátis) | **US$ 0** |
| Cadastro de CNPJ e sócios (BrasilAPI, direto) | **US$ 0** |
| Busca do Google (por consulta) | ~US$ 0,001 |
| Anúncios da Meta (30 por página) | ~US$ 0,002 |
| Histórico profundo (3 páginas) | ~US$ 0,006 por plataforma e perfil |
| IA | Seu plano do Claude Code (modo local) ou o consumo da sua chave de API |
| **Análise completa** (3 perfis, anúncios e histórico profundo) | **~US$ 0,03** no Monid |
| **Cada coleta do monitoramento** | poucos centavos |

> A camada grátis tem limite (cerca de 50 chamadas por hora, 200 por dia, por workspace). Para análises grandes, o Radar usa endpoints pagos de fallback quando o grátis falha.

---

## 🗺️ De onde vêm os dados

| Dado | Fonte |
|---|---|
| Instagram (perfil, posts, comentários, busca de perfis) | Monid |
| TikTok (vídeos, busca, comentários) | Monid |
| Facebook (páginas e posts) | Monid |
| Anúncios | Biblioteca de Anúncios da Meta, via Monid |
| Reddit e Google | Monid |
| LinkedIn (cargo e empresa) | Monid |
| CNPJ, quadro de sócios | [BrasilAPI](https://brasilapi.com.br) (dados públicos da Receita Federal) |
| Sites | Leitura direta do HTML, feita pelo próprio Radar |

Os endpoints exatos ficam em `server/collectors.ts`, `server/ads.ts` e `server/owners.ts`. Trocar de provedor é editar um arquivo.

---

## 🔌 API

O front é um consumidor da API REST do Elysia, então dá para automatizar tudo.

| Método e rota | Função |
|---|---|
| `POST /api/jobs` | Inicia uma análise (`me`, `competitors`, `objective`, `platforms`, `autoDiscover`, `owners`, `depth`, `maxCompetitors`) |
| `GET /api/jobs` · `GET /api/jobs/:id` | Lista e lê análises (inclui progresso) |
| `POST /api/jobs/:id/cancel` | Cancela uma análise ou atualização em andamento (devolve o custo gasto até ali) |
| `POST /api/jobs/:id/competitors/:handle/(exclude\|restore)` | Remove ou restaura um concorrente |
| `POST /api/jobs/:id/refresh` | Atualiza recomendações, com `replace` e `add` |
| `POST /api/jobs/:id/owners/:handle` | Descobre dono e sócios (aceita `cnpj`) |
| `GET /api/post-comments?platform=&url=` | Comentários de um post |
| `GET/POST /api/jobs/:id/monitor` · `POST …/monitor/run` | Configura, lê e executa o monitoramento |
| `GET /api/balance` | Saldo do Monid |
| `GET/POST /api/settings…` | Configurações (somente na própria máquina) |

---

## 🛡️ Segurança e privacidade

- **Tudo roda localmente.** O servidor escuta em `127.0.0.1` por padrão.
- **Chaves nunca vão para o Git.** A do Monid fica no cofre do CLI; a da IA, em `data/settings.json` (permissão `600`, ignorado pelo Git). Respostas da API mostram só uma dica da chave (`sk-a…f3d9`).
- **Configurações só podem ser alteradas na própria máquina** (ou com `SETTINGS_TOKEN`).
- ⚠️ **Não exponha a porta na internet sem autenticação.** Quem tiver acesso poderia gastar o seu saldo do Monid e o da sua IA.
- Os resultados das análises, o cache e os monitoramentos ficam em `data/` (também fora do Git). Apague a pasta para limpar tudo.
- **Só dados públicos.** Perfis públicos, anúncios da biblioteca pública da Meta e dados cadastrais públicos de empresas. A ferramenta não coleta e-mails nem telefones pessoais.

> **Uso responsável:** respeite os termos das plataformas e a LGPD. O Radar é feito para inteligência competitiva sobre **empresas**, não para vigiar pessoas. Este projeto **não é afiliado** ao Instagram, Meta, TikTok, Google, Reddit, Anthropic, OpenAI ou ao Monid.

---

## 🧱 Estrutura

```
radar-social/
├── server/                 # API (Bun + Elysia, TypeScript)
│   ├── index.ts            # rotas REST, arquivos do front e agendador
│   ├── jobs.ts             # pipeline da análise, exclusão de concorrentes, refresh, cancelamento
│   ├── collectors.ts       # um coletor por plataforma (com fallback entre provedores)
│   ├── monid.ts            # execução dos endpoints do Monid, cache e concorrência
│   ├── ai.ts               # provedores de IA (Claude local, Anthropic, OpenAI-compatível)
│   ├── analyze.ts          # métricas e leituras automáticas
│   ├── site.ts             # nota e diagnóstico de sites
│   ├── ads.ts              # Biblioteca de Anúncios da Meta
│   ├── owners.ts           # CNPJ, sócios e perfis profissionais
│   ├── monitor.ts          # snapshots, diff, alertas e resumo
│   ├── discover.ts         # descoberta de concorrentes
│   ├── cancel.ts           # cancelamento cooperativo (AbortController)
│   └── settings.ts         # configurações e segredos locais
├── shared/types.ts         # tipos do domínio, usados pelo servidor e pelo front
├── web/                    # front (Vite + TypeScript)
│   ├── index.html
│   ├── public/favicon.svg
│   └── src/
│       ├── app.ts          # estado, navegação e eventos
│       ├── views.ts        # renderizadores (strings HTML puras)
│       ├── charts.ts       # gráficos em SVG
│       ├── util.ts
│       └── style.css
├── tests/                  # testes automáticos (bun test)
├── docs/                   # logo e banner
├── dist/                   # front compilado (gerado, fora do Git)
└── data/                   # análises, cache, monitores e segredos (fora do Git)
```

## 🧪 Scripts e testes

| Comando | O que faz |
|---|---|
| `bun run start` | Compila o front e sobe tudo em `http://localhost:3000` |
| `bun run dev` | API com recarga automática |
| `bun run dev:web` | Front com Vite (recarga instantânea), encaminhando `/api` |
| `bun run typecheck` | Verifica os tipos de servidor e front (`tsc --noEmit`) |
| `bun test` | Testes das regras de negócio: curtidas escondidas, métricas, ranking, CNPJ, cancelamento |
| `bun run build` | Só gera o front em `dist/` |

---

## ⚠️ Limitações conhecidas

- Os endpoints gratuitos devolvem os **últimos 12 posts** por conta; o modo profundo amplia isso para 36, o que ainda é uma amostra pequena para tendências longas.
- **Métricas privadas** (alcance, tempo assistido, retenção, horários de pico) só existem dentro de cada conta e **não** podem ser obtidas dos concorrentes.
- Achar o **CNPJ** nem sempre é possível automaticamente; nesses casos a ferramenta pede confirmação em vez de chutar.
- O LinkedIn grátis retorna homônimos com frequência; a IA só confirma um perfil quando cargo e empresa combinam.
- Nem todo concorrente tem presença em todas as plataformas (TikTok, Facebook, anúncios).
- O **monitoramento agendado só roda com o servidor ligado**. Para rodar sempre, hospede o servidor (e proteja o acesso).
- A busca de anúncios cobre o **Brasil** e traz até 30 anúncios por página.
- **Curtidas de posts recentes e de colaborações** podem não estar disponíveis (o Instagram esconde de quem lê de fora); esses posts ficam de fora das médias.
- **Comentários e visualizações** vêm da leitura pública e podem diferir do painel do Instagram: os comentários podem incluir respostas, e as visualizações são as reproduções (que contam repetições).
- **Cancelar** interrompe o que está em andamento, mas uma consulta que o Monid já recebeu pode ser cobrada (frações de centavo). Coletas do monitoramento e buscas de sócios não são canceláveis.

---

## 🧭 Ideias para o futuro

- Exportar o relatório em PDF ou apresentação
- Palavras-chave e SEO: onde o concorrente aparece no Google e você não
- Reputação: reviews do Google Maps e Reclame Aqui
- Métricas privadas do **seu** perfil pela API oficial da Meta
- Alertas por e-mail ou WhatsApp no monitoramento
- Multiusuário e autenticação, para hospedagem em equipe

---

## 🤝 Contribuindo

Issues e pull requests são bem-vindos. Para desenvolver:

```bash
bun install
bun run dev          # API com recarga automática
bun run dev:web      # front com Vite
bun run typecheck && bun test
```

Antes de abrir um PR, confira que **nenhuma chave, análise ou dado pessoal** entrou no commit (`git status` não deve listar nada de `data/` nem `.env`).

---

## 📄 Licença

[MIT](LICENSE).
