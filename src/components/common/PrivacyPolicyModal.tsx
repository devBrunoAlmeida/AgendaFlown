import React from 'react';
import { ShieldCheck, X, Lock, CheckCircle2, AlertCircle, FileText, UserCheck } from 'lucide-react';
import { UserProfile } from '../../types';

interface PrivacyPolicyModalProps {
  isOpen: boolean;
  onClose: () => void;
  profile?: UserProfile;
}

export const PrivacyPolicyModal: React.FC<PrivacyPolicyModalProps> = ({
  isOpen,
  onClose,
  profile,
}) => {
  if (!isOpen) return null;

  const businessName = profile?.businessName || 'Estabelecimento';
  const ownerName = profile?.name || 'Responsável Legal';
  const businessContact = profile?.phone || profile?.email || 'Canal de atendimento oficial';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4 overflow-y-auto">
      <div className="relative w-full max-w-2xl rounded-2xl border border-[#E2E8F0] bg-white text-slate-900 shadow-2xl overflow-hidden my-8 animate-in fade-in zoom-in-95 duration-200">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#E2E8F0] px-6 py-4 bg-[#F8FAFC]">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 border border-emerald-200">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
                Política de Privacidade & Proteção de Dados
              </h2>
              <p className="text-xs text-slate-500">
                Em total conformidade com a LGPD (Lei Federal nº 13.709/2018)
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-[#F1F5F9] hover:text-slate-700 transition-colors"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Content */}
        <div className="max-h-[70vh] overflow-y-auto px-6 py-5 space-y-5 text-xs text-slate-600 leading-relaxed">
          <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 space-y-2">
            <div className="flex items-center gap-2 font-bold text-slate-900 text-sm">
              <UserCheck className="h-4 w-4 text-emerald-600" />
              <span>1. Quem é o Controlador dos seus Dados?</span>
            </div>
            <p>
              O controlador dos dados coletados através desta página é <strong>{businessName}</strong>, sob responsabilidade de <strong>{ownerName}</strong> (Contato: {businessContact}).
            </p>
            <p className="text-slate-500">
              A infraestrutura digital é fornecida por plataforma em nuvem segura com criptografia ponta a ponta em trânsito (HTTPS/TLS) e servidores de alta segurança.
            </p>
          </div>

          <div className="space-y-2">
            <div className="flex items-center gap-2 font-bold text-slate-900 text-sm">
              <FileText className="h-4 w-4 text-emerald-600" />
              <span>2. Quais dados coletamos e para qual finalidade?</span>
            </div>
            <p>
              Coletamos exclusivamente as informações estritamente necessárias para a prestação dos serviços contratados (Art. 7º, V da LGPD):
            </p>
            <ul className="list-disc list-inside space-y-1 pl-2 text-slate-500">
              <li><strong className="text-slate-800">Nome Completo:</strong> Identificação na recepção e reserva da vaga na agenda da equipe.</li>
              <li><strong className="text-slate-800">WhatsApp / Celular:</strong> Envio da confirmação do agendamento, status de aprovação e lembretes automáticos para prevenir faltas.</li>
              <li><strong className="text-slate-800">E-mail (opcional):</strong> Envio de comprovante digital e recibo do atendimento.</li>
              <li><strong className="text-slate-800">Observações de Procedimento / Alergias:</strong> Informações voluntárias sobre alergias a químicas, tinturas ou sensibilidades cosméticas, utilizadas unicamente pelos profissionais para garantir a sua integridade física e segurança durante o atendimento.</li>
            </ul>
          </div>

          <div className="space-y-2">
            <div className="flex items-center gap-2 font-bold text-slate-900 text-sm">
              <Lock className="h-4 w-4 text-emerald-600" />
              <span>3. Sigilo e Não Compartilhamento com Terceiros</span>
            </div>
            <p>
              <strong className="text-slate-900">Não vendemos, não alugamos e não compartilhamos seus dados pessoais</strong> com terceiros, agências de publicidade ou ferramentas de marketing externo.
            </p>
            <p className="text-slate-500">
              Os dados são acessíveis unicamente pela equipe autorizada do estabelecimento responsável pelo seu atendimento.
            </p>
          </div>

          <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-4 space-y-2">
            <div className="flex items-center gap-2 font-bold text-emerald-800 text-sm">
              <CheckCircle2 className="h-4 w-4 text-emerald-600" />
              <span>4. Seus Direitos como Titular (Art. 18 da LGPD)</span>
            </div>
            <p className="text-slate-700">
              A qualquer momento e sem qualquer custo, você pode exercer seus direitos garantidos pela legislação brasileira:
            </p>
            <ul className="list-disc list-inside space-y-1 pl-2 text-slate-600">
              <li><strong>Confirmação e Acesso:</strong> Saber quais dados temos armazenados a seu respeito.</li>
              <li><strong>Correção:</strong> Solicitar a atualização de telefones ou nomes incorretos.</li>
              <li><strong>Direito ao Esquecimento / Anonimização:</strong> Solicitar a exclusão ou anonimização definitiva do seu histórico pessoal de contatos da nossa base.</li>
              <li><strong>Revogação de Mensagens:</strong> Solicitar a interrupção imediata do envio de mensagens e notificações via WhatsApp.</li>
            </ul>
          </div>

          <div className="space-y-2">
            <div className="flex items-center gap-2 font-bold text-slate-900 text-sm">
              <AlertCircle className="h-4 w-4 text-amber-600" />
              <span>5. Como solicitar a exclusão dos seus dados?</span>
            </div>
            <p className="text-slate-500">
              Basta entrar em contato pelo WhatsApp do estabelecimento ({businessContact}) ou solicitar verbalmente na recepção. O estabelecimento dispõe de ferramenta administrativa para anonimizar imediatamente seus registros conforme o Art. 18 da LGPD.
            </p>
          </div>
        </div>

        {/* Footer */}
        <div className="border-t border-[#E2E8F0] px-6 py-4 bg-[#F8FAFC] flex items-center justify-between">
          <div className="text-[11px] text-slate-500 flex items-center gap-1.5">
            <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
            <span>Dados protegidos com segurança digital</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl bg-emerald-600 px-5 py-2 text-xs font-bold text-white hover:bg-emerald-500 transition-colors shadow-xs cursor-pointer"
          >
            Entendido e Fechar
          </button>
        </div>
      </div>
    </div>
  );
};
