import React, { useState, useEffect } from 'react';
import { UserAccount, UserProfile, WhatsAppInstanceStatus } from '../../../types';
import { WhatsAppSettings } from '../WhatsAppSettings';
import { WhatsAppAutomationsPanel } from './WhatsAppAutomationsPanel';
import { MessageCircle, QrCode, Sparkles } from 'lucide-react';

interface WhatsAppHubProps {
  profile?: UserProfile;
  currentUser?: UserAccount | null;
  primaryColor?: string;
  secondaryColor?: string;
  onUpdateProfile?: (updated: UserProfile) => void;
}

export const WhatsAppHub: React.FC<WhatsAppHubProps> = ({
  profile,
  currentUser,
  primaryColor = '#10b981',
  secondaryColor = '#0f766e',
  onUpdateProfile,
}) => {
  const [activeSubTab, setActiveSubTab] = useState<'conexao' | 'mensagens'>('conexao');
  const [liveStatus, setLiveStatus] = useState<WhatsAppInstanceStatus>(
    profile?.whatsappStatus || (profile?.whatsappConnected ? 'OPEN' : 'DISCONNECTED')
  );

  useEffect(() => {
    setLiveStatus(
      profile?.whatsappStatus || (profile?.whatsappConnected ? 'OPEN' : 'DISCONNECTED')
    );
  }, [profile?.id, profile?.whatsappStatus, profile?.whatsappConnected]);

  // RBAC: PROFISSIONAL nunca pode ver nem acessar esta seção
  if (currentUser?.role === 'PROFISSIONAL') {
    return null;
  }

  const isConnected = liveStatus === 'OPEN';

  const handleStatusChange = (newStatus: WhatsAppInstanceStatus, connectedPhone?: string | null) => {
    setLiveStatus(newStatus);
    if (
      profile &&
      onUpdateProfile &&
      (profile.whatsappStatus !== newStatus ||
        (connectedPhone !== undefined && profile.whatsappPhone !== (connectedPhone || undefined)))
    ) {
      onUpdateProfile({
        ...profile,
        whatsappStatus: newStatus,
        whatsappConnected: newStatus === 'OPEN',
        whatsappPhone: connectedPhone || undefined,
      });
    }
  };

  return (
    <div className="space-y-6">
      {/* Header Principal da Aba WhatsApp & Automação */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-xl font-extrabold text-slate-900 tracking-tight">
              WhatsApp & Automação de Mensagens
            </h1>
            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-bold border ${
                isConnected
                  ? 'bg-emerald-100 border-emerald-300 text-emerald-800'
                  : 'bg-[#F8FAFC] border-[#E2E8F0] text-slate-600'
              }`}
            >
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  isConnected ? 'bg-emerald-500 animate-pulse' : 'bg-slate-400'
                }`}
              />
              {isConnected ? 'WhatsApp Conectado' : 'Modo Fallback wa.me Ativo'}
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Conecte o WhatsApp oficial de <strong>{profile?.businessName || 'seu salão'}</strong> e personalize todas as mensagens automáticas enviadas aos clientes.
          </p>
        </div>

        {/* Sub-Abas de Navegação Limpas */}
        <div className="inline-flex items-center rounded-2xl border border-[#E2E8F0] bg-[#FFFFFF] p-1 shadow-2xs self-start md:self-auto">
          <button
            type="button"
            id="tab-whatsapp-connection"
            onClick={() => setActiveSubTab('conexao')}
            style={
              activeSubTab === 'conexao'
                ? { backgroundColor: primaryColor, color: '#FFFFFF' }
                : undefined
            }
            className={`flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-extrabold transition-all cursor-pointer ${
              activeSubTab === 'conexao'
                ? 'shadow-xs'
                : 'text-slate-600 hover:text-slate-900 hover:bg-[#F8FAFC]'
            }`}
          >
            <QrCode className="h-3.5 w-3.5" />
            <span>1. Conexão & Teste</span>
          </button>

          <button
            type="button"
            id="tab-whatsapp-automations"
            onClick={() => setActiveSubTab('mensagens')}
            style={
              activeSubTab === 'mensagens'
                ? { backgroundColor: primaryColor, color: '#FFFFFF' }
                : undefined
            }
            className={`flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-extrabold transition-all cursor-pointer ${
              activeSubTab === 'mensagens'
                ? 'shadow-xs'
                : 'text-slate-600 hover:text-slate-900 hover:bg-[#F8FAFC]'
            }`}
          >
            <Sparkles className="h-3.5 w-3.5" />
            <span>2. Mensagens & Momentos de Envio</span>
          </button>
        </div>
      </div>

      {/* Sub-aba 1: Conexão & Teste */}
      {activeSubTab === 'conexao' && (
        <div className="space-y-4">
          <WhatsAppSettings
            profile={profile}
            currentUser={currentUser}
            primaryColor={primaryColor}
            secondaryColor={secondaryColor}
            onStatusChange={handleStatusChange}
          />

          {/* Atalho rápido para personalizar templates */}
          <div className="rounded-2xl border border-[#E2E8F0] bg-[#FFFFFF] p-4 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border"
                style={{
                  backgroundColor: `${primaryColor}12`,
                  borderColor: `${primaryColor}30`,
                  color: primaryColor,
                }}
              >
                <MessageCircle className="h-4 w-4" />
              </div>
              <div>
                <h3 className="text-xs font-extrabold text-slate-900">
                  Quer personalizar o texto das confirmações, lembretes e agradecimentos?
                </h3>
                <p className="text-[11px] text-slate-500">
                  Configure os 5 momentos de disparo automático com variáveis como nome do cliente, serviço e horário.
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setActiveSubTab('mensagens')}
              className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] hover:bg-slate-100 px-3.5 py-2 text-xs font-bold text-slate-800 transition-colors cursor-pointer shrink-0"
            >
              Personalizar Mensagens →
            </button>
          </div>
        </div>
      )}

      {/* Sub-aba 2: Mensagens & Momentos de Envio */}
      {activeSubTab === 'mensagens' && (
        <WhatsAppAutomationsPanel
          profile={profile}
          primaryColor={primaryColor}
          secondaryColor={secondaryColor}
          onProfileUpdate={(partial) => {
            if (profile && onUpdateProfile) {
              onUpdateProfile({
                ...profile,
                ...partial,
              });
            }
          }}
        />
      )}
    </div>
  );
};
