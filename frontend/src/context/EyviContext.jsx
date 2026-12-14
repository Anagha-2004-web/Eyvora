import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { fetchEyviConfig, sendEyviMessage } from '../api/eyvi';
import { useAuth } from './AuthContext';

export const FALLBACK_WELCOME =
  "Hi, I'm Eyvi — your personal AI eyewear stylist. I can find frames that suit your face, "
  + 'help you try them on, and answer questions about your cart or orders. How can I help you today?';

const EyviContext = createContext(null);

let messageSeq = 0;
function nextId(prefix) {
  messageSeq += 1;
  return `${prefix}-${Date.now()}-${messageSeq}`;
}

function readFaceShape() {
  try {
    const raw = localStorage.getItem('eyvora_face_shape');
    if (!raw) return null;
    if (raw.trim().startsWith('{')) {
      const parsed = JSON.parse(raw);
      return parsed?.shape || parsed?.faceShape || null;
    }
    return raw;
  } catch {
    return null;
  }
}

export function EyviProvider({ children }) {
  const { isAuthenticated } = useAuth();
  const [config, setConfig] = useState(null);
  const [messages, setMessages] = useState([
    { id: nextId('welcome'), role: 'assistant', text: FALLBACK_WELCOME, quickActions: true },
  ]);
  const [open, setOpen] = useState(false);
  const [sending, setSending] = useState(false);
  const [unread, setUnread] = useState(0);

  const sessionId = useRef(`eyvi-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`);
  const lastIntent = useRef(null);
  const seenIds = useRef([]);
  const pendingProductId = useRef(null);
  const authRef = useRef(null);

  const reset = useCallback((welcomeText) => {
    lastIntent.current = null;
    seenIds.current = [];
    pendingProductId.current = null;
    setMessages([{
      id: nextId('welcome'),
      role: 'assistant',
      text: welcomeText || config?.welcome || FALLBACK_WELCOME,
      quickActions: true,
    }]);
  }, [config]);

  useEffect(() => {
    let mounted = true;
    fetchEyviConfig()
      .then(({ data }) => {
        if (!mounted) return;
        setConfig(data);
        setMessages((prev) => {
          if (prev.length !== 1) return prev;
          return [{ ...prev[0], text: data?.welcome || FALLBACK_WELCOME }];
        });
      })
      .catch(() => {
        /* deterministic welcome remains usable without the config endpoint */
      });
    return () => {
      mounted = false;
    };
  }, []);

  // Never let one signed-in customer's conversation survive into another
  // session in the same tab.
  useEffect(() => {
    if (authRef.current !== null && authRef.current !== isAuthenticated) {
      reset();
    }
    authRef.current = isAuthenticated;
  }, [isAuthenticated, reset]);

  const append = useCallback((message) => {
    setMessages((prev) => [...prev, { id: nextId(message.role), ...message }]);
  }, []);

  const pushNotice = useCallback((text) => {
    append({ role: 'notice', text });
  }, [append]);

  const send = useCallback(async (rawText, overrides = {}) => {
    const text = String(rawText || '').trim();
    if (!text) return null;
    const payload = {
      message: text.slice(0, 1000),
      sessionId: sessionId.current,
      context: {
        faceShape: overrides.faceShape ?? readFaceShape(),
        pageUrl: window.location.pathname,
        lastIntent: lastIntent.current,
        seenProductIds: seenIds.current.slice(-40),
        pendingProductId: overrides.pendingProductId ?? pendingProductId.current,
      },
    };

    append({ role: 'user', text });
    setSending(true);
    try {
      const { data } = await sendEyviMessage(payload);
      append({ role: 'assistant', text: data?.reply || '', payload: data });
      lastIntent.current = data?.intent || null;
      const returned = (data?.products || []).map((product) => product.pid).filter(Boolean);
      if (returned.length) {
        seenIds.current = Array.from(new Set([...seenIds.current, ...returned])).slice(-60);
      }
      if (returned.length === 1 && ['TRY_ON', 'PRODUCT_SEARCH'].includes(data?.intent)) {
        pendingProductId.current = returned[0];
      }
      if (data?.order?.orderId) {
        pendingProductId.current = null;
      }
      if (!open) {
        setUnread((count) => count + 1);
      }
      return data;
    } catch (err) {
      append({
        role: 'assistant',
        text: err?.message
          ? `I couldn't complete that request. ${err.message}`
          : "I couldn't reach the assistant just now. Please try again in a moment.",
        error: true,
      });
      return null;
    } finally {
      setSending(false);
    }
  }, [append, open]);

  const openWith = useCallback((prompt, overrides = {}) => {
    setOpen(true);
    setUnread(0);
    if (prompt) {
      send(prompt, overrides);
    }
  }, [send]);

  const setOpenState = useCallback((next) => {
    setOpen(next);
    if (next) setUnread(0);
  }, []);

  const setPendingProduct = useCallback((pid) => {
    pendingProductId.current = pid == null ? null : Number(pid);
  }, []);

  const value = useMemo(() => ({
    config,
    messages,
    open,
    sending,
    unread,
    quickActions: config?.quickActions?.length ? config.quickActions : [
      'Find frames for my face',
      'Try on spectacles',
      'Suggest sunglasses',
      'Explore products',
      'View my cart',
      'Track my order',
      'Contact support',
    ],
    support: config?.support || null,
    setOpen: setOpenState,
    openWith,
    send,
    reset,
    pushNotice,
    setPendingProduct,
  }), [config, messages, open, sending, unread, setOpenState, openWith, send, reset, pushNotice, setPendingProduct]);

  return <EyviContext.Provider value={value}>{children}</EyviContext.Provider>;
}

export function useEyvi() {
  const ctx = useContext(EyviContext);
  if (!ctx) throw new Error('useEyvi must be used within EyviProvider');
  return ctx;
}
