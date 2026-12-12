# 📅 AgendaFlown — Sistema de Agendamento Inteligente, Automação WhatsApp & Fluxo de Caixa Blindado (v2.0)

> Aplicação web full-stack multi-tenant desenvolvida para autônomos, clínicas de estética, barbearias e salões de beleza, unificando agendamento público sem atrito com esteira de triagem assistida, automação self-service de WhatsApp Multi-Tenant (Evolution API v2), gestão de equipe e comissões, e Livro-Caixa com blindagem contábil, estorno imutável e fechamento diário.

[![React](https://img.shields.io/badge/React-19-61DAFB?style=flat-square&logo=react)](https://react.dev/)
[![Node.js](https://img.shields.io/badge/Node.js-22-339933?style=flat-square&logo=node.js)](https://nodejs.org/)
[![Express](https://img.shields.io/badge/Express-4.21-000000?style=flat-square&logo=express)](https://expressjs.com/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.x-3178C6?style=flat-square&logo=typescript)](https://www.typescriptlang.org/)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-15-4169E1?style=flat-square&logo=postgresql&logoColor=white)](https://www.postgresql.org/)
[![Prisma](https://img.shields.io/badge/Prisma-ORM%206.19-2D3748?style=flat-square&logo=prisma)](https://www.prisma.io/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind-CSS%20v4-38B2AC?style=flat-square&logo=tailwind-css)](https://tailwindcss.com/)
[![Zod](https://img.shields.io/badge/Validation-Zod%20v4-3E67B1?style=flat-square)](https://zod.dev/)
[![JWT & Bcrypt](https://img.shields.io/badge/Auth-JWT%20%2B%20Bcrypt-FF6C37?style=flat-square)](https://jwt.io/)

---

## 📌 Contexto & Problema de Negócio

Profissionais autônomos e gestores de estabelecimentos de beleza e bem-estar enfrentam três grandes gargalos operacionais:
1. **Perda de tempo no WhatsApp:** Troca manual de mensagens para negociar horários vagos, confirmar presença e lembrar clientes.
2. **Receio de automação sem triagem:** Plataformas que confirmam horários sem aprovação prévia geram conflitos na agenda.
3. **Inconsistência contábil e de repasses:** Cancelamentos que apagam lançamentos sem rastro, divergência entre faturamento por meio de pagamento, ranking de serviços e faturamento por profissional, além da falta de trava após o fechamento do caixa.

O **AgendaFlown** resolve essas dores com uma esteira de triagem assistida, uma aba dedicada **WhatsApp & Automação** (1 Salão = 1 Instância na Evolution API v2 + 5 gatilhos personalizáveis + fallback `wa.me`), checkout integrado com split de comissões e um **Livro-Caixa com Blindagem Contábil** (estorno imutável com motivo obrigatório, reconciliação automática com agendamentos e trava de caixa fechado).

---

## ✅ Matriz de Conformidade & Status de Implementação

| Requisito / Módulo | Status | Implementação no AgendaFlown |
| :--- | :---: | :--- |
| **Página Pública do Cliente (Mobile-First)** | ✅ Concluído | Rota pública sem login obrigatório (`PublicBookingView.tsx`) com escolha de unidade, profissional, serviço e data. |
| **Grade de Horários Dinâmica sem Conflito** | ✅ Concluído | Motor matemático (`src/lib/availability.ts`) calcula slots livres considerando expediente semanal, almoço, bloqueios e duração do serviço. |
| **Esteira de Triagem com Status Pendente** | ✅ Concluído | Todo novo agendamento público entra obrigatoriamente como `PENDENTE`, aguardando aprovação explícita na triagem. |
| **Aba Dedicada "WhatsApp & Automação" Multi-Tenant (Evolution API v2)** | ✅ Concluído (v2.0) | Provisionamento self-service por salão (`agendaflow-${salon.id}`), máquina de 4 estados (`WhatsAppSettings.tsx`), QR Code de alto contraste com auto-refresh a cada 20s, busca do número real conectado (`getInstanceDetails`), 5 gatilhos com templates variáveis (`WhatsAppAutomationsPanel.tsx`), webhook `1`/`2` e fallback `wa.me`. |
| **Blindagem Contábil do Fluxo de Caixa & Estorno Imutável** | ✅ Concluído (v2.0) | Proibição de `DELETE` físico: cancelamentos geram **Estorno Contábil** (`status: 'ESTORNADO'`) com motivo obrigatório, reversão automática do agendamento (`CONCLUIDO` → `CONFIRMADO`), trava de caixa fechado (`409 Conflict`), reconciliação 100% dos KPIs sobre transações `ATIVO` e registro no `AuditLog`. |
| **Checkout de Atendimento & Split de Comissões** | ✅ Concluído (v2.0) | Modal de checkout (`CheckoutModal.tsx`) registrando meio de pagamento (`PIX`, `CREDITO`, `DEBITO`, `DINHEIRO`), produtos extras, gorjeta integral e gerando lançamento contábil + registro de comissão (`CommissionRecord`). |
| **Gestão de Comissões e Folha de Repasses** | ✅ Concluído (v2.0) | Configuração de `% Comissão Serviços` e `% Comissão Produtos` por profissional (`TeamManager.tsx`), apuração por período e liquidação atômica (`CommissionsReportModal.tsx`) com baixa automática (`SAIDA` / `COMISSAO`) no Livro-Caixa. |
| **Gestão de Grade & Bloqueios de Agenda** | ✅ Concluído | Aba dedicada (`ScheduleSettings.tsx`) focada exclusivamente em expediente semanal dia a dia e bloqueios pontuais de agenda. |
| **Segurança, RBAC, Anti-IDOR, Expiração JWT & Auditoria Imutável** | ✅ Concluído | JWT Bearer (`8h`) com logout automático (`TOKEN_EXPIRED`), `bcryptjs`, 4 papéis (`SUPER_ADMIN`, `ADMIN`, `ASSINANTE`, `PROFISSIONAL`), Cofre Master (*Step-Up Auth* com `STEP_UP_EXPIRED` isolado), `verifyTenantOwnership`, `helmet`, CORS, `express-rate-limit` e trilha `AuditLog`. |
| **Persistência Híbrida Relacional (PostgreSQL 15 + Prisma ORM)** | ✅ Concluído (v2.0) | PostgreSQL 15 via Docker Compose (`5434:5432`) com Prisma ORM (`prisma/schema.prisma`), sincronizado com cache local em `server/db.ts`. |

---

## ✨ Principais Funcionalidades

### 💬 1. Aba Dedicada "WhatsApp & Automação" (`WhatsAppHub.tsx`)
Visível exclusivamente para `SUPER_ADMIN`, `ADMIN` e `ASSINANTE` (oculta para `PROFISSIONAL`), dividida em duas sub-abas:
* **1. Conexão & Teste (`WhatsAppSettings.tsx`):**
  * **Provisionamento Multi-Tenant:** Cada salão possui sua própria instância isolada (`agendaflow-${salon.id}`) na Evolution API v2, sem jamais expor a `EVOLUTION_API_KEY` no frontend.
  * **Máquina de 4 Estados:**
    * `DISCONNECTED`: Explicação dos benefícios, aviso de fallback `wa.me` ativo e botão **"Conectar WhatsApp"**.
    * `CONNECTING`: QR Code Base64 ampliado (`h-72/h-80`) em alto contraste com fundo branco puro, **auto-refresh a cada 20 segundos** (até 5 ciclos automáticos) e **polling a cada 3 segundos** com transição automática para `OPEN`.
    * `OPEN`: Badge verde **"WhatsApp Conectado"** sincronizado em tempo real no cabeçalho e na sidebar, exibição do **número real conectado** obtido via `GET /instance/fetchInstances` (`ownerJid`), bloco **"Testar Conexão"** com disparo real instantâneo e botão **"Desconectar"** com confirmação.
    * `ERROR`: Mensagem amigável e botão **"Reiniciar Conexão"** (`logout` + `delete` + novo `connect`).
* **2. Mensagens & Momentos de Envio (`WhatsAppAutomationsPanel.tsx`):**
  * Centraliza os **5 momentos (gatilhos)** do ciclo de atendimento persistidos em `Salon.whatsappAutomations`:
    1. **Solicitação de Agendamento Recebida (`bookingReceived`):** Ao cliente agendar na página pública (`PENDENTE`) — padrão `Ativo`.
    2. **Agendamento Confirmado (`bookingConfirmed`):** Ao aprovar o horário na Esteira de Triagem (`CONFIRMADO`) — padrão `Ativo`.
    3. **Agendamento Cancelado (`bookingCanceled`):** Ao cancelar um agendamento (`CANCELADO`) — padrão `Ativo`.
    4. **Lembrete Automático Anti-Faltas (`appointmentReminder`):** Enviado automaticamente antes do atendimento (`1h`, `2h`, `4h` ou `24h` configuráveis por salão), permitindo resposta `1` (Confirmar) ou `2` (Cancelar) via Webhook — padrão `Ativo`.
    5. **Agradecimento Pós-Atendimento (`postServiceThanks`):** Ao concluir o atendimento no Checkout (`CONCLUIDO`) — padrão `Inativo`.
  * **Editor com Variáveis Dinâmicas & Preview em Tempo Real:** Botões clicáveis para inserir `{{cliente}}`, `{{servico}}`, `{{data}}`, `{{hora}}`, `{{profissional}}`, `{{salao}}` e `{{valor}}`, botão **"Restaurar texto padrão"** e balão de pré-visualização estilo WhatsApp em tempo real.

### 💰 2. Blindagem Contábil do Fluxo de Caixa (`FinancialDashboard.tsx` & `server/modules/finance/`)
* **Imutabilidade Contábil (Estorno Auditável):**
  * Nenhuma transação é deletada fisicamente (`DELETE`). Ao cancelar um lançamento no Livro-Caixa, abre-se o **Modal de Estorno** exigindo motivo obrigatório (mínimo 3 caracteres, com atalhos rápidos como *"PIX não caiu"*, *"Valor incorreto"*, *"Forma de pagamento errada"*, *"Desistência do cliente"*).
  * O lançamento recebe `status: 'ESTORNADO'`, `reversedAt`, `reversedBy` e `reversalReason`, permanecendo visível no extrato com badge vermelho **`Estornado`**, descrição e valor riscados (`line-through`) e filtro dedicado **`Estornados`**.
* **Reconciliação Automática Caixa ↔ Agendamento ↔ KPIs:**
  * Se a transação estornada estiver vinculada a um agendamento (`appointmentId`), o agendamento retorna automaticamente de `CONCLUIDO` para `CONFIRMADO` (pendente de novo checkout).
  * Todos os KPIs (**Faturamento do Dia**, **Total de Entradas**, **Total de Saídas**, **Saldo Líquido**, **Ticket Médio**, **Receita por Meio de Pagamento**, **Serviços Mais Vendidos & Rentáveis** e **Desempenho & Faturamento por Profissional**) são calculados a partir de uma única fonte da verdade: exclusivamente transações com `status === 'ATIVO'`.
* **Trava de Caixa Fechado:**
  * Quando o caixa de uma data é encerrado (`DailyCashClosing` com `status: 'FECHADO'`), todas as transações daquele dia ficam bloqueadas contra estorno ou novos lançamentos retroativos (`409 Conflict` no backend e botão bloqueado com ícone de cadeado no frontend).

---

## 🧪 Qualidade e Validação

* **Validação de Contratos com Zod v4 (`server/common/validate.middleware.ts`):** Todos os payloads de entrada (`body`, `query` e `params`) passam por schemas tipados de Zod v4 por módulo antes de atingir a camada de serviço, garantindo rejeição determinística (`400 Bad Request`) de dados malformados.
* **Blindagem Contábil & Trava de Caixa Fechado (`409 Conflict`):**
  * Estorno contábil imutável (`POST /api/finance/transactions/:id/reverse`) exigindo motivo obrigatório (`reason` com mínimo de 3 caracteres), registro obrigatório na trilha `AuditLog` (`TRANSACTION_REVERSE`) e reversão atômica do agendamento vinculado (`CONCLUIDO` → `CONFIRMADO`).
  * Bloqueio estrito (`409 Conflict`) contra lançamentos ou estornos retroativos em datas com `DailyCashClosing` em status `FECHADO`, impedindo adulteração pós-fechamento.
* **Tratamento Padronizado de Expiração de Sessão JWT (`TOKEN_EXPIRED`):**
  * O middleware `authenticateToken` diferencia token expirado (`401` `{ error, code: 'TOKEN_EXPIRED' }`) de token inválido (`401` `{ error, code: 'TOKEN_INVALID' }`), mantendo um código distinto (`STEP_UP_EXPIRED`) para a elevação do Cofre Master (*Step-Up Auth*) sem derrubar a sessão principal.
  * No frontend, `src/lib/auth.ts`, `src/lib/api.ts` e `src/App.tsx` verificam a expiração do JWT antes de chamadas autenticadas, interceptam respostas `401`, disparam o evento global `agendaflow:session-expired` e mantêm verificação proativa (`setTimeout` no `exp` exato + `visibilitychange`) preservando rotas públicas (`PublicBookingView.tsx`).
* **Verificação Contínua de Tipos e Build:**
  ```bash
  npx prisma generate
  npm run lint
  npm run build
  ```

---

## 🏗️ Estrutura do Projeto

```text
AgendaFlown/
├── data/
│   └── database.example.json         # Modelo sanitizado de dados iniciais (database.json local é ignorado pelo Git)
├── prisma/
│   ├── schema.prisma                 # Modelagem PostgreSQL 15 (Salon, UserAccount, Transaction com estorno, etc.)
│   └── seed-from-json.ts             # Migração idempotente JSON -> PostgreSQL
├── server/
│   ├── common/validate.middleware.ts # Middleware transversal de validação Zod v4
│   ├── lib/prisma.ts                 # Singleton PrismaClient
│   ├── middlewares/rateLimiter.ts    # Rate limiters (Auth, Public Booking, API)
│   ├── modules/
│   │   ├── appointments/             # Agendamentos, triagem, checkout e LGPD
│   │   ├── audit/                    # Trilha de auditoria imutável (AuditLog)
│   │   ├── auth/                     # JWT (8h), bcryptjs, RBAC, Step-Up Auth e Anti-IDOR
│   │   ├── commissions/              # Cálculo no checkout e liquidação atômica de repasses
│   │   ├── finance/                  # Livro-caixa, estorno imutável (/reverse), trava 409 e fechamento diário
│   │   ├── notifications/            # Evolution API v2 multi-tenant, QR Code, webhook, scheduler e templates
│   │   ├── platform/                 # Administração SaaS (Super Admin) e vouchers
│   │   ├── professionals/            # Gestão da equipe e regras de comissão
│   │   ├── salons/                   # Estabelecimentos, expediente semanal e bloqueios
│   │   └── services/                 # Catálogo de serviços
│   ├── db.ts                         # Persistência híbrida sincronizada com o Prisma
│   └── routes.ts                     # Roteador central da API REST (/api/*)
├── src/
│   ├── components/
│   │   ├── dashboard/
│   │   │   ├── whatsapp/
│   │   │   │   ├── WhatsAppHub.tsx              # Aba dedicada WhatsApp & Automação (Conexão + Mensagens)
│   │   │   │   └── WhatsAppAutomationsPanel.tsx # Configuração dos 5 gatilhos, variáveis e preview
│   │   │   ├── WhatsAppSettings.tsx             # Máquina de 4 estados da conexão Multi-Tenant Evolution API v2
│   │   │   ├── AppointmentsManager.tsx          # Esteira de triagem (Lista, Kanban, Timeline)
│   │   │   ├── CheckoutModal.tsx                # Checkout integrado de atendimento
│   │   │   ├── CommissionsReportModal.tsx       # Relatório e liquidação de comissões
│   │   │   ├── DailyCashClosingModal.tsx        # Conferência de gaveta e fechamento diário
│   │   │   ├── FinancialDashboard.tsx           # DRE, KPIs reconciliados, Livro-Caixa e Modal de Estorno
│   │   │   ├── ScheduleSettings.tsx             # Expediente semanal e bloqueios pontuais de agenda
│   │   │   ├── ServicesCatalog.tsx              # Catálogo de serviços
│   │   │   └── TeamManager.tsx                  # Gestão de equipe
│   │   └── layout/AppSidebar.tsx                # Sidebar responsiva com RBAC e badge de conexão WhatsApp
│   ├── lib/
│   │   ├── api.ts                    # Cliente HTTP tipado com JWT Bearer, checagem de expiração e fallbacks
│   │   ├── auth.ts                   # Decodificação de exp do JWT e disparador de eventos de sessão
│   │   ├── availability.ts           # Cálculo de disponibilidade de horários
│   │   ├── finance.ts                # Motor contábil reconciliado (apenas transações ATIVAS)
│   │   ├── storage.ts                # Persistência local multi-tenant
│   │   └── whatsapp.ts               # Formatação BRL/datas e links wa.me
│   ├── types.ts                      # Contratos TypeScript compartilhados
│   └── App.tsx                       # Orquestrador principal multi-tenant
├── .env.example                      # Modelo de variáveis de ambiente sem segredos reais
├── AGENTS.md                         # Diretrizes arquiteturais e regras contábeis/RBAC
├── docker-compose.yml                # PostgreSQL 15 Alpine (porta 5434:5432)
└── server.ts                         # Entrypoint Express + Vite Middleware + Reminder Scheduler
```

---

## 🚀 Como Executar e Validar

### 1. Variáveis de Ambiente (`.env`)
Copie o arquivo modelo `.env.example` para `.env` (`cp .env.example .env`) e preencha os valores do seu ambiente local:

```env
PORT=3000
NODE_ENV=development
FRONTEND_URL="http://localhost:3000"
JWT_SECRET="substitua_por_uma_chave_secreta_segura_24_chars"
SUPER_ADMIN_EMAIL="admin@exemplo.com"

# PostgreSQL 15 (Docker na porta 5434)
POSTGRES_PORT=5434
POSTGRES_USER="agendaflow"
POSTGRES_PASSWORD="sua_senha_postgres_local"
POSTGRES_DB="agendaflow_db"
DATABASE_URL="postgresql://agendaflow:sua_senha_postgres_local@localhost:5434/agendaflow_db?schema=public"

# Evolution API v2 (Multi-Tenant: instâncias criadas automaticamente como agendaflow-${salonId})
EVOLUTION_API_URL="http://localhost:8080"
EVOLUTION_API_KEY="sua_chave_evolution_api"
WEBHOOK_BASE_URL="http://localhost:3000"
WHATSAPP_REMINDER_LEAD_HOURS=2

# SMTP (Opcional — recuperação de senha via OTP)
SMTP_HOST="smtp.exemplo.com"
SMTP_PORT=587
SMTP_SECURE=false
SMTP_USER="no-reply@exemplo.com"
SMTP_PASS="sua_senha_ou_app_password_smtp"
SMTP_FROM="AgendaFlown <no-reply@exemplo.com>"
```

### 2. Instalação, Banco de Dados e Desenvolvimento
```bash
npm install
npm run db:up
npx prisma generate
npx prisma db push
npm run dev
```
*(Opcional: execute `npm run db:seed:json` para popular o banco com os dados demonstrativos sanitizados de `data/database.example.json`.)*

### 3. Validação de Tipos e Build
```bash
npm run lint
npm run build
```

---

## 📡 Principais Endpoints de Finanças e WhatsApp Multi-Tenant

### 💰 Finanças & Estorno Imutável (`/api/finance` ou `/api/financial`)
* `GET /api/finance/transactions` — Lista transações do salão (`status`: `ATIVO | ESTORNADO | ALL`). Restrito a `SUPER_ADMIN`, `ADMIN`, `ASSINANTE`.
* `POST /api/finance/transactions` — Cria lançamento `ATIVO` (bloqueado com `409 Conflict` se o caixa da data estiver `FECHADO`).
* `POST /api/finance/transactions/:id/reverse` (ou `PATCH`) — Realiza o **Estorno Contábil Imutável** exigindo `{ reason }` (mín. 3 caracteres), bloqueia se o caixa da data estiver `FECHADO` (`409 Conflict`), reverte o agendamento vinculado de `CONCLUIDO` para `CONFIRMADO` e grava `TRANSACTION_REVERSE` no `AuditLog`.
* `GET /api/finance/daily-closings`, `POST /api/finance/daily-closings` & `DELETE /api/finance/daily-closings/:id` — Fechamento e reabertura auditada de caixa diário.

### 💬 WhatsApp Multi-Tenant & Automação (`/api/notifications/whatsapp`)
* `POST /api/notifications/whatsapp/connect` — Cria/conecta a instância `agendaflow-${salon.id}`, configura o webhook e retorna `{ status, qrCodeBase64, pairingCode }`.
* `GET /api/notifications/whatsapp/status` — Sincroniza estado e número real (`getInstanceDetails`) na Evolution API v2 e retorna `{ status, phone, lastConnectedAt, preferences, automations }`.
* `GET /api/notifications/whatsapp/automations` & `PATCH /api/notifications/whatsapp/automations` — Consulta e atualiza os 5 gatilhos e templates personalizados do salão + `whatsappReminderHours`.
* `POST /api/notifications/whatsapp/test` — Dispara mensagem real de teste pela instância do salão.
* `POST /api/notifications/whatsapp/disconnect` & `POST /api/notifications/whatsapp/reset` — Desconecta ou reinicia a instância do salão com registro no `AuditLog`.
* `POST /api/notifications/whatsapp/webhook` — Recebe `CONNECTION_UPDATE` e `MESSAGES_UPSERT` (`1`/Confirmar e `2`/Cancelar, ignorando `fromMe` e grupos `@g.us`).
