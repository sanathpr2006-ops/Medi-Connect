import { useCallback, useEffect, useRef, useState } from 'react';
import { errorMessage } from '../context/ToastContext';
/** Small data-fetching hook: loading + error + reload, no stale writes. */
export function useAsync(fn, deps = []) {
    const [data, setData] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [tick, setTick] = useState(0);
    const fnRef = useRef(fn);
    fnRef.current = fn;
    const reload = useCallback(() => setTick((t) => t + 1), []);
    useEffect(() => {
        let cancelled = false;
        setLoading(true);
        setError(null);
        fnRef
            .current()
            .then((result) => {
            if (!cancelled)
                setData(result);
        })
            .catch((err) => {
            if (!cancelled)
                setError(errorMessage(err));
        })
            .finally(() => {
            if (!cancelled)
                setLoading(false);
        });
        return () => {
            cancelled = true;
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [tick, ...deps]);
    return { data, loading, error, reload };
}
