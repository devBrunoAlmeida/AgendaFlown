# AGENTS.md — Guia Arquitetural e Regras Invioláveis do AgendaFlow (v2.0)

Este documento define a arquitetura, os contratos de domínio, as regras contábeis e os padrões de segurança e UI/UX do **AgendaFlow**. Qualquer agente ou desenvolvedor deve ler este arquivo antes de modificar o código.

---

## 1. Visão Geral & Stack Tecnológica

- **Arquitetura:** Monolito Full-Stack em Node.js + TypeScript (`server.ts`), servindo o frontend React 19 (via Vite Middleware em desenvolvimento e `dist/` em produção) junto à API REST Express em **Layered Clean Architecture** (`Controller -> Service -> Repository -> Prisma/DB`).
- **Frontend:** React 19, TypeScript, Tailwind CSS v4, ícones exclusivamente via `lucide-react`.
- **Backend:** Express 4.21, validação transversal com **Zod v4** (`server/common/validate.middleware.ts`), autenticação JWT Bearer (`8h`) + `bcryptjs`, `helmet`, `cors` e `express-rate-limit`.
- **Banco de Dados Híbrido:** PostgreSQL 15 containerizado (`docker-compose.yml`, porta `5434:5432`) com **Prisma ORM 6.19** (`prisma/schema.prisma`) sincronizado em tempo real com cache persistente local em `server/db.ts` (`data/database.json` gerado em runtime e ignorado pelo Git; modelo sanitizado em `data/database.example.json`).

---

## 2. Regras Invioláveis do Sistema

### 2.1. Segurança, RBAC & Isolamento Multi-Tenant (Anti-IDOR)
- **4 Papéis (`Role`):**
  - `SUPER_ADMIN`: Criador da plataforma (acesso global + Cofre Master com *Step-Up Auth*).
  - `ADMIN`: Administrador geral do estabelecimento.
  - `ASSINANTE`: Proprietário do salão/clínica/barbearia.
  - `PROFISSIONAL`: Membro da equipe (acesso restrito à sua própria agenda, bloqueios pessoais e seu extrato de comissões).
- **Bloqueios Estritos para `PROFISSIONAL`:**
  - Não pode visualizar nem acessar a aba **Fluxo de Caixa** (`/api/finance/*` / `/api/financial/*`).
  - Não pode visualizar nem acessar a aba **WhatsApp & Automação** (`/api/notifications/whatsapp/*`).
  - Não pode estornar lançamentos nem fechar/reabrir caixa.
- **Anti-IDOR (`verifyTenantOwnership`):** Todas as rotas autenticadas devem validar a titularidade do `salonId` via `authenticateJWT`, `requireRole([...])` e `verifyTenantOwnership` (`server/modules/auth/auth.middleware.ts`).

### 2.2. Blindagem Contábil do Fluxo de Caixa (Padrão Analista Financeiro)
1. **Imutabilidade Contábil (Nunca `DELETE`, sempre `ESTORNADO`):**
   - Nenhuma transação financeira confirmada pode ser apagada fisicamente do banco (`DELETE`).
   - O cancelamento de um lançamento é sempre um **Estorno Contábil** (`POST /api/finance/transactions/:id/reverse` ou `/api/financial/transactions/:id/reverse`):
     - Muda `status` de `'ATIVO'` para `'ESTORNADO'`.
     - Exige **motivo obrigatório** validado via Zod (`reason: z.string().trim().min(3)`).
     - Registra `reversedAt` (ISO timestamp) e `reversedBy` (responsável).
     - Grava evento obrigatório `TRANSACTION_REVERSE` no `AuditLog` com valor, meio de pagamento, motivo e responsável.
2. **Fonte Única da Verdade & Reconciliação Total:**
   - **Caixa ↔ Agendamento Sincronizados:** Quando uma transação vinculada a um agendamento (`appointmentId`) é estornada, o agendamento retorna automaticamente de `CONCLUIDO` para `CONFIRMADO` (limpando `completedAt` e `transactionId` e removendo comissões `PENDING` não liquidadas daquele checkout).
   - **KPIs 100% Reconciliados (`src/lib/finance.ts`):** Todos os indicadores (**Faturamento do Dia**, **Total de Entradas**, **Total de Saídas**, **Saldo Líquido**, **Ticket Médio**, **Receita por Meio de Pagamento**, **Serviços Mais Vendidos & Rentáveis** e **Desempenho & Faturamento por Profissional**) calculam **exclusivamente** sobre transações com `status === 'ATIVO'`.
   - Regra de ouro contábil: `Total de Entradas === Soma dos Meios de Pagamento === Soma dos Serviços === Soma dos Profissionais`.
3. **Trava de Caixa Fechado:**
   - Após o **Fechamento do Caixa do Dia** (`DailyCashClosing` com `status === 'FECHADO'`), todas as transações daquela data ficam bloqueadas contra novos lançamentos ou estornos retroativos (retornando `409 Conflict` no backend e desabilitando o botão no frontend) até que o caixa seja explicitamente reaberto.

### 2.3. Automação de WhatsApp Multi-Tenant (Evolution API v2 + Fallback `wa.me`)
- **1 Salão = 1 Instância:** Nomeada automaticamente como `agendaflow-${salon.id}` (`Salon.whatsappInstanceName`). Nunca expor `EVOLUTION_API_KEY` no frontend.
- **Aba Dedicada "WhatsApp":** Desacoplada da aba de Grade (`ScheduleSettings.tsx`). Organizada em `src/components/dashboard/whatsapp/WhatsAppHub.tsx` com duas sub-abas:
  1. **Conexão & Teste (`WhatsAppSettings.tsx`):** Máquina de 4 estados (`DISCONNECTED`, `CONNECTING`, `OPEN`, `ERROR`), QR Code Base64 ampliado (`h-72/h-80`) em alto contraste com fundo branco puro (`filter: 'grayscale(100%) contrast(250%)'`), auto-refresh a cada 20s (até 5 ciclos), polling a cada 3s, busca do número real conectado via `GET /instance/fetchInstances` (`getInstanceDetails`), disparo real de teste, desconexão e reinício (`reset`).
  2. **Mensagens & Momentos de Envio (`WhatsAppAutomationsPanel.tsx` & `whatsapp-templates.ts`):** Centraliza os **5 gatilhos** persistidos em `Salon.whatsappAutomations`:
     - `bookingReceived`: Ao receber agendamento público (`PENDENTE`) — padrão `enabled: true`.
     - `bookingConfirmed`: Ao aprovar na triagem (`CONFIRMADO`) — padrão `enabled: true`.
     - `bookingCanceled`: Ao cancelar agendamento (`CANCELADO`) — padrão `enabled: true`.
     - `appointmentReminder`: Lembrete automático antes do horário (`1h`, `2h`, `4h`, `24h`) com resposta `1` (Confirmar) / `2` (Cancelar) via webhook — padrão `enabled: true`.
     - `postServiceThanks`: Agradecimento pós-atendimento ao concluir no Checkout (`CONCLUIDO`) — padrão `enabled: false`.
  - Variáveis dinâmicas suportadas por `renderWhatsAppTemplate()`: `{{cliente}}`, `{{salao}}`, `{{servico}}`, `{{profissional}}`, `{{data}}`, `{{hora}}`, `{{valor}}`.
- **Resiliência & Não-Bloqueio:** Timeout máximo de 5s na Evolution API (`evolution.client.ts`). Falhas na Evolution API nunca bloqueiam criação, triagem ou checkout de agendamentos e mantêm o fallback direto via `wa.me` (`src/lib/whatsapp.ts`).

### 2.4. Padrões de UI/UX
- Superfícies Slate claras (`#F8FAFC`, `#FFFFFF`, `#E2E8F0`), tipografia legível com `tabular-nums` em valores financeiros/horários e respeito às cores dinâmicas do salão (`primaryColor` e `secondaryColor`).
- Nunca utilizar placeholders (`// ... código existente`) ao editar arquivos.

---

## 3. Mapa de Diretórios Principais

```text
├── prisma/
│   ├── schema.prisma                 # Models: Salon, UserAccount, Professional, Service, BusinessHour, ScheduleBlock, Appointment, Transaction, DailyCashClosing, DiscountVoucher, PlatformConfig, AuditLog, CommissionRecord, CommissionPayout
│   └── seed-from-json.ts             # Migração idempotente data/database.json -> PostgreSQL
├── server/
│   ├── common/validate.middleware.ts # Middleware Zod
│   ├── lib/prisma.ts                 # Singleton PrismaClient
│   ├── middlewares/rateLimiter.ts    # Rate limiters (Auth, Public Booking, API)
│   ├── modules/
│   │   ├── appointments/             # Criação, triagem, checkout e anonimização LGPD
│   │   ├── audit/                    # Trilha de auditoria imutável (AuditLog)
│   │   ├── auth/                     # JWT, bcrypt, RBAC, Step-Up Auth e verifyTenantOwnership
│   │   ├── commissions/              # Cálculo e liquidação atômica de comissões
│   │   ├── finance/                  # Livro-caixa, estorno contábil imutável e fechamento diário
│   │   ├── notifications/            # Evolution API v2 multi-tenant, webhook, scheduler e whatsapp-templates.ts
│   │   ├── platform/                 # Backoffice SaaS Super Admin e vouchers
│   │   ├── professionals/            # Equipe e taxas de comissão
│   │   ├── salons/                   # Multi-salão, expediente semanal e bloqueios
│   │   └── services/                 # Catálogo de serviços
│   ├── db.ts                         # Persistência híbrida sincronizada
│   └── routes.ts                     # Roteador central (/api/*)
└── src/
    ├── components/
    │   ├── dashboard/
    │   │   ├── whatsapp/
    │   │   │   ├── WhatsAppHub.tsx              # Orquestrador da aba WhatsApp & Automação
    │   │   │   └── WhatsAppAutomationsPanel.tsx # Editor dos 5 gatilhos + preview em tempo real
    │   │   ├── WhatsAppSettings.tsx             # Máquina de 4 estados da conexão Evolution API v2
    │   │   ├── AppointmentsManager.tsx          # Esteira de triagem (Lista, Kanban, Timeline)
    │   │   ├── CheckoutModal.tsx                # Checkout de atendimento
    │   │   ├── CommissionsReportModal.tsx       # Relatório e pagamento de comissões
    │   │   ├── DailyCashClosingModal.tsx        # Conferência física de gaveta e fechamento
    │   │   ├── FinancialDashboard.tsx           # DRE, KPIs reconciliados, Livro-Caixa e Modal de Estorno
    │   │   ├── ScheduleSettings.tsx             # Expediente semanal e bloqueios pontuais
    │   │   ├── ServicesCatalog.tsx              # Catálogo de serviços
    │   │   └── TeamManager.tsx                  # Gestão de equipe
    │   └── layout/AppSidebar.tsx                # Menu lateral com controle RBAC e badge de conexão WhatsApp
    ├── lib/
    │   ├── api.ts                    # Cliente HTTP tipado com JWT, verificação de expiração e fallbacks resilientes
    │   ├── auth.ts                   # Decodificação de exp do JWT e eventos globais de expiração de sessão
    │   ├── availability.ts           # Motor de disponibilidade de horários
    │   ├── finance.ts                # Motor contábil reconciliado (apenas transações ATIVAS)
    │   ├── storage.ts                # Persistência local multi-tenant
    │   └── whatsapp.ts               # Formatadores BRL/data e geradores de links wa.me
    └── types.ts                      # Contratos TypeScript globais
```

---

## 4. Comandos de Validação Obrigatória

Antes de concluir qualquer tarefa, execute:
```bash
npx prisma generate
npm run lint
npm run build
```
