# ♠ Royal Flush — Casino

Um casino **single-player** elegante onde joga **Poker (Texas Hold'em No Limit)** e
**Blackjack** contra adversários controlados por IA. O dinheiro é **sempre fictício**
(fichas de brincadeira) — **nunca** dinheiro real, sem pagamentos, sem registo de cartões.

Interface 100% em **português de Portugal**, com 4 temas, som e animações.

---

## ✨ Funcionalidades

- **Lobby** com saldo de fichas, estatísticas e acesso aos dois jogos.
- **Poker · Texas Hold'em No Limit**
  - Mesa até 6 lugares (1 humano + 3 a 5 bots, configurável).
  - Botão do dealer rotativo, small/big blind, pré-flop → flop → turn → river → showdown.
  - Ações: _fold, check, call, bet, raise, all-in_ com validação No-Limit.
  - **Pote principal e side pots** corretos com all-ins de stacks diferentes.
  - **Avaliador de mãos** completo (carta alta → straight/royal flush) com desempate por _kickers_.
  - Bots com **4 níveis**: Iniciante, Intermédio, Avançado (equity por Monte Carlo) e
    Profissional (IA da Claude, **opcional**, com _fallback_ automático).
- **Blackjack** (regras de casino)
  - _Shoe_ de 6 baralhos com reembaralhamento por penetração.
  - Hit, Stand, Double Down, Split e **Seguro** (quando a banca mostra Ás).
  - Blackjack natural paga **3:2**, vitória normal **1:1**, _push_ devolve a aposta.
  - A banca pede até 17 e **fica em soft 17** (S17). Totais soft/hard corretos.
- **4 temas** trocáveis em tempo real (Clássico, Vegas Glam, Moderno Escuro, Monte Carlo).
- **Som** sintetizado (Web Audio) com botão global de _mute_ e volume.
- **Persistência** total em `localStorage` (saldo, tema, definições, estatísticas).
- **Acessibilidade**: contraste, foco visível, navegação por teclado, opção de reduzir animações.
- **Responsivo** (desktop como experiência principal; jogável em telemóvel).

---

## 🧱 Stack & arquitetura

- **Next.js 15** (App Router) + **React 19** + **TypeScript**
- **Tailwind CSS** com **CSS variables** para o sistema de temas
- **Zustand** (estado global) + `localStorage` (persistência) — sem base de dados, sem backend de contas
- **Vitest** para testar a lógica de jogo

> **Princípio nuclear:** toda a lógica de regras vive em **funções puras e testáveis** em
> `lib/` (baralho, avaliador de poker, motor de blackjack, decisões dos bots), totalmente
> independentes do React. A UI apenas consome essas funções.

### Estrutura de pastas

```
/app
  /(lobby)/page.tsx          # Lobby / página inicial
  /poker/page.tsx            # Mesa de poker (orquestração)
  /blackjack/page.tsx        # Mesa de blackjack (orquestração)
  /settings/page.tsx         # Definições
  /api/ai-action/route.ts    # Endpoint server-side da IA (opcional)
  layout.tsx · globals.css   # Layout + CSS variables dos temas
/components
  /ui                        # Botões, cartas, fichas, modal, slider, navbar…
  /poker · /blackjack        # Componentes específicos de cada jogo
/lib
  /cards                     # Baralho, shuffle, RNG com semente
  /poker                     # evaluator.ts · engine.ts · equity.ts
  /blackjack                 # Motor de blackjack
  /bots                      # Decisões dos bots (todos os níveis)
  /ai                        # Cliente da rota de IA
  /sound · /storage          # Som (Web Audio) · helpers de localStorage
  constants.ts · themes.ts · cn.ts
/store                       # Zustand store (fichas, definições, stats)
/types                       # Tipos TypeScript partilhados
```

---

## 🚀 Como correr

Requisitos: **Node.js 18.18+** (testado em Node 18) e npm.

```bash
npm install
npm run dev
```

Abra **http://localhost:3000**. O `npm run dev` usa o **Turbopack** (compilador de dev
rápido e estável). Para uma build de produção:

```bash
npm run build
npm start
```

Para correr os testes da lógica de jogo:

```bash
npm test
```

---

## 🤖 IA opcional (nível "Profissional")

O site funciona **100% sem qualquer chave de API**. O nível Profissional usa a **API da
Claude** para decidir a jogada **apenas quando** uma chave está configurada e a opção está
ligada nas Definições. Caso contrário — sem chave, IA desligada, erro, _timeout_ (8s) ou
resposta inválida — o bot faz **_fallback_ automático para o nível Avançado**. O jogo
**nunca** bloqueia por causa da IA.

> A chave **nunca** é exposta ao cliente: é lida apenas no servidor, na rota
> `/api/ai-action`, a partir de `process.env.ANTHROPIC_API_KEY`.

### Configurar a chave

1. Copie o ficheiro de exemplo:
   ```bash
   cp .env.local.example .env.local
   ```
2. Crie uma chave em **https://console.anthropic.com/** (secção _API Keys_).
3. Cole-a no `.env.local`:
   ```
   ANTHROPIC_API_KEY=sk-ant-...
   ```
4. Reinicie o servidor (`npm run dev`).
5. Nas **Definições**, escolha o nível de bots **Profissional (IA)** e ligue **IA avançada**.

O modelo usado é `claude-sonnet-4-6` (configurável via `ANTHROPIC_MODEL`), com temperatura
baixa para consistência. **Cada chamada tem um pequeno custo** (tokens) — por isso é
opcional. Sem chave, joga tudo offline contra o nível Avançado.

---

## ☁️ Publicar na Vercel

1. Faça _push_ do projeto para um repositório Git (GitHub/GitLab/Bitbucket).
2. Em **https://vercel.com/new**, importe o repositório (a Vercel deteta Next.js
   automaticamente — sem configuração extra).
3. **(Opcional)** Para ativar a IA: em _Project → Settings → Environment Variables_,
   adicione `ANTHROPIC_API_KEY` com a sua chave.
4. Clique em **Deploy**. A app fica online; o estado de cada jogador vive no `localStorage`
   do próprio navegador.

> A chave de API fica como _Environment Variable_ no servidor da Vercel — nunca no código
> nem no cliente.

---

## ♻️ Notas

- **Fichas fictícias apenas.** Não envolve dinheiro real, pagamentos, dados de cartão ou
  identificação. É um jogo de entretenimento.
- Saldo inicial: **10 000 fichas**. Quando ficar sem fichas, use **Recarregar fichas**.
- Todo o progresso é local ao navegador; **Reiniciar progresso** (nas Definições) repõe
  fichas e estatísticas.

---

## 🧪 Qualidade

A lógica crítica está coberta por testes (Vitest): avaliador de mãos e desempates,
construção de _side pots_, conservação de fichas ao longo de várias mãos, coerência e
legalidade das jogadas dos bots, e regras do blackjack (pagamentos 3:2 / 1:1 / _push_,
dealer S17, seguro e _split_).
```bash
npm test
```
