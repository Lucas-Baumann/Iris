# Especificação Inicial — Íris (Ecossistema Olimpo)

> **Status:** Fase de descoberta & planejamento · **Nome oficial:** **Íris** *(slug sugerido: `iris`)*  
> **Ecossistema:** módulo do **Hub Olimpo** *(ver contexto global em [`../OLIMPO_CONTEXT.md`](../OLIMPO_CONTEXT.md))*  
> **Conceito da marca:** inspirado em **Íris** (deusa grega do arco-íris e mensageira que conecta mundos), traduzindo clareza temporal, fluxo do dia e conexão entre compromissos e rotinas.  
> **Objetivo deste documento:** servir como contexto inicial completo para um novo chat dedicado ao planejamento e desenvolvimento do **Íris**.

---

## 1. Visão do Produto

Aplicação **Mobile + Web + API própria** focada em **calendário, blocos de tempo (time-blocking) e estruturação de rotina diária**:
1. **Linha do Tempo / Blocos do Dia:** organizar o dia em blocos visuais claros (trabalho, foco, treino, casa, lazer) em vez de listas soltas sem horário.
2. **Rotinas & Hábitos Recorrentes:** rotinas matinais, noturnas e hábitos com recorrência flexível (diário, dias úteis, dias específicos da semana) e acompanhamento de constância (*streak*).
3. **Calendário & Eventos:** visão diária, semanal e mensal limpa, com suporte a lembretes e eventos compartilhados (casal/casa) ou pessoais.
4. **Ponte do Ecossistema Olimpo (Futuro):** receber automaticamente lembretes/marcos de outros apps do Olimpo (ex.: vencimentos de contas do **Héstia**, treinos/pesagens do **Apolo**).

### O que está FORA de escopo no MVP
- ❌ **Gestão financeira:** fica isolada no **Héstia**.
- ❌ **Calorias / saúde detalhada:** fica isolada no **Apolo**.
- ❌ **Complexidade de ferramenta corporativa (Jira/Asana):** o foco é leveza, clareza visual e adesão no dia a dia pessoal/familiar.

---

## 2. Identidade Visual & Iconografia (Já Aprovada)

O **Íris** herda 100% da base estrutural do **Design System Olimpo**, mudando apenas a **cor assinatura** e o **símbolo**:

- **Cor Assinatura (Celeste):**
  - `brand.primary`: `#0EA5E9`
  - `brand.primaryHover`: `#38BDF8`
  - `brand.primaryDeep`: `#0369A1`
- **Superfícies Dark Mode *(Principal)*:**
  - Fundo `#0B0D12` · Superfície/Cards `#141821` · Elevado `#1B2130` · Borda `#232938`
  - Texto Primário `#F8FAFC` · Texto Secundário `#94A3B8`
- **Superfícies Light Mode:**
  - Fundo `#F8FAFC` · Superfície `#FFFFFF` · Elevado `#F1F5F9` · Borda `#E2E8F0`
  - Texto Primário `#0F172A` · Texto Secundário `#475569`
- **Semântica:** concluído `#10B981` · atenção/pendente `#F59E0B` · atrasado/conflito `#EF4444`
- **Símbolo Oficial (I1 · Arco + Ponto Orbital):** dois arcos concêntricos representando o ciclo do dia, com ponto central ("hoje") e ponto orbital (evento).
  - SVGs oficiais: [`../assets/brand/iris-mark-dark.svg`](../assets/brand/iris-mark-dark.svg), [`../assets/brand/iris-mark-celeste.svg`](../assets/brand/iris-mark-celeste.svg), [`../assets/brand/iris-mark-transparent.svg`](../assets/brand/iris-mark-transparent.svg)
- **Norte de Iconografia:** **Lucide** (`lucide-react` / `lucide-react-native`), estilo **Outline (`1.75px` Web / `2px` Mobile, pontas arredondadas) + Badge Translúcido** (`15%` fundo / `25%` borda no Dark · `10%` / `18%` no Light), escala `16px / 20px / 24px`.
- **Tipografia:** `Inter` + `JetBrains Mono` (horários/códigos) com `tabular-nums` obrigatório em horários, durações e métricas.

---

## 3. Stack Sugerida (Alinhada ao Hestia / Olimpo)

| Camada | Tecnologias |
| :--- | :--- |
| **Back-end (`apps/api`)** | Node.js (v20+), TypeScript, **Fastify**, **Prisma ORM**, **PostgreSQL**, **Zod**, **JWT**, **Swagger/OpenAPI**, **Vitest** |
| **Mobile (`apps/mobile`)** | React Native, **Expo**, TypeScript, **Expo Router**, `lucide-react-native` |
| **Web (`apps/web`)** | React, **Vite**, TypeScript, **Tailwind CSS**, **Recharts**, `lucide-react` |
| **Compartilhado (`packages/shared`)** | Schemas Zod, DTOs, tokens de tema e utilitários de data/recorrência |

---

## 4. Perguntas em Aberto para Definir no Novo Chat

1. O **Íris** será de uso individual ou também terá **espaço compartilhado** (como a Casa do Héstia) para agenda do casal?
2. Qual o formato principal da rotina diária: **blocos com horário fixo** (ex.: 09:00–11:00), **períodos do dia** (Manhã / Tarde / Noite), ou **ambos**?
3. Precisa de integração/importação com **Google Calendar** ou será 100% próprio no MVP?
4. Quais notificações/lembretes são essenciais logo na Fase 1/2?

---

## 5. Prompt Pronto para Iniciar o Chat do Íris

```text
Quero planejar e estruturar o projeto Íris (app de calendário, blocos de tempo e rotina do ecossistema Olimpo).
Leia primeiro `OLIMPO_CONTEXT.md` e `Iris/project_spec.md` para absorver toda a visão, identidade visual aprovada (Celeste #0EA5E9 + Dark #0B0D12 + Lucide Outline + Badge) e stack padrão.
Antes de escrever código, vamos refinar juntos as regras de negócio, o escopo exato do MVP e a modelagem inicial de dados (Prisma/PostgreSQL).
```
