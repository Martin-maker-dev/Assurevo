import React, { useState } from 'react';
import { X, ExternalLink, ShieldCheck, AlertTriangle } from 'lucide-react';

interface ExternalIntegrationModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: (dontShowAgain: boolean) => void;
  companyName: string;
  productName: string;
}

const ExternalIntegrationModal: React.FC<ExternalIntegrationModalProps> = ({
  isOpen,
  onClose,
  onConfirm,
  companyName,
  productName
}) => {
  const [dontShowAgain, setDontShowAgain] = useState(false);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center px-4">
      <div
        className="absolute inset-0 bg-black/80 backdrop-blur-md"
        onClick={onClose}
      />
      <div className="relative bg-[#0d0f14] rounded-[2.5rem] shadow-[0_0_80px_rgba(0,0,0,1)] border border-white/5 max-w-md w-full overflow-hidden transform transition-all animate-in zoom-in-95 duration-200">
        {/* Header (Themed) */}
        <div className="bg-[#c4b184]/5 p-8 flex items-start justify-between border-b border-[#c4b184]/10">
          <div className="flex items-center space-x-4">
            <div className="p-3 bg-[#c4b184]/10 rounded-2xl border border-[#c4b184]/20">
              <AlertTriangle className="w-6 h-6 text-[#c4b184]" />
            </div>
            <h2 className="text-xl font-bold text-white leading-tight">Accès partenaire</h2>
          </div>
          <button onClick={onClose} className="p-2 hover:bg-white/5 rounded-xl transition-colors text-gray-600 hover:text-white">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="p-8 space-y-6">
          <p className="text-gray-400 leading-relaxed text-sm font-medium">
            Vous allez être redirigé vers la plateforme <strong className="text-white">{companyName}</strong>.
            La souscription de l'offre <span className="text-[#c4b184] font-bold">{productName}</span> se poursuivra dans une vue sécurisée.
          </p>

          <div className="bg-white/5 border border-white/5 rounded-2xl p-5 flex items-start space-x-4">
            <ShieldCheck className="w-5 h-5 text-[#c4b184] shrink-0 mt-0.5" />
            <p className="text-[11px] text-gray-500 leading-relaxed font-semibold">
              <strong className="text-white uppercase tracking-wider block mb-1 text-[9px]">Environnement Sécurisé</strong>
              Vous ne quittez pas Assurevo. La session est synchronisée et vos données clients sont pré-remplies par tunnel sécurisé.
            </p>
          </div>

          <label className="flex items-center space-x-3 cursor-pointer group pt-2">
            <div className="relative flex items-center justify-center">
              <input
                type="checkbox"
                className="peer h-5 w-5 appearance-none rounded-md border border-white/10 bg-[#1a1d23] checked:bg-[#c4b184] checked:border-[#c4b184] transition-all cursor-pointer"
                checked={dontShowAgain}
                onChange={(e) => setDontShowAgain(e.target.checked)}
              />
              <X className="absolute w-3 h-3 text-[#0d0f14] scale-0 peer-checked:scale-100 transition-transform pointer-events-none font-black" />
            </div>
            <span className="text-xs text-gray-500 group-hover:text-gray-400 select-none font-medium">
              Ne plus afficher pour ce partenaire.
            </span>
          </label>
        </div>

        {/* Actions */}
        <div className="px-8 pb-8 flex flex-col gap-3">
          <button
            onClick={() => onConfirm(dontShowAgain)}
            className="w-full py-1.5 bg-[#c4b184] text-[#0d0f14] rounded-2xl text-sm font-black hover:bg-[#d5c49d] shadow-xl shadow-[#c4b184]/10 flex items-center justify-center transition-all"
          >
            Accéder à la plateforme
            <ExternalLink className="ml-2.5 w-4.5 h-4.5" />
          </button>
          <button
            onClick={onClose}
            className="w-full py-4 text-sm font-bold text-gray-600 hover:text-white transition-colors"
          >
            Annuler
          </button>
        </div>
      </div>
    </div>
  );
};

export default ExternalIntegrationModal;
