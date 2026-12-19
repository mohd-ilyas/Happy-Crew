import { useEffect, useRef } from 'react';
import { apiRequest } from '../../../services/api';
import { supabase } from '../screens/supabase';

export function useOnboardingDraftAutosave(
  step: 2 | 3 | 4 | 5 | 6,
  draft: Record<string, unknown>,
  enabled = true,
): void {
  const serialized = JSON.stringify(draft);
  const initialSerializedRef = useRef<string | null>(null);

  useEffect(() => {
    if (!enabled) return;

    if (initialSerializedRef.current === null) {
      initialSerializedRef.current = serialized;
      return;
    }

    if (initialSerializedRef.current === serialized) {
      return;
    }

    let cancelled = false;
    const timer = setTimeout(async () => {
      try {
        const { data } = await supabase.auth.getSession();
        const token = data.session?.access_token;
        if (!token || cancelled) return;

        await apiRequest('/api/drivers/onboarding-draft', {
          method: 'PATCH',
          token,
          body: { step, draft: JSON.parse(serialized) },
        });
        initialSerializedRef.current = serialized;
      } catch {
        // Background draft autosave failure is non-blocking
      }
    }, 700);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [step, serialized, enabled]);
}
