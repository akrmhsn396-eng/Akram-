import React from 'react';
import { ChatProvider, useChat } from './context/ChatContext';
import { Sidebar } from './components/Sidebar';
import { ChatHeader } from './components/ChatHeader';
import { MessageList } from './components/MessageList';
import { MessageInput } from './components/MessageInput';
import { CallModal } from './components/CallModal';
import { SafetyNumberModal } from './components/SafetyNumberModal';
import { StatusViewerModal } from './components/StatusViewerModal';
import { AddStatusModal } from './components/AddStatusModal';
import { ProfileEditModal } from './components/ProfileEditModal';
import { PhoneAuthScreen } from './components/PhoneAuthScreen';
import { OverflowMenuModals } from './components/OverflowMenuModals';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Lock, ShieldCheck } from 'lucide-react';

const ChatAppContent: React.FC = () => {
  const { activeContact, setActiveContact, theme } = useChat();

  return (
    <div
      className={`w-full h-full h-[100dvh] overflow-hidden flex flex-col transition-colors duration-200 ${
        theme === 'dark' ? 'dark bg-[#0b141a] text-slate-100' : 'light bg-[#f0f2f5] text-slate-900'
      } font-sans select-none`}
    >
      {/* WhatsApp Web Desktop / Mobile Shell Container */}
      <main className="w-full h-full flex flex-1 overflow-hidden relative">
        {/* SIDEBAR: On desktop always left column; on mobile visible when no contact is selected */}
        <div
          className={`${
            activeContact ? 'hidden md:flex' : 'flex'
          } w-full md:w-[380px] lg:w-[420px] h-full flex-col shrink-0`}
        >
          <Sidebar />
        </div>

        {/* ACTIVE CHAT AREA OR DESKTOP EMPTY STATE */}
        <div
          className={`${
            activeContact ? 'flex' : 'hidden md:flex'
          } flex-1 h-full flex-col bg-[#0b141a] dark:bg-[#0b141a] light:bg-[#efeae2] border-r border-[#222d34] light:border-slate-200 overflow-hidden`}
        >
          {activeContact ? (
            <div className="flex flex-col h-full w-full overflow-hidden">
              <ChatHeader onBackToSidebar={() => setActiveContact(null)} />
              <MessageList />
              <MessageInput />
            </div>
          ) : (
            /* Empty State for Desktop (WhatsApp Web Welcome Canvas) */
            <div className="flex-1 flex flex-col items-center justify-center p-8 text-center bg-[#111b21] dark:bg-[#111b21] light:bg-[#f0f2f5] border-b-4 border-[#00a884]">
              <div className="max-w-md flex flex-col items-center">
                <div className="w-20 h-20 rounded-full bg-[#00a884]/15 border-2 border-[#00a884]/40 flex items-center justify-center text-[#00a884] mb-5 shadow-xl">
                  <ShieldCheck className="w-10 h-10" />
                </div>

                <h1 className="text-2xl font-bold text-[#e9edef] light:text-slate-900 mb-2">
                  واتساب أكرم للويب
                </h1>
                <p className="text-sm text-[#8696a0] light:text-slate-600 leading-relaxed mb-6">
                  أرسل واستقبل الرسائل المشفرة طرفاً لطرف دون انقطاع. خصوصية تامة بتقنيات AES-256 و Web Crypto ومكالمات صوت وفيديو حية.
                </p>

                <div className="flex items-center gap-2 text-xs text-[#8696a0] light:text-slate-600 bg-[#182229] light:bg-white px-4 py-2 rounded-full border border-[#222d34] light:border-slate-200">
                  <Lock className="w-3.5 h-3.5 text-[#00a884]" />
                  <span>محمي ومحكم بتشفير الطرف إلى الطرف (End-to-End Encrypted)</span>
                </div>
              </div>
            </div>
          )}
        </div>
      </main>

      {/* Global Interactive Modals */}
      <CallModal />
      <SafetyNumberModal />
      <StatusViewerModal />
      <AddStatusModal />
      <ProfileEditModal />
      <OverflowMenuModals />
      <PhoneAuthScreen />
    </div>
  );
};

export default function App() {
  return (
    <ErrorBoundary>
      <ChatProvider>
        <ChatAppContent />
      </ChatProvider>
    </ErrorBoundary>
  );
}
