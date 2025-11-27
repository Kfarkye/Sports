import React, { useState, useEffect, useRef, useCallback, FormEvent, KeyboardEvent } from 'react';
import { MessageSquare, Send, Bot, Minimize2, AlertCircle } from 'lucide-react';
// Assuming these types and services are correctly defined elsewhere
import { Chat } from '@google/genai';
import { createChatSession, sendChatMessage } from '../services/geminiService';
import { Match } from '../types';

// ============================================================================
// Type Definitions & Interfaces
// ============================================================================

interface ChatWidgetProps {
  currentMatch: Match | null;
}

interface Message {
  id: string;
  role: 'user' | 'model';
  text: string;
  timestamp: number;
  isError?: boolean;
}

// ============================================================================
// Constants
// ============================================================================

const INITIAL_MESSAGES: Message[] = [
  {
    id: 'init',
    role: 'model',
    text: "Let's talk lines. Who do you like here? I'm looking at the sharp money movement.",
    timestamp: Date.now(),
  }
];

// ============================================================================
// Sub-Components
// ============================================================================

// --- FloatingActionButton ---

interface FloatingActionButtonProps {
  onClick: () => void;
}

const FloatingActionButton = React.memo<FloatingActionButtonProps>(({ onClick }) => (
  <button
    onClick={onClick}
    className="fixed bottom-6 right-6 w-14 h-14 bg-brand hover:bg-brand/80 text-white rounded-full shadow-[0_0_20px_rgba(109,40,217,0.4)] flex items-center justify-center transition-all z-50 hover:scale-110 active:scale-95 group"
    aria-label="Open Chat Assistant"
    title="Open AI Chat"
  >
    <Bot size={28} className="group-hover:rotate-12 transition-transform" />
  </button>
));
FloatingActionButton.displayName = 'FloatingActionButton';

// --- ChatHeader ---

interface ChatHeaderProps {
  onClose: () => void;
}

const ChatHeader = React.memo<ChatHeaderProps>(({ onClose }) => (
  <header className="bg-slate-900/50 p-4 border-b border-slate-800 flex justify-between items-center backdrop-blur shadow-md">
    <div className="flex items-center gap-3">
      <div className="w-8 h-8 bg-brand/10 rounded-lg flex items-center justify-center border border-brand/20">
        <Bot size={18} className="text-brand" />
      </div>
      <div>
        <h3 id="chat-widget-title" className="text-sm font-bold text-white">Sharp Edge Assistant</h3>
        <p className="text-[10px] text-slate-400 flex items-center gap-1">
          <span className="w-1.5 h-1.5 bg-brand rounded-full animate-pulse" aria-hidden="true"></span> Online
        </p>
      </div>
    </div>
    <button
      onClick={onClose}
      className="text-slate-500 hover:text-white transition-colors p-1 rounded-md focus:outline-none focus:ring-1 focus:ring-brand"
      aria-label="Minimize Chat"
      title="Minimize Chat"
    >
      <Minimize2 size={18} />
    </button>
  </header>
));
ChatHeader.displayName = 'ChatHeader';

// --- MessageItem ---

interface MessageItemProps {
  message: Message;
}

const MessageItem = React.memo<MessageItemProps>(({ message }) => {
  const isUser = message.role === 'user';
  const alignmentClass = isUser ? 'justify-end' : 'justify-start';

  let bubbleClass = isUser
    ? 'bg-brand text-white rounded-tr-sm shadow-md'
    : 'bg-[#1a1a1a] text-slate-200 border border-slate-800 rounded-tl-sm shadow-sm';

  // Apply specific styling if the message represents an error
  if (message.isError) {
    bubbleClass = 'bg-red-900/30 text-red-300 border border-red-700 rounded-tl-sm shadow-sm';
  }

  return (
    <div className={`flex ${alignmentClass} animate-in fade-in duration-200`}>
      <div className={`max-w-[85%] p-3 rounded-2xl text-sm transition-all ${bubbleClass}`}>
        {/* In a production environment, consider using a markdown parser here */}
        {message.text}
      </div>
    </div>
  );
});
MessageItem.displayName = 'MessageItem';

// --- TypingIndicator ---

const TypingIndicator = React.memo(() => (
  <div className="flex justify-start animate-in fade-in duration-200">
    <div className="bg-[#1a1a1a] border border-slate-800 p-3 rounded-2xl rounded-tl-sm flex gap-1.5 items-center shadow-sm">
      <span className="w-1.5 h-1.5 bg-slate-500 rounded-full animate-bounce"></span>
      <span className="w-1.5 h-1.5 bg-slate-500 rounded-full animate-bounce [animation-delay:0.2s]"></span>
      <span className="w-1.5 h-1.5 bg-slate-500 rounded-full animate-bounce [animation-delay:0.4s]"></span>
    </div>
  </div>
));
TypingIndicator.displayName = 'TypingIndicator';

// --- MessageList ---

interface MessageListProps {
  messages: Message[];
  isTyping: boolean;
  error: string | null;
}

const MessageList: React.FC<MessageListProps> = ({ messages, isTyping, error }) => {
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Scroll to bottom when messages change, typing starts, or an error appears
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isTyping, error]);

  return (
    // Note: Assumes scrollbar utilities (e.g., custom-scrollbar or scrollbar-thin) are configured if desired.
    <div className="flex-1 overflow-y-auto p-4 space-y-4 bg-[#0a0a0a]">
       {error && (
        <div className="flex items-center gap-2 p-3 bg-red-900/50 border border-red-700 text-red-400 rounded-lg text-xs mb-4">
          <AlertCircle size={16} />
          <span>{error}</span>
        </div>
      )}
      {messages.map((msg) => (
        <MessageItem key={msg.id} message={msg} />
      ))}
      {isTyping && <TypingIndicator />}
      <div ref={messagesEndRef} />
    </div>
  );
};
MessageList.displayName = 'MessageList';

// --- ChatInput ---

interface ChatInputProps {
  onSend: (text: string) => void;
  isDisabled: boolean;
}

const ChatInput = React.memo<ChatInputProps>(({ onSend, isDisabled }) => {
    const [input, setInput] = useState('');
    const inputRef = useRef<HTMLInputElement>(null);

    const handleSend = useCallback(() => {
        const trimmedInput = input.trim();
        if (trimmedInput && !isDisabled) {
            onSend(trimmedInput);
            setInput('');
            // Keep focus on the input for continuous chatting
            inputRef.current?.focus();
        }
    }, [input, isDisabled, onSend]);

    const handleKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
        if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            handleSend();
        }
    };

    const handleSubmit = (e: FormEvent) => {
        e.preventDefault();
        handleSend();
    };

    const isSendDisabled = isDisabled || !input.trim();

    return (
        <div className="p-3 border-t border-slate-800 bg-[#111]">
        <form onSubmit={handleSubmit} className="relative">
            <input
                ref={inputRef}
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="Ask about scores, stats..."
                className="w-full bg-[#1a1a1a] text-white text-sm rounded-xl pl-4 pr-10 py-3 focus:outline-none focus:ring-1 focus:ring-brand border border-slate-800 placeholder-slate-600 transition-shadow duration-200 disabled:opacity-60"
                disabled={isDisabled}
                aria-label="Chat input field"
            />
            <button
                type="submit"
                disabled={isSendDisabled}
                className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 text-brand hover:bg-brand/10 rounded-lg transition-all disabled:opacity-40 disabled:cursor-not-allowed disabled:text-slate-500"
                aria-label="Send message"
            >
                <Send size={16} />
            </button>
        </form>
        <div className="text-[10px] text-center text-slate-600 mt-2 font-mono select-none">
            Powered by Gemini 2.5 • Context Aware
        </div>
        </div>
    );
});
ChatInput.displayName = 'ChatInput';

// ============================================================================
// Main Component: ChatWidget
// ============================================================================

const ChatWidget: React.FC<ChatWidgetProps> = ({ currentMatch }) => {
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState<Message[]>(INITIAL_MESSAGES);
  const [isTyping, setIsTyping] = useState(false);
  const [isAwaitingResponse, setIsAwaitingResponse] = useState(false);
  const [initializationError, setInitializationError] = useState<string | null>(null);
  const chatSessionRef = useRef<Chat | null>(null);

  // --- Helper Functions ---

  // Generates the context string based on the current match status.
  const generateContext = useCallback((): string => {
    if (!currentMatch) {
        return "User is browsing the Sharp Edge match list. No specific game is selected. Ask them what lines they are looking at.";
    }
    return `User is watching: ${currentMatch.homeTeam.name} vs ${currentMatch.awayTeam.name}.
            Current Score: ${currentMatch.homeScore}-${currentMatch.awayScore}.
            League: ${currentMatch.leagueId}.
            Odds: Home ${currentMatch.odds.homeWin}, Away ${currentMatch.odds.awayWin}, Home Spread ${currentMatch.odds.homeSpread}.
            Provide concise, sharp analysis on this specific matchup.`;
  }, [currentMatch]);

  // --- Effects ---

  // Initialize chat session when the widget opens
  useEffect(() => {
    if (isOpen && !chatSessionRef.current) {
        const context = generateContext();
        try {
            console.log("Initializing new chat session.");
            // Assuming createChatSession is synchronous as per the original code structure
            chatSessionRef.current = createChatSession(context);
            setInitializationError(null);
        } catch (err) {
            console.error("Failed to initialize chat session:", err);
            setInitializationError("Connection failed. The assistant is currently unavailable.");
        }
    }
    // We initialize when isOpen changes or the context needs updating upon open.
  }, [isOpen, generateContext]);

  // --- Handlers ---

  const handleOpen = useCallback(() => setIsOpen(true), []);
  const handleClose = useCallback(() => setIsOpen(false), []);

  const handleSendMessage = useCallback(async (text: string) => {
    // Prevent sending if session isn't ready, already awaiting response, or initialization failed
    if (!chatSessionRef.current || isAwaitingResponse || initializationError) return;

    const userMsg: Message = {
      id: `user-${Date.now()}`,
      role: 'user',
      text: text,
      timestamp: Date.now(),
    };

    // Optimistically update UI
    setMessages(prev => [...prev, userMsg]);
    setIsTyping(true);
    setIsAwaitingResponse(true);

    try {
      const responseText = await sendChatMessage(chatSessionRef.current, text);

      const botMsg: Message = {
        id: `model-${Date.now() + 1}`,
        role: 'model',
        text: responseText,
        timestamp: Date.now(),
      };
      setMessages(prev => [...prev, botMsg]);

    } catch (error) {
      console.error("Error sending message to Gemini:", error);
      // Handle error state by adding an error message
      const errorMsg: Message = {
        id: `error-${Date.now()}`,
        role: 'model',
        text: "Sorry, I encountered an issue while processing your request. Please try again.",
        timestamp: Date.now(),
        isError: true,
      };
      setMessages(prev => [...prev, errorMsg]);
    } finally {
      setIsTyping(false);
      setIsAwaitingResponse(false);
    }
  }, [isAwaitingResponse, initializationError]);

  // --- Render ---

  if (!isOpen) {
    return <FloatingActionButton onClick={handleOpen} />;
  }

  // Input is disabled if awaiting a response or if initialization failed
  const isInputDisabled = isAwaitingResponse || !!initializationError;

  return (
    <div
        className="fixed bottom-6 right-6 w-[350px] h-[500px] max-h-[80vh] bg-[#111] border border-slate-800 rounded-2xl shadow-2xl flex flex-col z-50 animate-in slide-in-from-bottom-10 fade-in duration-300 overflow-hidden transition-all"
        role="dialog"
        aria-labelledby="chat-widget-title"
    >
      <ChatHeader onClose={handleClose} />
      <MessageList messages={messages} isTyping={isTyping} error={initializationError} />
      <ChatInput onSend={handleSendMessage} isDisabled={isInputDisabled} />
    </div>
  );
};

export default ChatWidget;