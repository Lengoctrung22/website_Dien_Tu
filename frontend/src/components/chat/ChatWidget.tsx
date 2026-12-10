'use client';

import React, { useState, useEffect, useRef, useSyncExternalStore } from 'react';
import Link from 'next/link';
import {
  X,
  Send,
  Trash2,
  MessageSquare,
  ExternalLink,
  ChevronDown,
  RotateCcw,
  AlertTriangle,
  Loader2,
} from 'lucide-react';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import { formatVND, normalizeImageUrl, DEFAULT_PRODUCT_IMAGE } from '@/lib/utils';
import { fetchApi } from '@/lib/api';
import ConfirmDialog from '@/components/ui/ConfirmDialog';

export interface RecommendedProduct {
  name: string;
  slug: string;
  brand: string;
  category?: string;
  price: number;
  discountPrice?: number;
  image: string;
  stock: number;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: number;
  recommendedProducts?: RecommendedProduct[];
  isError?: boolean;
}

const STORAGE_KEY = 'techgear_chat_history';

const QUICK_PROMPTS = [
  'Màn hình OLED 240Hz',
  'Chuột gaming siêu nhẹ',
  'Bàn phím cơ dưới 2 triệu',
  'Chính sách bảo hành',
];

const INITIAL_GREETING: ChatMessage = {
  id: 'initial-greeting',
  role: 'assistant',
  content:
    'Xin chào! Tôi là **Tư vấn viên sản phẩm của TechGear Pro**.\n\nTôi sẵn sàng hỗ trợ bạn chọn **màn hình OLED**, **chuột siêu nhẹ**, **bàn phím cơ Hall Effect** hoặc giải đáp chính sách bảo hành 24 tháng. Bạn đang tìm kiếm thiết bị nào?',
  timestamp: 0,
};

let messageSequence = 0;

function createChatMessage(
  role: 'user' | 'assistant',
  content: string,
  extra?: Pick<ChatMessage, 'recommendedProducts' | 'isError'>
): ChatMessage {
  const uniqueId =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? `${role}-${crypto.randomUUID()}`
      : `${role}-${++messageSequence}-${Date.now()}`;

  return {
    id: uniqueId,
    role,
    content,
    timestamp: Date.now(),
    ...extra,
  };
}

function loadSavedMessages(): ChatMessage[] {
  if (typeof window === 'undefined') {
    return [INITIAL_GREETING];
  }
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) {
      const parsed = JSON.parse(saved);
      if (Array.isArray(parsed)) {
        const valid = parsed
          .filter(
            (m): m is Record<string, unknown> =>
              Boolean(m) &&
              typeof m === 'object' &&
              ((m as Record<string, unknown>).role === 'user' ||
                (m as Record<string, unknown>).role === 'assistant') &&
              typeof (m as Record<string, unknown>).content === 'string' &&
              ((m as Record<string, unknown>).content as string).length > 0
          )
          .map((m, idx): ChatMessage => ({
            id: typeof m.id === 'string' && m.id ? m.id : `restored-${idx}`,
            role: m.role as 'user' | 'assistant',
            content: m.content as string,
            timestamp:
              typeof m.timestamp === 'number' && Number.isFinite(m.timestamp)
                ? m.timestamp
                : 0,
            ...(Array.isArray(m.recommendedProducts)
              ? {
                  recommendedProducts: m.recommendedProducts.filter(
                    (p): p is RecommendedProduct =>
                      Boolean(p) &&
                      typeof p === 'object' &&
                      typeof (p as RecommendedProduct).slug === 'string' &&
                      typeof (p as RecommendedProduct).name === 'string'
                  ),
                }
              : {}),
            ...(typeof m.isError === 'boolean' ? { isError: m.isError } : {}),
          }));
        if (valid.length > 0) {
          return valid;
        }
      }
    }
  } catch {
    // LocalStorage unavailable or parse error, keep default
  }
  return [INITIAL_GREETING];
}

const emptySubscribe = () => () => {};

function useIsMounted() {
  return useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );
}

// Safe, high-contrast markdown renderer for chat bubbles
function ChatMarkdown({ content, isUser }: { content: string; isUser?: boolean }) {
  const lines = content.split('\n');

  return (
    <div className="space-y-1.5 leading-relaxed text-sm font-sans min-w-0 break-words [overflow-wrap:anywhere]">
      {lines.map((line, lineIdx) => {
        const trimmed = line.trim();
        if (!trimmed) {
          return <div key={lineIdx} className="h-1.5" />;
        }

        const isBullet = trimmed.startsWith('- ') || trimmed.startsWith('* ');
        const numMatch = !isBullet && trimmed.match(/^(\d+)\.\s+(.*)/);
        const isNumber = Boolean(numMatch);

        let textToFormat = trimmed;
        let prefixNode: React.ReactNode = null;

        if (isBullet) {
          textToFormat = trimmed.slice(2);
          prefixNode = (
            <span
              className={
                isUser
                  ? 'text-white/85 mt-1 text-xs select-none'
                  : 'text-sky-700 dark:text-sky-400 mt-1 text-xs select-none'
              }
            >
              •
            </span>
          );
        } else if (isNumber && numMatch) {
          textToFormat = numMatch[2];
          prefixNode = (
            <span
              className={
                isUser
                  ? 'text-white/90 text-xs font-bold tabular-nums mt-0.5 shrink-0'
                  : 'text-sky-700 dark:text-sky-400 text-xs font-bold tabular-nums mt-0.5 shrink-0'
              }
            >
              {numMatch[1]}.
            </span>
          );
        }

        const parts: React.ReactNode[] = [];
        let cursor = 0;
        const regex = /(\*\*(.+?)\*\*)|(`(.+?)`)|(\[([^\]]+)\]\(([^)]+)\))/g;
        let match;

        while ((match = regex.exec(textToFormat)) !== null) {
          if (match.index > cursor) {
            parts.push(textToFormat.substring(cursor, match.index));
          }

          if (match[1]) {
            parts.push(
              <strong
                key={`${lineIdx}-${match.index}`}
                className={
                  isUser
                    ? 'font-bold text-white'
                    : 'font-bold text-slate-900 dark:text-zinc-100'
                }
              >
                {match[2]}
              </strong>
            );
          } else if (match[3]) {
            parts.push(
              <code
                key={`${lineIdx}-${match.index}`}
                className={
                  isUser
                    ? 'px-1.5 py-0.5 rounded text-xs font-mono bg-sky-900/75 text-white'
                    : 'px-1.5 py-0.5 rounded text-xs font-mono bg-surface-elevated text-sky-700 dark:text-sky-300 border hairline-border'
                }
              >
                {match[4]}
              </code>
            );
          } else if (match[5]) {
            const label = match[6];
            const rawUrl = match[7].trim();
            const isSafeUrl =
              (rawUrl.startsWith('/') && !rawUrl.startsWith('//')) ||
              rawUrl.startsWith('https://') ||
              rawUrl.startsWith('http://');

            if (isSafeUrl) {
              const isInternal = rawUrl.startsWith('/') && !rawUrl.startsWith('//');
              parts.push(
                <a
                  key={`${lineIdx}-${match.index}`}
                  href={rawUrl}
                  target={isInternal ? undefined : '_blank'}
                  rel={isInternal ? undefined : 'noopener noreferrer'}
                  className={
                    isUser
                      ? 'underline font-semibold text-white hover:text-white/85 break-all [overflow-wrap:anywhere]'
                      : 'underline font-semibold text-sky-700 dark:text-sky-400 hover:text-sky-800 dark:hover:text-sky-300 break-all [overflow-wrap:anywhere]'
                  }
                >
                  {label}
                </a>
              );
            } else {
              parts.push(label);
            }
          }
          cursor = regex.lastIndex;
        }

        if (cursor < textToFormat.length) {
          parts.push(textToFormat.substring(cursor));
        }

        if (isBullet || isNumber) {
          return (
            <div key={lineIdx} className="flex items-start gap-2 ml-1 min-w-0">
              {prefixNode}
              <div className="flex-1 min-w-0 break-words [overflow-wrap:anywhere]">{parts}</div>
            </div>
          );
        }

        return (
          <p key={lineIdx} className="break-words [overflow-wrap:anywhere]">
            {parts}
          </p>
        );
      })}
    </div>
  );
}

export default function ChatWidget() {
  const isMounted = useIsMounted();
  const shouldReduceMotion = useReducedMotion();
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>(loadSavedMessages);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [hasUnread, setHasUnread] = useState(false);
  const [isConfirmingClear, setIsConfirmingClear] = useState(false);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const widgetContainerRef = useRef<HTMLDivElement>(null);
  const abortControllerRef = useRef<AbortController | null>(null);
  const isOpenRef = useRef(isOpen);

  useEffect(() => {
    isOpenRef.current = isOpen;
  }, [isOpen]);

  // Sync chat history to localStorage (keep last 30 messages max)
  useEffect(() => {
    if (!isMounted) return;
    try {
      const hasUserMessage = messages.some((m) => m.role === 'user');
      if (hasUserMessage) {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(messages.slice(-30)));
      } else {
        localStorage.removeItem(STORAGE_KEY);
      }
    } catch {
      // ignore storage quota / access errors
    }
  }, [messages, isMounted]);

  // Handle ESC key and click-outside to close modal
  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (isConfirmingClear) return;
      if (e.key === 'Escape') {
        setIsOpen(false);
      }
    };

    const handleClickOutside = (e: MouseEvent) => {
      if (isConfirmingClear) return;
      if (
        widgetContainerRef.current &&
        !widgetContainerRef.current.contains(e.target as Node)
      ) {
        setIsOpen(false);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    document.addEventListener('mousedown', handleClickOutside);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isOpen, isConfirmingClear]);

  // Cleanup pending request on unmount
  useEffect(() => {
    return () => {
      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
      }
    };
  }, []);

  // Auto-scroll to bottom on message updates
  useEffect(() => {
    if (isOpen) {
      const timer = setTimeout(() => {
        messagesEndRef.current?.scrollIntoView({
          behavior: shouldReduceMotion ? 'auto' : 'smooth',
        });
      }, 80);
      return () => clearTimeout(timer);
    }
  }, [messages, isOpen, isLoading, shouldReduceMotion]);

  // Focus input when opened
  useEffect(() => {
    if (isOpen) {
      const timer = setTimeout(() => {
        inputRef.current?.focus();
      }, 150);
      return () => clearTimeout(timer);
    }
  }, [isOpen]);

  const toggleChat = () => {
    setIsOpen((prev) => {
      const next = !prev;
      if (next) {
        setHasUnread(false);
      }
      return next;
    });
  };

  const closeChat = () => {
    setIsOpen(false);
  };

  const handleSendMessage = async (textToSend?: string) => {
    const messageContent = (textToSend || input).trim();
    if (!messageContent || isLoading) return;

    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }
    const controller = new AbortController();
    abortControllerRef.current = controller;

    const userMessage = createChatMessage('user', messageContent);

    setMessages((prev) => [...prev, userMessage]);
    setInput('');
    setIsLoading(true);

    try {
      const history = messages
        .filter((m) => m.id !== 'initial-greeting' && !m.isError)
        .slice(-10)
        .map((m) => ({
          role: (m.role === 'assistant' ? 'model' : 'user') as 'user' | 'model',
          text: m.content,
        }));

      const response = await fetchApi<{
        reply: string;
        recommendedProducts: RecommendedProduct[];
      }>('/chat', {
        method: 'POST',
        signal: controller.signal,
        body: JSON.stringify({
          message: messageContent,
          history,
        }),
      });

      if (response.success && response.data) {
        const assistantMessage = createChatMessage('assistant', response.data.reply, {
          recommendedProducts: response.data.recommendedProducts || [],
        });
        setMessages((prev) => [...prev, assistantMessage]);
        if (!isOpenRef.current) {
          setHasUnread(true);
        }
      } else {
        const errorMessage = createChatMessage(
          'assistant',
          response.message ||
            'Rất tiếc, hệ thống tư vấn đang tạm gián đoạn. Quý khách vui lòng thử lại sau giây lát.',
          { isError: true }
        );
        setMessages((prev) => [...prev, errorMessage]);
      }
    } catch (err: unknown) {
      if (err instanceof Error && err.name === 'AbortError') {
        return;
      }
      const errorMessage = createChatMessage(
        'assistant',
        'Không thể kết nối đến hệ thống tư vấn. Vui lòng kiểm tra lại kết nối mạng.',
        { isError: true }
      );
      setMessages((prev) => [...prev, errorMessage]);
    } finally {
      setIsLoading(false);
      if (abortControllerRef.current === controller) {
        abortControllerRef.current = null;
      }
    }
  };

  const handleRetry = (errorMsg: ChatMessage) => {
    const errorIdx = messages.findIndex((m) => m.id === errorMsg.id);
    const searchPool = errorIdx > -1 ? messages.slice(0, errorIdx) : messages;
    const lastUserMsg = [...searchPool].reverse().find((m) => m.role === 'user');

    if (lastUserMsg) {
      setMessages((prev) => prev.filter((m) => m.id !== errorMsg.id));
      handleSendMessage(lastUserMsg.content);
    }
  };

  const confirmClearHistory = () => {
    const resetMsg: ChatMessage = {
      ...INITIAL_GREETING,
      timestamp: 0,
    };
    setMessages([resetMsg]);
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      // ignore
    }
    setIsConfirmingClear(false);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSendMessage();
    }
  };

  const handleProductNavigate = () => {
    if (typeof window !== 'undefined' && window.innerWidth < 640) {
      setIsOpen(false);
    }
  };

  return (
    <div ref={widgetContainerRef} className="font-sans">
      {/* Floating Chat Launcher (Bottom-Right) */}
      <div className="fixed bottom-4 right-4 sm:bottom-6 sm:right-6 z-50 flex flex-col items-end pointer-events-auto">
        <button
          type="button"
          onClick={toggleChat}
          aria-expanded={isOpen}
          aria-haspopup="dialog"
          aria-label={isOpen ? 'Đóng cửa sổ tư vấn sản phẩm' : 'Mở tư vấn sản phẩm TechGear Pro'}
          title="Tư vấn sản phẩm TechGear Pro"
          className={`relative flex items-center justify-center w-12 h-12 sm:w-14 sm:h-14 rounded-full shadow-lg transition-colors duration-200 ${
            isOpen
              ? 'bg-slate-800 text-zinc-100 hover:bg-slate-700 border hairline-border'
              : 'bg-sky-700 hover:bg-sky-800 text-white dark:bg-sky-400 dark:hover:bg-sky-300 dark:text-slate-950'
          }`}
        >
          {isOpen ? (
            <ChevronDown className="w-6 h-6" aria-hidden="true" />
          ) : (
            <MessageSquare className="w-6 h-6" aria-hidden="true" />
          )}

          {!isOpen && hasUnread && (
            <span className="absolute -top-0.5 -right-0.5 w-3.5 h-3.5 bg-rose-600 rounded-full border-2 border-white dark:border-surface-canvas" />
          )}
        </button>
      </div>

      {/* Main Popup Chat Window */}
      <AnimatePresence>
        {isOpen && (
          <motion.div
            role="dialog"
            aria-label="Hỗ trợ tư vấn TechGear Pro"
            initial={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: 12, scale: 0.98 }}
            animate={shouldReduceMotion ? { opacity: 1 } : { opacity: 1, y: 0, scale: 1 }}
            exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: 10, scale: 0.98 }}
            transition={{ duration: 0.18, ease: 'easeOut' }}
            className="fixed bottom-20 sm:bottom-24 right-3 sm:right-6 z-50 w-[calc(100vw-1.5rem)] sm:w-[420px] h-[min(calc(100dvh-6rem),580px)] bg-surface-card border hairline-border rounded-xl shadow-2xl flex flex-col overflow-hidden text-slate-900 dark:text-zinc-100"
          >
            {/* Header */}
            <div className="px-4 py-3 bg-surface-elevated border-b hairline-border flex items-center justify-between shrink-0">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-9 h-9 rounded-lg bg-sky-600/10 dark:bg-sky-400/15 border border-sky-600/20 dark:border-sky-400/20 flex items-center justify-center text-sky-600 dark:text-sky-400 shrink-0">
                  <MessageSquare className="w-5 h-5" aria-hidden="true" />
                </div>
                <div className="min-w-0">
                  <h3 className="font-bold text-sm text-slate-900 dark:text-zinc-100 truncate">
                    Tư vấn sản phẩm
                  </h3>
                  <p className="text-xs text-muted-foreground flex items-center gap-1.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 inline-block shrink-0" />
                    <span>Hỗ trợ chọn mua TechGear Pro</span>
                  </p>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => setIsConfirmingClear(true)}
                  className="min-w-[40px] min-h-[40px] rounded-lg inline-flex items-center justify-center text-slate-500 dark:text-zinc-400 hover:bg-surface-subtle hover:text-rose-600 dark:hover:text-rose-400 transition-colors"
                  title="Xóa lịch sử trò chuyện"
                  aria-label="Xóa lịch sử trò chuyện"
                >
                  <Trash2 className="w-4 h-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={closeChat}
                  className="min-w-[40px] min-h-[40px] rounded-lg inline-flex items-center justify-center text-slate-500 dark:text-zinc-400 hover:bg-surface-subtle hover:text-slate-900 dark:hover:text-zinc-100 transition-colors"
                  title="Đóng cửa sổ tư vấn"
                  aria-label="Đóng cửa sổ tư vấn"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            </div>

            {/* Chat Body (Message stream) */}
            <div className="flex-1 overflow-y-auto p-4 space-y-4 bg-surface-canvas/60">
              {messages.map((msg) => {
                const isUser = msg.role === 'user';

                return (
                  <div
                    key={msg.id}
                    className={`flex flex-col ${isUser ? 'items-end' : 'items-start'}`}
                  >
                    <div
                      className={`flex gap-2.5 max-w-[90%] min-w-0 ${
                        isUser ? 'flex-row-reverse' : 'flex-row'
                      }`}
                    >
                      {!isUser && (
                        <div
                          className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 mt-0.5 ${
                            msg.isError
                              ? 'bg-rose-600 text-white'
                              : 'bg-sky-600/10 dark:bg-sky-400/15 border border-sky-600/20 dark:border-sky-400/20 text-sky-600 dark:text-sky-400'
                          }`}
                        >
                          {msg.isError ? (
                            <AlertTriangle className="w-4 h-4" aria-hidden="true" />
                          ) : (
                            <MessageSquare className="w-4 h-4" aria-hidden="true" />
                          )}
                        </div>
                      )}

                      <div
                        className={`min-w-0 max-w-full rounded-xl px-4 py-2.5 text-sm shadow-sm break-words [overflow-wrap:anywhere] ${
                          isUser
                            ? 'bg-sky-700 text-white rounded-tr-sm'
                            : msg.isError
                            ? 'bg-rose-50 dark:bg-rose-950/30 text-rose-800 dark:text-rose-300 border border-rose-200 dark:border-rose-900/60 rounded-tl-sm'
                            : 'bg-surface-card text-slate-800 dark:text-zinc-100 border hairline-border rounded-tl-sm'
                        }`}
                      >
                        <ChatMarkdown content={msg.content} isUser={isUser} />
                      </div>
                    </div>

                    {msg.isError && (
                      <div className="mt-1.5 pl-9 flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleRetry(msg)}
                          disabled={isLoading}
                          className="min-h-[40px] px-2 inline-flex items-center gap-1.5 text-xs font-semibold text-sky-700 dark:text-sky-400 hover:underline disabled:opacity-50"
                        >
                          <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Thử lại</span>
                        </button>
                      </div>
                    )}

                    {/* Recommended Products Stack */}
                    {!isUser && msg.recommendedProducts && msg.recommendedProducts.length > 0 && (
                      <div className="mt-3 pl-9 w-full space-y-2">
                        <p className="text-xs font-semibold text-slate-700 dark:text-zinc-300">
                          Sản phẩm phù hợp gợi ý:
                        </p>
                        <div className="grid grid-cols-1 gap-2">
                          {msg.recommendedProducts.map((prod) => {
                            const hasDiscount =
                              prod.discountPrice &&
                              prod.discountPrice > 0 &&
                              prod.discountPrice < prod.price;
                            const finalPrice = hasDiscount ? prod.discountPrice! : prod.price;
                            const isOutOfStock = prod.stock <= 0;

                            return (
                              <div
                                key={prod.slug}
                                className="group relative flex items-center justify-between gap-3 p-2.5 bg-surface-card rounded-xl border hairline-border hover:border-sky-600/40 dark:hover:border-sky-400/40 shadow-sm transition-colors"
                              >
                                <Link
                                  href={`/products/${prod.slug}`}
                                  onClick={handleProductNavigate}
                                  className="flex items-center gap-3 flex-1 min-w-0"
                                >
                                  <div className="relative w-14 h-14 rounded-lg overflow-hidden bg-surface-elevated shrink-0 border hairline-border">
                                    {/* eslint-disable-next-line @next/next/no-img-element */}
                                    <img
                                      src={normalizeImageUrl(prod.image, DEFAULT_PRODUCT_IMAGE)}
                                      alt={prod.name}
                                      className="w-full h-full object-cover object-center"
                                      onError={(e) => {
                                        (e.target as HTMLImageElement).src = DEFAULT_PRODUCT_IMAGE;
                                      }}
                                    />
                                  </div>

                                  <div className="flex-1 min-w-0">
                                    <div className="flex items-center justify-between gap-1.5 mb-0.5">
                                      <span className="text-[11px] font-sans font-semibold text-sky-700 dark:text-sky-400 truncate">
                                        {prod.brand}
                                      </span>
                                      {isOutOfStock ? (
                                        <span className="text-[11px] px-1.5 py-0.5 rounded font-medium bg-rose-500/10 text-rose-700 dark:text-rose-300 border border-rose-500/20 shrink-0">
                                          Tạm hết
                                        </span>
                                      ) : (
                                        <span className="text-[11px] px-1.5 py-0.5 rounded font-medium bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border border-emerald-500/20 shrink-0">
                                          Còn hàng ({prod.stock})
                                        </span>
                                      )}
                                    </div>

                                    <h4 className="text-xs font-semibold text-slate-900 dark:text-zinc-100 line-clamp-1 group-hover:text-sky-700 dark:group-hover:text-sky-400 transition-colors">
                                      {prod.name}
                                    </h4>

                                    <div className="flex items-baseline gap-1.5 mt-1">
                                      <span className="text-xs font-bold tabular-nums text-rose-600 dark:text-rose-400">
                                        {formatVND(finalPrice)}
                                      </span>
                                      {hasDiscount && (
                                        <span className="text-[11px] line-through tabular-nums text-muted-foreground">
                                          {formatVND(prod.price)}
                                        </span>
                                      )}
                                    </div>
                                  </div>
                                </Link>

                                <Link
                                  href={`/products/${prod.slug}`}
                                  onClick={handleProductNavigate}
                                  className="self-center min-h-[40px] min-w-[40px] inline-flex items-center justify-center gap-1 px-2.5 py-2 rounded-lg bg-sky-600/10 hover:bg-sky-700 text-sky-700 dark:text-sky-300 hover:text-white dark:hover:bg-sky-400 dark:hover:text-slate-950 border border-sky-600/20 dark:border-sky-400/20 text-xs font-semibold transition-colors shrink-0"
                                  title="Xem chi tiết sản phẩm"
                                  aria-label={`Xem chi tiết ${prod.name}`}
                                >
                                  <span className="hidden sm:inline">Chi tiết</span>
                                  <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                                </Link>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}

              {/* Loading indicator */}
              {isLoading && (
                <div className="flex items-start gap-2.5">
                  <div className="w-7 h-7 rounded-lg bg-sky-600/10 dark:bg-sky-400/15 border border-sky-600/20 dark:border-sky-400/20 text-sky-600 dark:text-sky-400 flex items-center justify-center shrink-0 mt-0.5">
                    <MessageSquare className="w-4 h-4" aria-hidden="true" />
                  </div>
                  <div className="bg-surface-card border hairline-border rounded-xl rounded-tl-sm px-3.5 py-2.5 shadow-sm inline-flex items-center gap-2 text-xs font-medium text-muted-foreground">
                    <Loader2 className="w-4 h-4 animate-spin text-sky-600 dark:text-sky-400" aria-hidden="true" />
                    <span>Đang tìm thông tin...</span>
                  </div>
                </div>
              )}

              <div ref={messagesEndRef} />
            </div>

            {/* Quick Prompts Chips */}
            {messages.length <= 2 && !isLoading && (
              <div className="px-4 py-2 bg-surface-elevated border-t hairline-border flex items-center gap-1.5 overflow-x-auto shrink-0">
                <span className="text-xs font-medium text-muted-foreground shrink-0">
                  Gợi ý:
                </span>
                {QUICK_PROMPTS.map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    onClick={() => handleSendMessage(prompt)}
                    className="shrink-0 min-h-[40px] text-xs px-3 py-1.5 rounded-full bg-surface-card hover:bg-sky-50 dark:hover:bg-sky-950/40 text-slate-700 dark:text-zinc-300 hover:text-sky-700 dark:hover:text-sky-300 border hairline-border transition-colors shadow-sm"
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            )}

            {/* Input Area */}
            <div className="p-3 bg-surface-card border-t hairline-border shrink-0">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  handleSendMessage();
                }}
                className="flex items-center gap-2"
              >
                <label htmlFor="chat-widget-input" className="sr-only">
                  Nhập câu hỏi tư vấn
                </label>
                <input
                  id="chat-widget-input"
                  ref={inputRef}
                  type="text"
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={handleKeyDown}
                  aria-label="Nhập câu hỏi tư vấn"
                  placeholder={isLoading ? 'Đang xử lý câu hỏi...' : 'Nhập câu hỏi tư vấn sản phẩm...'}
                  disabled={isLoading}
                  maxLength={1000}
                  className="flex-1 min-h-[44px] px-3.5 py-2 text-base sm:text-sm bg-surface-elevated text-slate-900 dark:text-zinc-100 rounded-lg border hairline-border focus:border-sky-600 dark:focus:border-sky-400 focus:ring-2 focus:ring-sky-500/20 outline-none transition-colors placeholder:text-slate-500 dark:placeholder:text-zinc-400 disabled:opacity-50"
                />
                <button
                  type="submit"
                  disabled={!input.trim() || isLoading}
                  className="min-w-[44px] min-h-[44px] rounded-lg bg-sky-700 hover:bg-sky-800 text-white dark:bg-sky-400 dark:hover:bg-sky-300 dark:text-slate-950 disabled:opacity-40 disabled:cursor-not-allowed inline-flex items-center justify-center transition-colors shrink-0"
                  aria-label="Gửi tin nhắn"
                >
                  <Send className="w-4 h-4" aria-hidden="true" />
                </button>
              </form>
              <div className="flex items-center justify-between mt-1.5 px-1 text-[11px] text-muted-foreground">
                <span>Nhấn Enter để gửi (tối đa 1000 ký tự)</span>
                <span>TechGear Pro</span>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <ConfirmDialog
        open={isConfirmingClear}
        variant="danger"
        title="Xóa lịch sử trò chuyện?"
        description="Toàn bộ nội dung trò chuyện hiện tại sẽ bị xóa khỏi trình duyệt."
        confirmLabel="Xóa lịch sử"
        cancelLabel="Hủy"
        onConfirm={confirmClearHistory}
        onCancel={() => setIsConfirmingClear(false)}
      />
    </div>
  );
}
