import { useEffect, useRef } from 'react';

// Repeatedly runs a callback on a fixed schedule while "enabled" is true
export function usePolling(callback, delayMs, enabled) {
  const savedCallback = useRef(callback);

  // Remember the latest callback without restarting the timer on every render
  useEffect(() => {
    savedCallback.current = callback;
  }, [callback]);

  useEffect(() => {
    if (!enabled) {
      return undefined;
    }

    const timerId = setInterval(() => {
      savedCallback.current();
    }, delayMs);

    // Stop the timer when the page closes or polling is turned off, otherwise it keeps asking the server forever
    return () => {
      clearInterval(timerId);
    };
  }, [delayMs, enabled]);
}
