// A short message near the bottom of the screen, such as "Saved · Undo" (the kit's .toast).
// It lives above every screen, so it stays put when the person moves to another one.
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, View } from 'react-native';

import { useTheme } from '../theme/useTheme';
import { AppText } from './AppText';

const ToastContext = createContext({ show: () => {}, hide: () => {} });

export function useToast() {
  return useContext(ToastContext);
}

export function ToastProvider({ children }) {
  const theme = useTheme();
  const [toast, setToast] = useState(null);
  const timer = useRef(null);

  const hide = useCallback(() => {
    clearTimeout(timer.current);
    setToast(null);
  }, []);

  const show = useCallback(({ message, actionLabel, onAction, duration = 5000 }) => {
    clearTimeout(timer.current);
    setToast({ message, actionLabel, onAction });
    timer.current = setTimeout(() => setToast(null), duration);
  }, []);

  useEffect(() => () => clearTimeout(timer.current), []);
  const value = useMemo(() => ({ show, hide }), [show, hide]);

  return (
    <ToastContext.Provider value={value}>
      {children}
      {toast ? (
        <View pointerEvents="box-none" style={{ position: 'absolute', left: 0, right: 0, bottom: 96, paddingHorizontal: 20 }}>
          <View accessibilityLiveRegion="polite" accessibilityRole="alert"
            style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: theme.space.md,
              borderRadius: theme.radius.md, backgroundColor: theme.colors.text, paddingVertical: theme.space.xs,
              paddingLeft: theme.space.lg, paddingRight: theme.space.sm, minHeight: 52 }}>
            <AppText color="bg" style={{ flex: 1 }}>{toast.message}</AppText>
            {toast.actionLabel ? (
              <Pressable accessibilityRole="button" accessibilityLabel={toast.actionLabel}
                onPress={() => { hide(); toast.onAction?.(); }}
                style={{ minHeight: 44, minWidth: 44, justifyContent: 'center', paddingHorizontal: theme.space.md }}>
                <AppText variant="strong" color="bg" style={{ textDecorationLine: 'underline' }}>{toast.actionLabel}</AppText>
              </Pressable>
            ) : null}
          </View>
        </View>
      ) : null}
    </ToastContext.Provider>
  );
}
