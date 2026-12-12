import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  UserAccount,
  UserProfile,
  WhatsAppInstanceStatus,
  WhatsAppPreferences,
  WhatsAppReminderHours,
} from '../../types';
import { ApiService } from '../../lib/api';
import { formatDisplayPhone } from '../../lib/whatsapp';
import {
  MessageCircle,
  QrCode,
  RefreshCw,
  CheckCircle2,
  AlertTriangle,
  Send,
  Power,
  Smartphone,
  Bell,
  Clock,
  ShieldCheck,
  Sparkles,
  Check,
  X,
} from 'lucide-react';

interface WhatsAppSettingsProps {
  profile?: UserProfile;
  currentUser?: UserAccount | null;
  primaryColor?: string;
  secondaryColor?: string;
  onStatusChange?: (status: WhatsAppInstanceStatus, phone?: string | null) => void;
}

const REMINDER_HOURS_OPTIONS: { value: WhatsAppReminderHours; label: string }[] = [
  { value: 1, label: '1h antes' },
  { value: 2, label: '2h antes' },
  { value: 4, label: '4h antes' },
  { value: 24, label: '24h antes' },
];

const QR_COUNTDOWN_SECONDS = 20;
const MAX_AUTO_REFRESH_CYCLES = 5;
const POLLING_INTERVAL_MS = 3000;

export const WhatsAppSettings: React.FC<WhatsAppSettingsProps> = ({
  profile,
  currentUser,
  primaryColor = '#10b981',
  secondaryColor = '#0f766e',
  onStatusChange,
}) => {
  // RBAC: PROFISSIONAL nunca pode ver nem acessar esta seção
  const allowedRoles = ['SUPER_ADMIN', 'ADMIN', 'ASSINANTE'];
  const canManageWhatsApp = !currentUser || allowedRoles.includes(currentUser.role);

  const [status, setStatus] = useState<WhatsAppInstanceStatus>(
    profile?.whatsappStatus || 'DISCONNECTED'
  );
  const [phone, setPhone] = useState<string | null>(profile?.whatsappPhone || null);
  const [lastConnectedAt, setLastConnectedAt] = useState<string | null>(
    profile?.whatsappLastConnectedAt || null
  );
  const [instanceName, setInstanceName] = useState<string>(
    profile?.whatsappInstanceName || `agendaflow-${profile?.id || 'salon_principal'}`
  );
  const [qrCodeBase64, setQrCodeBase64] = useState<string | null>(null);
  const [pairingCode, setPairingCode] = useState<string | null>(null);

  const [preferences, setPreferences] = useState<WhatsAppPreferences>({
    whatsappAutoConfirm: profile?.whatsappAutoConfirm ?? true,
    whatsappReminderEnabled: profile?.whatsappReminderEnabled ?? true,
    whatsappReminderHours:
      profile?.whatsappReminderHours === 1 ||
      profile?.whatsappReminderHours === 2 ||
      profile?.whatsappReminderHours === 4 ||
      profile?.whatsappReminderHours === 24
        ? profile.whatsappReminderHours
        : 2,
  });

  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [qrTimer, setQrTimer] = useState<number>(QR_COUNTDOWN_SECONDS);
  const [autoRefreshCount, setAutoRefreshCount] = useState<number>(0);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  // Test connection states
  const [testPhone, setTestPhone] = useState<string>(profile?.phone || '');
  const [isSendingTest, setIsSendingTest] = useState<boolean>(false);
  const [testFeedback, setTestFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  // Preferences saving feedback
  const [isSavingPref, setIsSavingPref] = useState<boolean>(false);
  const [prefSavedFeedback, setPrefSavedFeedback] = useState<boolean>(false);

  // Disconnect confirmation modal/inline
  const [confirmDisconnect, setConfirmDisconnect] = useState<boolean>(false);

  const pollingIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const countdownIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const isAutoRefreshingRef = useRef<boolean>(false);

  // Notifica o componente pai (WhatsAppHub) sempre que o status ou telefone conectado mudar
  useEffect(() => {
    if (onStatusChange) {
      onStatusChange(status, phone);
    }
  }, [status, phone]);

  const clearTimers = useCallback(() => {
    if (pollingIntervalRef.current) {
      clearInterval(pollingIntervalRef.current);
      pollingIntervalRef.current = null;
    }
    if (countdownIntervalRef.current) {
      clearInterval(countdownIntervalRef.current);
      countdownIntervalRef.current = null;
    }
  }, []);

  const fetchStatus = useCallback(
    async (silent = false) => {
      if (!canManageWhatsApp) return;
      if (!silent) setIsLoading(true);
      try {
        const res = await ApiService.getWhatsAppStatus(profile?.id, false);
        if (res) {
          setStatus((prev) => {
            if (
              prev === 'CONNECTING' &&
              qrCodeBase64 &&
              res.status !== 'OPEN' &&
              res.status !== 'ERROR'
            ) {
              return 'CONNECTING';
            }
            return res.status || 'DISCONNECTED';
          });
          setPhone(res.phone || null);
          if (res.lastConnectedAt) setLastConnectedAt(res.lastConnectedAt);
          if (res.instanceName) setInstanceName(res.instanceName);
          if (res.preferences) {
            setPreferences(res.preferences);
          }
          if (res.status === 'OPEN') {
            setQrCodeBase64(null);
            setPairingCode(null);
            setAutoRefreshCount(0);
          }
        }
      } catch {
        if (!silent) {
          setStatus('ERROR');
        }
      } finally {
        if (!silent) setIsLoading(false);
      }
    },
    [canManageWhatsApp, profile?.id, qrCodeBase64]
  );

  // Carrega status inicial ao montar ou trocar de salão
  useEffect(() => {
    if (!canManageWhatsApp) return;
    setTestPhone(profile?.phone || '');
    fetchStatus(false);
    return () => {
      clearTimers();
    };
  }, [profile?.id, canManageWhatsApp]);

  // Gerencia polling automático a cada 3 segundos e timer regressivo de 20s quando em CONNECTING
  useEffect(() => {
    clearTimers();

    if (status !== 'CONNECTING' || !canManageWhatsApp) {
      return;
    }

    // Timer regressivo de 20 segundos sincronizado com a rotação da Evolution API v2
    countdownIntervalRef.current = setInterval(() => {
      setQrTimer((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);

    // Polling automático a cada 3 segundos em GET /api/notifications/whatsapp/status
    pollingIntervalRef.current = setInterval(async () => {
      try {
        const res = await ApiService.getWhatsAppStatus(profile?.id, false);
        if (res?.status === 'OPEN') {
          setStatus('OPEN');
          setPhone(res.phone || null);
          setLastConnectedAt(res.lastConnectedAt || new Date().toISOString());
          if (res.preferences) setPreferences(res.preferences);
          setQrCodeBase64(null);
          setPairingCode(null);
          setAutoRefreshCount(0);
          clearTimers();
        } else if (res?.status === 'ERROR') {
          setStatus('ERROR');
          clearTimers();
        }
      } catch {
        // Ignora falhas transitórias durante polling
      }
    }, POLLING_INTERVAL_MS);

    return () => {
      clearTimers();
    };
  }, [status, profile?.id, canManageWhatsApp, clearTimers]);

  // Renovação automática do QR Code quando qrTimer chega a 0 (até MAX_AUTO_REFRESH_CYCLES = 5 vezes consecutivas)
  useEffect(() => {
    if (status !== 'CONNECTING' || !canManageWhatsApp) return;
    if (qrTimer > 0) return;
    if (autoRefreshCount >= MAX_AUTO_REFRESH_CYCLES) return;
    if (isAutoRefreshingRef.current) return;

    let cancelled = false;
    isAutoRefreshingRef.current = true;

    const autoRefreshQrCode = async () => {
      try {
        const res = await ApiService.connectWhatsApp(profile?.id);
        if (cancelled) return;
        if (res.instanceName) setInstanceName(res.instanceName);

        if (res.status === 'OPEN') {
          setStatus('OPEN');
          setQrCodeBase64(null);
          setPairingCode(null);
          setAutoRefreshCount(0);
          await fetchStatus(true);
        } else if (res.status === 'CONNECTING' && res.qrCodeBase64) {
          setQrCodeBase64(res.qrCodeBase64);
          setPairingCode(res.pairingCode || null);
          setAutoRefreshCount((prev) => prev + 1);
          setQrTimer(QR_COUNTDOWN_SECONDS);
        } else if (res.status === 'ERROR') {
          setStatus('ERROR');
          setStatusMessage(
            res.message || 'Não foi possível renovar o QR Code com o servidor de WhatsApp.'
          );
        }
      } catch {
        // Se falhar na renovação automática, mantém na tela para tentativa manual
      } finally {
        isAutoRefreshingRef.current = false;
      }
    };

    autoRefreshQrCode();

    return () => {
      cancelled = true;
    };
  }, [qrTimer, status, autoRefreshCount, canManageWhatsApp, profile?.id, fetchStatus]);

  if (!canManageWhatsApp) {
    return null;
  }

  const handleConnect = async () => {
    setIsLoading(true);
    setStatusMessage(null);
    setTestFeedback(null);
    setAutoRefreshCount(0);
    try {
      const res = await ApiService.connectWhatsApp(profile?.id);
      if (res.instanceName) setInstanceName(res.instanceName);

      if (res.status === 'OPEN') {
        setStatus('OPEN');
        setQrCodeBase64(null);
        setPairingCode(null);
        await fetchStatus(true);
      } else if (res.status === 'CONNECTING') {
        setStatus('CONNECTING');
        setQrCodeBase64(res.qrCodeBase64 || null);
        setPairingCode(res.pairingCode || null);
        setQrTimer(QR_COUNTDOWN_SECONDS);
        setStatusMessage(res.message || null);
      } else {
        setStatus('ERROR');
        setStatusMessage(
          res.message || 'Não foi possível comunicar com o servidor de WhatsApp no momento.'
        );
      }
    } catch {
      setStatus('ERROR');
      setStatusMessage('Não foi possível iniciar a conexão no momento.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleResetAndReconnect = async () => {
    setIsLoading(true);
    setStatusMessage(null);
    setAutoRefreshCount(0);
    try {
      await ApiService.resetWhatsApp(profile?.id);
      setQrCodeBase64(null);
      setPairingCode(null);
      await handleConnect();
    } catch {
      setStatus('ERROR');
      setIsLoading(false);
    }
  };

  const handleDisconnect = async () => {
    setIsLoading(true);
    setConfirmDisconnect(false);
    try {
      await ApiService.disconnectWhatsApp(profile?.id);
      clearTimers();
      setStatus('DISCONNECTED');
      setPhone(null);
      setQrCodeBase64(null);
      setPairingCode(null);
      setAutoRefreshCount(0);
      setTestFeedback(null);
    } finally {
      setIsLoading(false);
    }
  };

  const handlePreferenceChange = async (partial: Partial<WhatsAppPreferences>) => {
    const nextPrefs: WhatsAppPreferences = {
      ...preferences,
      ...partial,
    };
    setPreferences(nextPrefs);
    setIsSavingPref(true);
    try {
      const res = await ApiService.updateWhatsAppPreferences(partial, profile?.id);
      if (res?.preferences) {
        setPreferences(res.preferences);
      }
      setPrefSavedFeedback(true);
      setTimeout(() => setPrefSavedFeedback(false), 2200);
    } finally {
      setIsSavingPref(false);
    }
  };

  const handleSendTest = async (e: React.FormEvent) => {
    e.preventDefault();
    const digits = testPhone.replace(/\D/g, '');
    if (digits.length < 10) {
      setTestFeedback({
        type: 'error',
        text: 'Informe um número de WhatsApp válido com DDD (ex: 11 99999-0000).',
      });
      return;
    }

    setIsSendingTest(true);
    setTestFeedback(null);
    try {
      const res = await ApiService.sendWhatsAppTest(testPhone, profile?.id);
      if (res.sent) {
        setTestFeedback({
          type: 'success',
          text: `Mensagem de teste enviada com sucesso para ${formatDisplayPhone(digits)}!`,
        });
      } else {
        setTestFeedback({
          type: 'error',
          text:
            res.error ||
            'Não foi possível entregar a mensagem pela instância. Verifique se o celular está conectado à internet.',
        });
      }
    } catch (err: any) {
      setTestFeedback({
        type: 'error',
        text: err?.message || 'Erro ao disparar mensagem de teste.',
      });
    } finally {
      setIsSendingTest(false);
    }
  };

  const formatConnectedNumber = (rawPhone?: string | null) => {
    if (!rawPhone) return 'Número vinculado';
    const clean = rawPhone.replace(/\D/g, '');
    if (!clean) return 'Número vinculado';
    const withoutDdi = clean.startsWith('55') && clean.length >= 12 ? clean.slice(2) : clean;
    return `+55 ${formatDisplayPhone(withoutDdi)}`;
  };

  const qrImageSrc =
    qrCodeBase64 && !qrCodeBase64.startsWith('data:image')
      ? `data:image/png;base64,${qrCodeBase64}`
      : qrCodeBase64;

  const isQrExpiredAfterMaxCycles =
    qrTimer === 0 && autoRefreshCount >= MAX_AUTO_REFRESH_CYCLES;

  return (
    <div className="rounded-2xl border border-[#E2E8F0] bg-[#FFFFFF] p-5 sm:p-6 shadow-2xs space-y-5">
      {/* Cabeçalho Comum */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#E2E8F0] pb-4">
        <div className="flex items-start gap-3.5">
          <div
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border"
            style={{
              backgroundColor: status === 'OPEN' ? '#ecfdf5' : '#F8FAFC',
              borderColor: status === 'OPEN' ? '#a7f3d0' : '#E2E8F0',
              color: status === 'OPEN' ? primaryColor : '#475569',
            }}
          >
            <MessageCircle className="h-5 w-5" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-base font-extrabold text-slate-900">
                WhatsApp Automático do Salão
              </h2>
              {status === 'OPEN' && (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-100 border border-emerald-300 px-2.5 py-0.5 text-[11px] font-bold text-emerald-800">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
                  WhatsApp Conectado
                </span>
              )}
              {status === 'CONNECTING' && (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-100 border border-amber-300 px-2.5 py-0.5 text-[11px] font-bold text-amber-800">
                  <span className="h-1.5 w-1.5 rounded-full bg-amber-500 animate-pulse" />
                  Aguardando Leitura do QR Code
                </span>
              )}
              {status === 'DISCONNECTED' && (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#F8FAFC] border border-[#E2E8F0] px-2.5 py-0.5 text-[11px] font-bold text-slate-600">
                  <span className="h-1.5 w-1.5 rounded-full bg-slate-400" />
                  Desconectado • Fallback wa.me Ativo
                </span>
              )}
              {status === 'ERROR' && (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-50 border border-rose-200 px-2.5 py-0.5 text-[11px] font-bold text-rose-700">
                  <span className="h-1.5 w-1.5 rounded-full bg-rose-500" />
                  Requer Atenção
                </span>
              )}
            </div>
            <p className="text-xs text-slate-500 mt-1">
              Conecte o WhatsApp oficial de <strong>{profile?.businessName || 'seu salão'}</strong>{' '}
              para enviar confirmações, lembretes e receber respostas automáticas dos clientes.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <span className="hidden md:inline-block rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-1 text-[11px] font-mono text-slate-500">
            {instanceName}
          </span>
          <button
            type="button"
            disabled={isLoading}
            onClick={() => fetchStatus(false)}
            className="flex items-center gap-1.5 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] hover:bg-slate-100 px-3 py-2 text-xs font-semibold text-slate-700 transition-colors cursor-pointer disabled:opacity-50"
            title="Atualizar status da conexão"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${isLoading ? 'animate-spin' : ''}`} />
            <span>Atualizar</span>
          </button>
        </div>
      </div>

      {/* ESTADO 1: DISCONNECTED */}
      {status === 'DISCONNECTED' && (
        <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-5 space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div className="rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] p-3.5 space-y-1">
              <div className="flex items-center gap-2 text-xs font-bold text-slate-900">
                <Sparkles className="h-4 w-4 shrink-0" style={{ color: primaryColor }} />
                <span>Confirmação Imediata</span>
              </div>
              <p className="text-[11px] text-slate-600 leading-relaxed">
                Ao aprovar um horário na triagem, seu cliente recebe os detalhes automaticamente no WhatsApp.
              </p>
            </div>

            <div className="rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] p-3.5 space-y-1">
              <div className="flex items-center gap-2 text-xs font-bold text-slate-900">
                <Clock className="h-4 w-4 shrink-0" style={{ color: primaryColor }} />
                <span>Redução de Faltas</span>
              </div>
              <p className="text-[11px] text-slate-600 leading-relaxed">
                Envio automático de lembretes horas antes do atendimento para evitar esquecimentos.
              </p>
            </div>

            <div className="rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] p-3.5 space-y-1">
              <div className="flex items-center gap-2 text-xs font-bold text-slate-900">
                <CheckCircle2 className="h-4 w-4 shrink-0" style={{ color: primaryColor }} />
                <span>Resposta 1 ou 2</span>
              </div>
              <p className="text-[11px] text-slate-600 leading-relaxed">
                O cliente responde <strong>1</strong> para confirmar presença ou <strong>2</strong> para cancelar direto na conversa.
              </p>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-1">
            <div className="flex items-center gap-2.5 text-xs text-slate-600">
              <ShieldCheck className="h-4 w-4 text-emerald-600 shrink-0" />
              <span>
                Enquanto desconectado, o envio manual em 1 clique via link direto{' '}
                <code className="rounded bg-white px-1.5 py-0.5 border border-[#E2E8F0] font-mono text-[11px] text-slate-800">
                  wa.me
                </code>{' '}
                segue 100% ativo.
              </span>
            </div>

            <button
              type="button"
              id="btn-connect-whatsapp"
              disabled={isLoading}
              onClick={handleConnect}
              style={{ backgroundColor: primaryColor }}
              className="flex items-center justify-center gap-2 rounded-xl px-5 py-2.5 text-xs font-extrabold text-white shadow-xs hover:opacity-95 transition-all cursor-pointer disabled:opacity-50 shrink-0"
            >
              <QrCode className="h-4 w-4" />
              <span>{isLoading ? 'Preparando QR Code...' : 'Conectar WhatsApp'}</span>
            </button>
          </div>
        </div>
      )}

      {/* ESTADO 2: CONNECTING */}
      {status === 'CONNECTING' && (
        <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-5">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-center">
            {/* Coluna QR Code */}
            <div className="flex flex-col items-center justify-center rounded-2xl border border-[#E2E8F0] bg-[#FFFFFF] p-5 shadow-2xs space-y-3">
              {qrImageSrc && !isQrExpiredAfterMaxCycles ? (
                <div className="relative inline-flex items-center justify-center rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-xs">
                  <img
                    src={qrImageSrc}
                    alt="QR Code para conexão do WhatsApp do salão"
                    className="h-72 w-72 sm:h-80 sm:w-80 object-contain"
                    style={{
                      imageRendering: 'pixelated',
                      filter: 'grayscale(100%) contrast(250%)',
                    }}
                  />
                </div>
              ) : (
                <div className="flex h-72 w-72 sm:h-80 sm:w-80 flex-col items-center justify-center rounded-2xl border border-dashed border-[#E2E8F0] bg-[#F8FAFC] p-4 text-center space-y-2">
                  <QrCode className="h-10 w-10 text-slate-400" />
                  <p className="text-xs font-bold text-slate-700">
                    {isQrExpiredAfterMaxCycles ? 'QR Code expirado' : 'Gerando QR Code...'}
                  </p>
                  <p className="text-[11px] text-slate-500">
                    Clique no botão abaixo para gerar um novo código de leitura.
                  </p>
                </div>
              )}

              {pairingCode && pairingCode.length <= 20 && (
                <div className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-1.5 text-xs">
                  Código de pareamento: <strong className="font-mono">{pairingCode}</strong>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
                <div className="flex items-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-1.5 text-xs font-semibold text-slate-700 tabular-nums">
                  <Clock className="h-3.5 w-3.5 text-amber-600" />
                  <span>
                    {qrTimer > 0
                      ? `Atualiza em ${qrTimer}s (${autoRefreshCount + 1}/${MAX_AUTO_REFRESH_CYCLES})`
                      : isQrExpiredAfterMaxCycles
                      ? 'QR Code expirado'
                      : 'Renovando QR Code...'}
                  </span>
                </div>

                <button
                  type="button"
                  disabled={isLoading}
                  onClick={handleConnect}
                  style={{ backgroundColor: primaryColor }}
                  className="flex items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-xs font-bold text-white shadow-2xs hover:opacity-95 transition-all cursor-pointer disabled:opacity-50"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${isLoading ? 'animate-spin' : ''}`} />
                  <span>Gerar novo QR Code</span>
                </button>
              </div>
            </div>

            {/* Coluna Instruções em 3 Passos */}
            <div className="space-y-4">
              <div>
                <h3 className="text-sm font-extrabold text-slate-900">
                  Como conectar em 3 passos simples
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Assim que você escanear o código, esta tela atualizará automaticamente.
                </p>
              </div>

              <ol className="space-y-3 text-xs text-slate-700">
                <li className="flex items-start gap-3 rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] p-3">
                  <span
                    className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-extrabold text-white"
                    style={{ backgroundColor: primaryColor }}
                  >
                    1
                  </span>
                  <div>
                    <span className="font-bold text-slate-900 block">
                      Abra o WhatsApp no celular do salão
                    </span>
                    <span className="text-slate-500">
                      Toque no menu de opções (três pontos no Android) ou em Configurações (no iPhone).
                    </span>
                  </div>
                </li>

                <li className="flex items-start gap-3 rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] p-3">
                  <span
                    className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-extrabold text-white"
                    style={{ backgroundColor: primaryColor }}
                  >
                    2
                  </span>
                  <div>
                    <span className="font-bold text-slate-900 block">
                      Acesse &ldquo;Aparelhos conectados&rdquo;
                    </span>
                    <span className="text-slate-500">
                      Toque no botão <strong>Conectar um aparelho</strong> e desbloqueie se solicitado.
                    </span>
                  </div>
                </li>

                <li className="flex items-start gap-3 rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] p-3">
                  <span
                    className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-extrabold text-white"
                    style={{ backgroundColor: primaryColor }}
                  >
                    3
                  </span>
                  <div>
                    <span className="font-bold text-slate-900 block">
                      Aponte a câmera para o QR Code ao lado
                    </span>
                    <span className="text-slate-500">
                      Aguarde alguns segundos. Estamos verificando a conexão automaticamente a cada 3 segundos.
                    </span>
                  </div>
                </li>
              </ol>

              <div className="flex items-center justify-between pt-1">
                <span className="text-[11px] text-slate-500">
                  Enquanto isso, o fallback <code className="font-mono">wa.me</code> continua ativo.
                </span>
                <button
                  type="button"
                  onClick={() => {
                    clearTimers();
                    setStatus('DISCONNECTED');
                    setQrCodeBase64(null);
                    setAutoRefreshCount(0);
                  }}
                  className="text-xs font-semibold text-slate-500 hover:text-slate-800 cursor-pointer"
                >
                  Cancelar pareamento
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ESTADO 3: OPEN (CONECTADO) */}
      {status === 'OPEN' && (
        <div className="space-y-5">
          {/* Resumo da Conexão Ativa & Bloco Testar Conexão */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* Card Número Vinculado */}
            <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 flex flex-col justify-between gap-4">
              <div className="flex items-start gap-3">
                <div
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-white"
                  style={{ backgroundColor: primaryColor }}
                >
                  <Smartphone className="h-5 w-5" />
                </div>
                <div>
                  <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                    Número Vinculado ao Salão
                  </span>
                  <p className="text-sm font-extrabold text-slate-900 mt-0.5 tabular-nums">
                    {formatConnectedNumber(phone)}
                  </p>
                  {lastConnectedAt && (
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      Sincronizado em{' '}
                      {new Date(lastConnectedAt).toLocaleString('pt-BR', {
                        day: '2-digit',
                        month: '2-digit',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </p>
                  )}
                </div>
              </div>

              <div className="flex items-center justify-between border-t border-[#E2E8F0] pt-3">
                {!confirmDisconnect ? (
                  <>
                    <span className="text-[11px] text-emerald-700 font-semibold flex items-center gap-1">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Pronto para disparos automáticos
                    </span>
                    <button
                      type="button"
                      onClick={() => setConfirmDisconnect(true)}
                      className="flex items-center gap-1.5 rounded-lg border border-rose-200 bg-white hover:bg-rose-50 px-3 py-1.5 text-xs font-bold text-rose-600 transition-colors cursor-pointer"
                    >
                      <Power className="h-3.5 w-3.5" />
                      <span>Desconectar</span>
                    </button>
                  </>
                ) : (
                  <div className="flex w-full items-center justify-between gap-2">
                    <span className="text-xs font-bold text-rose-700">
                      Confirmar desconexão do WhatsApp?
                    </span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setConfirmDisconnect(false)}
                        className="rounded-lg border border-[#E2E8F0] bg-white px-2.5 py-1 text-xs font-semibold text-slate-600 hover:bg-slate-100 cursor-pointer"
                      >
                        Não
                      </button>
                      <button
                        type="button"
                        disabled={isLoading}
                        onClick={handleDisconnect}
                        className="rounded-lg bg-rose-600 hover:bg-rose-700 px-3 py-1 text-xs font-bold text-white cursor-pointer disabled:opacity-50"
                      >
                        Sim, desconectar
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Bloco Testar Conexão */}
            <form
              onSubmit={handleSendTest}
              className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 space-y-3"
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Send className="h-4 w-4" style={{ color: primaryColor }} />
                  <h3 className="text-xs font-extrabold text-slate-900">Testar Conexão</h3>
                </div>
                <span className="text-[11px] text-slate-500">Disparo real instantâneo</span>
              </div>

              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  type="tel"
                  value={testPhone}
                  onChange={(e) => setTestPhone(e.target.value)}
                  placeholder="Ex: (11) 99999-0000"
                  className="flex-1 rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] px-3 py-2 text-xs font-semibold text-slate-900 placeholder-slate-400 focus:outline-none tabular-nums"
                />
                <button
                  type="submit"
                  disabled={isSendingTest}
                  style={{ backgroundColor: secondaryColor || primaryColor }}
                  className="flex items-center justify-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold text-white shadow-2xs hover:opacity-95 transition-all cursor-pointer disabled:opacity-50 shrink-0"
                >
                  <Send className="h-3.5 w-3.5" />
                  <span>{isSendingTest ? 'Enviando...' : 'Enviar Teste'}</span>
                </button>
              </div>

              {testFeedback && (
                <div
                  className={`flex items-center justify-between gap-2 rounded-lg border px-3 py-2 text-xs ${
                    testFeedback.type === 'success'
                      ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                      : 'border-rose-200 bg-rose-50 text-rose-800'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    {testFeedback.type === 'success' ? (
                      <Check className="h-3.5 w-3.5 shrink-0" />
                    ) : (
                      <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                    )}
                    <span>{testFeedback.text}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setTestFeedback(null)}
                    className="text-slate-400 hover:text-slate-600"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              )}
            </form>
          </div>

          {/* Preferências de Automação do Salão */}
          <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 space-y-4">
            <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-2.5">
              <div className="flex items-center gap-2">
                <Bell className="h-4 w-4" style={{ color: primaryColor }} />
                <h3 className="text-xs font-extrabold text-slate-900">
                  Preferências de Automação deste Salão
                </h3>
              </div>
              {prefSavedFeedback && (
                <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700">
                  <Check className="h-3.5 w-3.5" />
                  Preferências salvas
                </span>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Toggle 1: whatsappAutoConfirm */}
              <div className="flex items-center justify-between gap-3 rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] p-3.5">
                <div>
                  <span className="text-xs font-bold text-slate-900 block">
                    Confirmação automática na triagem
                  </span>
                  <span className="text-[11px] text-slate-500">
                    Envia mensagem ao cliente assim que o agendamento é aprovado ou cancelado.
                  </span>
                </div>
                <button
                  type="button"
                  disabled={isSavingPref}
                  onClick={() =>
                    handlePreferenceChange({
                      whatsappAutoConfirm: !preferences.whatsappAutoConfirm,
                    })
                  }
                  style={{
                    backgroundColor: preferences.whatsappAutoConfirm ? primaryColor : '#cbd5e1',
                  }}
                  className="relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none"
                >
                  <span
                    className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow-sm transition duration-200 ease-in-out ${
                      preferences.whatsappAutoConfirm ? 'translate-x-4' : 'translate-x-0'
                    }`}
                  />
                </button>
              </div>

              {/* Toggle 2: whatsappReminderEnabled */}
              <div className="flex items-center justify-between gap-3 rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] p-3.5">
                <div>
                  <span className="text-xs font-bold text-slate-900 block">
                    Lembrete automático de atendimento
                  </span>
                  <span className="text-[11px] text-slate-500">
                    Dispara lembrete antes do horário marcado pedindo confirmação (1 ou 2).
                  </span>
                </div>
                <button
                  type="button"
                  disabled={isSavingPref}
                  onClick={() =>
                    handlePreferenceChange({
                      whatsappReminderEnabled: !preferences.whatsappReminderEnabled,
                    })
                  }
                  style={{
                    backgroundColor: preferences.whatsappReminderEnabled ? primaryColor : '#cbd5e1',
                  }}
                  className="relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none"
                >
                  <span
                    className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow-sm transition duration-200 ease-in-out ${
                      preferences.whatsappReminderEnabled ? 'translate-x-4' : 'translate-x-0'
                    }`}
                  />
                </button>
              </div>
            </div>

            {/* Seletor de antecedência: 1h, 2h, 4h, 24h */}
            {preferences.whatsappReminderEnabled && (
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] p-3.5">
                <div className="flex items-center gap-2">
                  <Clock className="h-4 w-4 text-slate-500" />
                  <div>
                    <span className="text-xs font-bold text-slate-900 block">
                      Antecedência do lembrete automático
                    </span>
                    <span className="text-[11px] text-slate-500">
                      Escolha quanto tempo antes do atendimento o cliente receberá o lembrete.
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  {REMINDER_HOURS_OPTIONS.map((opt) => {
                    const isSelected = preferences.whatsappReminderHours === opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        disabled={isSavingPref}
                        onClick={() =>
                          handlePreferenceChange({ whatsappReminderHours: opt.value })
                        }
                        style={
                          isSelected
                            ? { backgroundColor: primaryColor, borderColor: primaryColor }
                            : undefined
                        }
                        className={`rounded-lg border px-3 py-1.5 text-xs font-bold transition-all cursor-pointer ${
                          isSelected
                            ? 'text-white shadow-2xs'
                            : 'border-[#E2E8F0] bg-[#F8FAFC] text-slate-700 hover:bg-slate-100'
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ESTADO 4: ERROR / OFFLINE */}
      {status === 'ERROR' && (
        <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-100 border border-amber-300 text-amber-700">
                <AlertTriangle className="h-5 w-5" />
              </div>
              <div>
                <h3 className="text-sm font-extrabold text-slate-900">
                  A conexão com o WhatsApp precisa ser reiniciada
                </h3>
                <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                  {statusMessage ||
                    'Não conseguimos sincronizar a sessão do WhatsApp deste salão no momento. Clique em Reiniciar Conexão para limpar a sessão anterior e gerar um novo QR Code.'}
                </p>
                <p className="text-[11px] text-emerald-800 font-semibold mt-2">
                  ✓ Fique tranquilo: seus agendamentos continuam funcionando normalmente com envio em 1 clique pelo link direto (wa.me).
                </p>
              </div>
            </div>

            <button
              type="button"
              disabled={isLoading}
              onClick={handleResetAndReconnect}
              style={{ backgroundColor: primaryColor }}
              className="flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-xs font-extrabold text-white shadow-xs hover:opacity-95 transition-all cursor-pointer disabled:opacity-50 shrink-0"
            >
              <RefreshCw className={`h-4 w-4 ${isLoading ? 'animate-spin' : ''}`} />
              <span>{isLoading ? 'Reiniciando...' : 'Reiniciar Conexão'}</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
