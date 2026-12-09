import { useCallback, useState } from 'react';

export function useApiAction() {
  const [pendingKey, setPendingKey] = useState(null);
  const [error, setError] = useState('');

  const run = useCallback(async (key, action) => {
    setPendingKey(key);
    setError('');
    try {
      return await action();
    } catch (actionError) {
      setError(
        actionError instanceof Error ? actionError.message : String(actionError)
      );
      return undefined;
    } finally {
      setPendingKey(null);
    }
  }, []);

  return { pendingKey, error, run };
}
