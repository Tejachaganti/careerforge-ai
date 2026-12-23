import { useState } from "react";
import { createPortal } from "react-dom";
import { FiDownload, FiX, FiFileText } from "react-icons/fi";

export default function PdfExportModal({ isOpen, onClose, onExport, roleTitle }) {
  const [includeAnswers, setIncludeAnswers] = useState(false); // Default to Questions Only for practice mode protection
  const [isExporting, setIsExporting] = useState(false);

  if (!isOpen) return null;

  const handleConfirm = async () => {
    setIsExporting(true);
    try {
      await onExport(includeAnswers);
      onClose();
    } catch (err) {
      console.error("[PdfExportModal] Export failed:", err);
    } finally {
      setIsExporting(false);
    }
  };

  const modalContent = (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="pdf-export-title"
      className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-fadeIn"
      onClick={(e) => {
        if (e.target === e.currentTarget && !isExporting) onClose();
      }}
    >
      <div className="relative w-full max-w-md bg-white border border-slate-200 rounded-2xl shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="px-6 py-5 border-b border-slate-100 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-indigo-50 border border-indigo-200 flex items-center justify-center text-indigo-600">
              <FiFileText className="w-5 h-5" />
            </div>
            <div>
              <h3 id="pdf-export-title" className="text-base font-bold text-slate-900">
                Download PDF
              </h3>
              <p className="text-xs text-slate-500">
                {roleTitle ? `${roleTitle} Question Bank` : "Interview Preparation"}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            disabled={isExporting}
            className="p-1.5 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-lg transition-colors"
            aria-label="Close"
          >
            <FiX className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="p-6 space-y-4">
          <div className="text-xs text-slate-600 font-medium">
            You are currently in <strong>Practice Mode</strong>. How would you like your PDF formatted?
          </div>

          <div className="space-y-2.5">
            {/* Option 1: Questions Only (Default) */}
            <label
              className={`flex items-start gap-3 p-3.5 rounded-xl border cursor-pointer transition-all ${
                !includeAnswers
                  ? "border-indigo-600 bg-indigo-50/50 text-indigo-900 ring-1 ring-indigo-500/20"
                  : "border-slate-200 bg-white hover:bg-slate-50 text-slate-700"
              }`}
            >
              <input
                type="radio"
                name="pdfOption"
                checked={!includeAnswers}
                onChange={() => setIncludeAnswers(false)}
                className="mt-0.5 text-indigo-600 focus:ring-indigo-500"
              />
              <div className="space-y-0.5">
                <div className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                  Questions Only
                  <span className="px-2 py-0.2 text-[10px] font-bold rounded-full bg-indigo-100 text-indigo-700">
                    Recommended
                  </span>
                </div>
                <p className="text-[11px] text-slate-500 leading-relaxed">
                  Export questions without answers or explanations. Allows offline self-testing without spoilers.
                </p>
              </div>
            </label>

            {/* Option 2: Questions + Answers */}
            <label
              className={`flex items-start gap-3 p-3.5 rounded-xl border cursor-pointer transition-all ${
                includeAnswers
                  ? "border-indigo-600 bg-indigo-50/50 text-indigo-900 ring-1 ring-indigo-500/20"
                  : "border-slate-200 bg-white hover:bg-slate-50 text-slate-700"
              }`}
            >
              <input
                type="radio"
                name="pdfOption"
                checked={includeAnswers}
                onChange={() => setIncludeAnswers(true)}
                className="mt-0.5 text-indigo-600 focus:ring-indigo-500"
              />
              <div className="space-y-0.5">
                <div className="text-xs font-bold text-slate-900">
                  Questions + Answers
                </div>
                <p className="text-[11px] text-slate-500 leading-relaxed">
                  Complete reference guide including correct answers, model answers, code examples, and tips.
                </p>
              </div>
            </label>
          </div>

          <div className="p-3 bg-amber-50/70 border border-amber-200/80 rounded-xl text-[11px] text-amber-800 leading-relaxed">
            <strong>Protection Notice:</strong> Exporting answers will not reveal answers on screen in your active Practice Mode session.
          </div>
        </div>

        {/* Footer Actions */}
        <div className="px-6 py-4 bg-slate-50 border-t border-slate-100 flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onClose}
            disabled={isExporting}
            className="px-4 py-2 text-xs font-semibold text-slate-600 hover:text-slate-800 hover:bg-slate-100 rounded-xl transition"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleConfirm}
            disabled={isExporting}
            className="px-4 py-2 text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 rounded-xl flex items-center gap-2 shadow-xs transition"
          >
            <FiDownload className="w-3.5 h-3.5" />
            {isExporting ? "Generating PDF..." : "Download PDF"}
          </button>
        </div>
      </div>
    </div>
  );

  return typeof document !== "undefined"
    ? createPortal(modalContent, document.body)
    : modalContent;
}
