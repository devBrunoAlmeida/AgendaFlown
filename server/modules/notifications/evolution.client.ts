import { WhatsAppConnectionStatus, WhatsAppInstanceStatus } from '../../../src/types';

const DEFAULT_TIMEOUT_MS = 5000;

export function formatBrazilianWhatsAppNumber(phone: string): string {
  const digits = (phone || '').replace(/\D/g, '');
  if (!digits) return '';
  if (digits.startsWith('55') && digits.length >= 12) {
    return digits;
  }
  return `55${digits}`;
}

export function extractPhoneFromJid(jidOrPhone?: string | null): string | null {
  if (!jidOrPhone) return null;
  const beforeAt = jidOrPhone.split('@')[0].split(':')[0];
  const digits = beforeAt.replace(/\D/g, '');
  return digits.length >= 10 ? digits : null;
}

export class EvolutionClient {
  private get baseUrl(): string {
    return (process.env.EVOLUTION_API_URL || 'http://localhost:8080').replace(/\/+$/, '');
  }

  private get apiKey(): string {
    return (process.env.EVOLUTION_API_KEY || '').trim();
  }

  public get defaultInstance(): string {
    return 'agendaflow-salon_principal';
  }

  public get webhookUrl(): string {
    const rawBaseUrl =
      process.env.WEBHOOK_BASE_URL ||
      process.env.FRONTEND_URL ||
      'http://localhost:3000';
    const baseUrl = rawBaseUrl
      .split(',')[0]
      .trim()
      .replace(/\/+$/, '');
    return `${baseUrl}/api/notifications/whatsapp/webhook`;
  }

  private async requestWithTimeout(url: string, options: RequestInit = {}): Promise<Response> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), DEFAULT_TIMEOUT_MS);
    try {
      return await fetch(url, {
        ...options,
        headers: {
          'Content-Type': 'application/json',
          apikey: this.apiKey,
          ...options.headers,
        },
        signal: controller.signal,
      });
    } finally {
      clearTimeout(timer);
    }
  }

  public async createInstance(instanceName: string): Promise<{
    created: boolean;
    status: WhatsAppInstanceStatus;
    qrCodeBase64?: string | null;
    pairingCode?: string | null;
    error?: string;
  }> {
    try {
      const res = await this.requestWithTimeout(`${this.baseUrl}/instance/create`, {
        method: 'POST',
        body: JSON.stringify({
          instanceName,
          integration: 'WHATSAPP-BAILEYS',
          qrcode: true,
          webhook: {
            url: this.webhookUrl,
            byEvents: false,
            base64: false,
            headers: {
              apikey: this.apiKey,
            },
            events: ['CONNECTION_UPDATE', 'MESSAGES_UPSERT'],
          },
        }),
      });

      if (res.ok) {
        const data: any = await res.json().catch(() => ({}));
        const qrCodeBase64 =
          data?.qrcode?.base64 || data?.base64 || data?.instance?.qrcode?.base64 || null;
        const pairingCode = data?.pairingCode || data?.qrcode?.pairingCode || null;

        // Also ensure webhook is explicitly configured on Evolution API v2
        await this.configureWebhook(instanceName).catch(() => {});

        return {
          created: true,
          status: 'CONNECTING',
          qrCodeBase64,
          pairingCode,
        };
      }

      // If instance already exists (403 / 409 / 400), configure webhook and connect to get QR
      if (res.status === 403 || res.status === 409 || res.status === 400) {
        await this.configureWebhook(instanceName).catch(() => {});
        const connectRes = await this.connectAndGetQrCode(instanceName);
        return {
          created: true,
          status: connectRes.connected ? 'OPEN' : 'CONNECTING',
          qrCodeBase64: connectRes.qrcodeBase64 || null,
          pairingCode: connectRes.pairingCode || null,
        };
      }

      const errBody: any = await res.json().catch(() => ({}));
      return {
        created: false,
        status: 'ERROR',
        error: errBody?.message || errBody?.error || `Evolution API HTTP ${res.status}`,
      };
    } catch (err: any) {
      return {
        created: false,
        status: 'ERROR',
        error:
          err?.name === 'AbortError'
            ? 'Timeout (5s) ao conectar com a Evolution API.'
            : err?.message || 'Evolution API indisponível no momento.',
      };
    }
  }

  public async configureWebhook(instanceName: string): Promise<boolean> {
    const encoded = encodeURIComponent(instanceName);
    try {
      const res = await this.requestWithTimeout(`${this.baseUrl}/webhook/set/${encoded}`, {
        method: 'POST',
        body: JSON.stringify({
          webhook: {
            enabled: true,
            url: this.webhookUrl,
            byEvents: false,
            base64: false,
            headers: {
              apikey: this.apiKey,
            },
            events: ['CONNECTION_UPDATE', 'MESSAGES_UPSERT'],
          },
        }),
      });
      return res.ok;
    } catch {
      return false;
    }
  }

  public async sendText(
    instanceName: string,
    phone: string,
    text: string
  ): Promise<{ sent: boolean; messageId?: string; error?: string }> {
    const formattedPhone = formatBrazilianWhatsAppNumber(phone);
    if (formattedPhone.length < 12) {
      return { sent: false, error: 'Número de telefone inválido para disparo WhatsApp.' };
    }

    const instance = encodeURIComponent(instanceName || this.defaultInstance);
    try {
      const res = await this.requestWithTimeout(`${this.baseUrl}/message/sendText/${instance}`, {
        method: 'POST',
        body: JSON.stringify({
          number: formattedPhone,
          text,
          delay: 600,
          linkPreview: false,
        }),
      });

      if (res.ok) {
        const data: any = await res.json().catch(() => ({}));
        return {
          sent: true,
          messageId: data?.key?.id || data?.messageId || `evo_${Date.now()}`,
        };
      }

      const errBody: any = await res.json().catch(() => ({}));
      return {
        sent: false,
        error: errBody?.message || errBody?.error || `Evolution API HTTP ${res.status}`,
      };
    } catch (err: any) {
      return {
        sent: false,
        error:
          err?.name === 'AbortError'
            ? 'Timeout (5s) ao conectar com a Evolution API.'
            : err?.message || 'Evolution API indisponível no momento.',
      };
    }
  }

  public async getConnectionState(instanceName?: string): Promise<
    WhatsAppConnectionStatus & {
      mappedStatus: WhatsAppInstanceStatus;
      phone?: string | null;
      notFound?: boolean;
    }
  > {
    const targetInstance = instanceName || this.defaultInstance;
    const encoded = encodeURIComponent(targetInstance);

    try {
      const res = await this.requestWithTimeout(
        `${this.baseUrl}/instance/connectionState/${encoded}`,
        { method: 'GET' }
      );

      if (res.ok) {
        const data: any = await res.json().catch(() => ({}));
        const rawState = String(data?.instance?.state || data?.state || 'close').toLowerCase();
        const connected = rawState === 'open';
        const isConnecting = rawState === 'connecting';

        const ownerJid =
          data?.instance?.ownerJid ||
          data?.instance?.wuid ||
          data?.ownerJid ||
          data?.wuid ||
          data?.instance?.number ||
          null;
        const phone = extractPhoneFromJid(ownerJid);

        const mappedStatus: WhatsAppInstanceStatus = connected
          ? 'OPEN'
          : isConnecting
          ? 'CONNECTING'
          : 'DISCONNECTED';

        return {
          connected,
          state: connected ? 'open' : isConnecting ? 'connecting' : 'close',
          mappedStatus,
          phone,
          instanceName: targetInstance,
          message: connected
            ? 'Instância WhatsApp conectada e pronta para disparos automáticos.'
            : isConnecting
            ? 'Aguardando leitura do QR Code no aplicativo WhatsApp.'
            : 'Instância desconectada. Clique em Conectar WhatsApp para gerar o QR Code.',
        };
      }

      if (res.status === 404) {
        return {
          connected: false,
          state: 'close',
          mappedStatus: 'DISCONNECTED',
          notFound: true,
          instanceName: targetInstance,
          message: 'Instância ainda não provisionada. Clique em Conectar WhatsApp para iniciar.',
        };
      }
    } catch {
      // Fallback when Evolution container is offline or unreachable within 5s
    }

    return {
      connected: false,
      state: 'offline',
      mappedStatus: 'ERROR',
      instanceName: targetInstance,
      message: 'Instância desconectada ou Evolution API offline. Usando fallback seguro via wa.me.',
    };
  }

  public async getInstanceDetails(instanceName?: string): Promise<{
    phone: string | null;
    ownerJid?: string | null;
    profileName?: string | null;
  }> {
    const targetInstance = instanceName || this.defaultInstance;
    const encoded = encodeURIComponent(targetInstance);

    try {
      const res = await this.requestWithTimeout(
        `${this.baseUrl}/instance/fetchInstances?instanceName=${encoded}`,
        { method: 'GET' }
      );

      if (res.ok) {
        const data: any = await res.json().catch(() => null);
        const list = Array.isArray(data) ? data : data ? [data] : [];
        const match =
          list.find(
            (item: any) =>
              item?.name === targetInstance ||
              item?.instanceName === targetInstance ||
              item?.instance?.instanceName === targetInstance
          ) || list[0];

        if (match) {
          const rawOwner =
            match?.ownerJid ||
            match?.owner ||
            match?.number ||
            match?.wuid ||
            match?.instance?.ownerJid ||
            match?.instance?.owner ||
            match?.instance?.number ||
            match?.instance?.wuid ||
            null;
          const phone = extractPhoneFromJid(rawOwner);
          return {
            phone,
            ownerJid: rawOwner,
            profileName: match?.profileName || match?.instance?.profileName || null,
          };
        }
      }
    } catch {
      // Ignore fetchInstances errors
    }

    return { phone: null };
  }

  public async connectAndGetQrCode(instanceName?: string): Promise<WhatsAppConnectionStatus> {
    const targetInstance = instanceName || this.defaultInstance;
    const encoded = encodeURIComponent(targetInstance);

    try {
      const res = await this.requestWithTimeout(`${this.baseUrl}/instance/connect/${encoded}`, {
        method: 'GET',
      });

      if (res.ok) {
        const data: any = await res.json().catch(() => ({}));
        const state = String(data?.instance?.state || data?.state || 'connecting').toLowerCase();
        const connected = state === 'open';
        return {
          connected,
          state: connected ? 'open' : 'connecting',
          instanceName: targetInstance,
          qrcodeBase64: data?.base64 || data?.qrcode?.base64 || undefined,
          pairingCode: data?.pairingCode || data?.qrcode?.pairingCode || undefined,
          message: connected
            ? 'WhatsApp conectado com sucesso!'
            : 'Escaneie o QR Code no aplicativo WhatsApp do estabelecimento.',
        };
      }
    } catch {
      // If Evolution instance doesn't exist yet or requires pairing
    }

    return {
      connected: false,
      state: 'close',
      instanceName: targetInstance,
      message:
        'Não foi possível obter QR Code da Evolution API. Verifique se o serviço de WhatsApp está ativo.',
    };
  }

  public async logoutInstance(instanceName: string): Promise<{ success: boolean; error?: string }> {
    const encoded = encodeURIComponent(instanceName);
    try {
      const res = await this.requestWithTimeout(`${this.baseUrl}/instance/logout/${encoded}`, {
        method: 'DELETE',
      });
      if (res.ok || res.status === 404) {
        return { success: true };
      }
      const errBody: any = await res.json().catch(() => ({}));
      return {
        success: false,
        error: errBody?.message || errBody?.error || `HTTP ${res.status}`,
      };
    } catch (err: any) {
      return {
        success: false,
        error: err?.message || 'Falha ao desconectar instância na Evolution API.',
      };
    }
  }

  public async deleteInstance(instanceName: string): Promise<{ success: boolean; error?: string }> {
    const encoded = encodeURIComponent(instanceName);
    try {
      const res = await this.requestWithTimeout(`${this.baseUrl}/instance/delete/${encoded}`, {
        method: 'DELETE',
      });
      if (res.ok || res.status === 404) {
        return { success: true };
      }
      const errBody: any = await res.json().catch(() => ({}));
      return {
        success: false,
        error: errBody?.message || errBody?.error || `HTTP ${res.status}`,
      };
    } catch (err: any) {
      return {
        success: false,
        error: err?.message || 'Falha ao excluir instância na Evolution API.',
      };
    }
  }
}

export const evolutionClient = new EvolutionClient();
