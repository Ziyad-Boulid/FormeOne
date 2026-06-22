import React from 'react';
import { Course, UserProfile } from '../types';
import { XIcon, DownloadIcon } from './Icons';

interface CertificateModalProps {
  course: Course;
  user: UserProfile;
  completionDate: string;
  onClose: () => void;
}

const CertificateModal: React.FC<CertificateModalProps> = ({
  course,
  user,
  completionDate,
  onClose,
}) => {
  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4 animate-fade-in print:bg-white print:p-0">
      {/* CSS for print layout */}
      <style dangerouslySetInnerHTML={{ __html: `
        @media print {
          body * {
            visibility: hidden;
          }
          .print-cert-container, .print-cert-container * {
            visibility: visible;
          }
          .print-cert-container {
            position: absolute;
            left: 0;
            top: 0;
            width: 100vw;
            height: 100vh;
            display: flex;
            align-items: center;
            justify-content: center;
            background: white !important;
            padding: 0 !important;
            margin: 0 !important;
            border: none !important;
            box-shadow: none !important;
          }
          .no-print {
            display: none !important;
          }
        }
      `}} />

      <div className="bg-white rounded-3xl shadow-2xl w-full max-w-4xl p-6 md:p-8 relative flex flex-col items-center animate-zoom-in print:shadow-none print:p-0 print:rounded-none print:w-full print:max-w-none print:h-full print:justify-center">
        {/* Close button (hidden during print) */}
        <button
          onClick={onClose}
          className="absolute top-4 right-4 p-2 hover:bg-slate-100 rounded-full text-slate-400 hover:text-slate-600 transition no-print"
        >
          <XIcon className="w-6 h-6" />
        </button>

        {/* Certificate Container */}
        <div className="print-cert-container w-full bg-[#fdfbf7] border-8 border-double border-amber-600/30 p-8 md:p-12 rounded-2xl relative shadow-inner flex flex-col items-center text-center max-w-3xl border-amber-600 print:border-amber-600 print:rounded-none">
          {/* Decorative Corner Borders */}
          <div className="absolute top-4 left-4 w-8 h-8 border-t-2 border-l-2 border-amber-600/50 print:border-amber-600" />
          <div className="absolute top-4 right-4 w-8 h-8 border-t-2 border-r-2 border-amber-600/50 print:border-amber-600" />
          <div className="absolute bottom-4 left-4 w-8 h-8 border-b-2 border-l-2 border-amber-600/50 print:border-amber-600" />
          <div className="absolute bottom-4 right-4 w-8 h-8 border-b-2 border-r-2 border-amber-600/50 print:border-amber-600" />

          {/* Certificate header */}
          <div className="mb-4">
            <span className="block font-serif text-amber-800 text-xs md:text-sm font-bold tracking-widest uppercase mb-1 print:text-amber-850">
              Certificat Officiel de Réussite
            </span>
            <div className="w-16 h-0.5 bg-amber-600/40 mx-auto print:bg-amber-600" />
          </div>

          <h2 className="font-serif text-3xl md:text-4xl text-amber-900 font-semibold tracking-wider my-4 print:text-amber-950">
            CERTIFICAT DE RÉUSSITE
          </h2>

          <p className="font-serif italic text-slate-500 text-xs md:text-sm mb-6">
            Ce certificat est fièrement décerné à
          </p>

          {/* Recipient Name */}
          <div className="mb-6 w-full max-w-md">
            <h3 className="font-serif text-2xl md:text-3xl font-bold text-slate-800 border-b-2 border-amber-600/20 pb-2 px-6 tracking-wide inline-block print:text-slate-900 print:border-amber-600">
              {user.name}
            </h3>
          </div>

          <p className="text-slate-500 text-xs md:text-sm max-w-md mb-4 leading-relaxed">
            pour avoir complété avec succès et démontré sa maîtrise dans le cadre du parcours de formation professionnelle
          </p>

          {/* Course Name */}
          <h4 className="font-serif text-xl md:text-2xl font-bold text-amber-950 mb-6 max-w-xl">
            {course.title}
          </h4>

          <p className="text-xs text-slate-400 mb-8 max-w-sm leading-relaxed">
            Un cours certifié par FORMEONE AI, incluant l'évaluation des compétences via quiz adaptatifs supervisés.
          </p>

          {/* Signatures & Seal */}
          <div className="w-full grid grid-cols-3 items-end gap-2 md:gap-4 mt-4">
            {/* Instructor Signature */}
            <div className="flex flex-col items-center">
              <span className="font-serif italic text-amber-800/80 text-sm mb-1 print:text-amber-900">
                {course.instructor}
              </span>
              <div className="w-24 md:w-32 h-px bg-slate-350 mb-1 bg-slate-300 print:bg-slate-400" />
              <span className="text-[10px] text-slate-400 uppercase font-semibold">
                Instructeur
              </span>
            </div>

            {/* Seal */}
            <div className="flex justify-center relative">
              <div className="w-16 h-16 md:w-20 md:h-20 bg-amber-500 rounded-full border-4 border-double border-white shadow-md flex flex-col items-center justify-center text-white select-none pointer-events-none transform rotate-12">
                <span className="text-[8px] font-bold uppercase tracking-wider">OFFICIEL</span>
                <span className="text-[14px] font-extrabold font-serif">★</span>
                <span className="text-[8px] font-bold uppercase tracking-wider">SEAL</span>
              </div>
            </div>

            {/* Institution Signature */}
            <div className="flex flex-col items-center">
              <span className="font-serif text-amber-800/80 font-bold text-xs md:text-sm mb-2 print:text-amber-900">
                FORMEONE AI
              </span>
              <div className="w-24 md:w-32 h-px bg-slate-350 mb-1 bg-slate-300 print:bg-slate-400" />
              <span className="text-[10px] text-slate-400 uppercase font-semibold">
                Plateforme
              </span>
            </div>
          </div>

          {/* Date */}
          <div className="mt-8 text-[10px] font-mono text-slate-400">
            Délivré le {completionDate} • ID: CERT-{course.id}-{user.points}
          </div>
        </div>

        {/* Action buttons (hidden during print) */}
        <div className="mt-6 flex gap-4 w-full max-w-xs justify-center no-print">
          <button
            onClick={handlePrint}
            className="flex-1 flex items-center justify-center gap-2 bg-slate-900 text-white py-2.5 px-4 rounded-xl font-bold hover:bg-slate-800 shadow-lg hover:shadow-slate-500/20 transition-all text-sm"
          >
            <DownloadIcon className="w-4 h-4" />
            <span>Imprimer / PDF</span>
          </button>
          <button
            onClick={onClose}
            className="flex-1 border border-slate-200 text-slate-600 py-2.5 px-4 rounded-xl font-bold hover:bg-slate-50 transition-all text-sm"
          >
            Fermer
          </button>
        </div>
      </div>
    </div>
  );
};

export default CertificateModal;
