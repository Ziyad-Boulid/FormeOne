import React, { useState, useRef, useEffect } from 'react';
import { ChatMessage } from '../types';
import { chatWithTutor } from '../services/geminiService';
import { BotIcon, XIcon, SendIcon } from './Icons';

// ─── Props ───────────────────────────────────────────────────────────────────

interface AIChatTutorProps {
  lessonTitle: string;
  lessonContent: string;
}

// ─── Component ───────────────────────────────────────────────────────────────

const AIChatTutor: React.FC<AIChatTutorProps> = ({ lessonTitle, lessonContent }) => {
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      role: 'model',
      text: `Bonjour ! Je suis votre tuteur IA pour cette leçon. Posez-moi vos questions sur "${lessonTitle}" ! 🎓`,
    },
  ]);
  const [inputValue, setInputValue] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Auto-scroll to the latest message when a new one arrives
  useEffect(() => {
    if (isOpen && messagesEndRef.current) {
      messagesEndRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, isOpen]);

  // Reset conversation when the learner switches to a different lesson
  useEffect(() => {
    setMessages([
      {
        role: 'model',
        text: `Bonjour ! Je suis votre tuteur IA pour cette leçon. Posez-moi vos questions sur "${lessonTitle}" ! 🎓`,
      },
    ]);
    setInputValue('');
    setIsLoading(false);
  }, [lessonTitle]);

  const handleSend = async () => {
    if (!inputValue.trim() || isLoading) return;

    const userMessage = inputValue.trim();
    setInputValue('');

    // Optimistically add user message
    const updatedMessages: ChatMessage[] = [
      ...messages,
      { role: 'user' as const, text: userMessage },
    ];
    setMessages(updatedMessages);
    setIsLoading(true);

    try {
      // Send history (excluding the welcome message) for context
      const historyForApi = messages.slice(1);
      const reply = await chatWithTutor(
        lessonTitle,
        lessonContent,
        historyForApi,
        userMessage
      );
      setMessages(prev => [...prev, { role: 'model' as const, text: reply }]);
    } catch {
      // chatWithTutor already handles errors internally, this is a safety net
      setMessages(prev => [
        ...prev,
        { role: 'model' as const, text: 'Je rencontre un problème. Veuillez réessayer.' },
      ]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  return (
    <>
      {/* ── Chat Panel ──────────────────────────────────────────────────────── */}
      {isOpen && (
        <div
          className="fixed bottom-24 right-6 w-80 bg-white rounded-2xl shadow-2xl border border-slate-200 flex flex-col z-50 overflow-hidden"
          style={{ maxHeight: '460px' }}
        >
          {/* Header */}
          <div className="bg-gradient-to-r from-indigo-600 to-violet-600 p-4 flex items-center justify-between flex-shrink-0">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 bg-white/20 rounded-full flex items-center justify-center">
                <BotIcon className="w-4 h-4 text-white" />
              </div>
              <div>
                <p className="text-white font-bold text-sm">Tuteur IA</p>
                <p className="text-indigo-200 text-xs truncate max-w-[160px]">
                  {lessonTitle}
                </p>
              </div>
            </div>
            <button
              onClick={() => setIsOpen(false)}
              className="text-white/70 hover:text-white transition"
              aria-label="Fermer le tuteur IA"
            >
              <XIcon className="w-5 h-5" />
            </button>
          </div>

          {/* Messages list */}
          <div
            className="flex-1 overflow-y-auto p-4 space-y-3 bg-slate-50"
            style={{ minHeight: '220px', maxHeight: '300px' }}
          >
            {messages.map((msg, idx) => (
              <div
                key={idx}
                className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                {msg.role === 'model' && (
                  <div className="w-6 h-6 bg-indigo-100 rounded-full flex items-center justify-center mr-2 flex-shrink-0 mt-0.5">
                    <BotIcon className="w-3 h-3 text-indigo-600" />
                  </div>
                )}
                <div
                  className={`max-w-[85%] px-3 py-2 rounded-xl text-sm leading-relaxed ${
                    msg.role === 'user'
                      ? 'bg-indigo-600 text-white rounded-br-sm'
                      : 'bg-white text-slate-700 border border-slate-200 rounded-bl-sm shadow-sm'
                  }`}
                >
                  {msg.text}
                </div>
              </div>
            ))}

            {/* Typing indicator */}
            {isLoading && (
              <div className="flex justify-start">
                <div className="w-6 h-6 bg-indigo-100 rounded-full flex items-center justify-center mr-2 flex-shrink-0">
                  <BotIcon className="w-3 h-3 text-indigo-600" />
                </div>
                <div className="bg-white border border-slate-200 rounded-xl rounded-bl-sm px-3 py-2 shadow-sm">
                  <div className="flex gap-1 items-center h-4">
                    <div
                      className="w-1.5 h-1.5 bg-indigo-400 rounded-full animate-bounce"
                      style={{ animationDelay: '0ms' }}
                    />
                    <div
                      className="w-1.5 h-1.5 bg-indigo-400 rounded-full animate-bounce"
                      style={{ animationDelay: '150ms' }}
                    />
                    <div
                      className="w-1.5 h-1.5 bg-indigo-400 rounded-full animate-bounce"
                      style={{ animationDelay: '300ms' }}
                    />
                  </div>
                </div>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>

          {/* Input area */}
          <div className="p-3 border-t border-slate-200 bg-white flex-shrink-0">
            <div className="flex gap-2">
              <textarea
                value={inputValue}
                onChange={e => setInputValue(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="Posez votre question..."
                className="flex-1 resize-none border border-slate-200 rounded-xl px-3 py-2 text-sm focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none"
                rows={1}
                disabled={isLoading}
              />
              <button
                onClick={handleSend}
                disabled={!inputValue.trim() || isLoading}
                className="bg-indigo-600 text-white p-2 rounded-xl hover:bg-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed transition flex-shrink-0"
                aria-label="Envoyer"
              >
                <SendIcon className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-slate-400 mt-1.5 text-center">
              Entrée pour envoyer • Maj+Entrée pour saut de ligne
            </p>
          </div>
        </div>
      )}

      {/* ── Floating Toggle Button ───────────────────────────────────────────── */}
      <button
        onClick={() => setIsOpen(prev => !prev)}
        className={`fixed bottom-6 right-6 w-14 h-14 rounded-full shadow-xl flex items-center justify-center z-50 transition-all duration-300 ${
          isOpen
            ? 'bg-slate-700 hover:bg-slate-800'
            : 'bg-gradient-to-br from-indigo-500 to-violet-600 hover:scale-110'
        }`}
        title="Tuteur IA"
        aria-label={isOpen ? 'Fermer le tuteur IA' : 'Ouvrir le tuteur IA'}
      >
        {isOpen ? (
          <XIcon className="w-6 h-6 text-white" />
        ) : (
          <BotIcon className="w-6 h-6 text-white" />
        )}
        {/* Online indicator dot */}
        {!isOpen && (
          <span className="absolute -top-1 -right-1 w-3.5 h-3.5 bg-green-400 rounded-full border-2 border-white" />
        )}
      </button>
    </>
  );
};

export default AIChatTutor;
