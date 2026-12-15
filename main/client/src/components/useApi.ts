import { useEffect, useState } from "react";

/** Pede dados ao Django: devolve os dados, o erro (se houver) e uma função para tentar de novo. */
export function useApi<T>(url: string, errorMessage: string) {
    const [data, setData] = useState<T | null>(null);
    const [error, setError] = useState("");
    const [attempt, setAttempt] = useState(0);

    useEffect(() => {
        const controller = new AbortController();

        async function load() {
            setError("");
            try {
                const response = await fetch(url, { signal: controller.signal });
                if (!response.ok) {
                    throw new Error(`Pedido falhou (${response.status}).`);
                }
                setData((await response.json()) as T);
            } catch (problem) {
                if (!controller.signal.aborted) {
                    setError(errorMessage);
                    console.error(`${url} falhou:`, problem);
                }
            }
        }

        void load();
        return () => controller.abort();
    }, [url, errorMessage, attempt]);

    const reload = () => setAttempt((count) => count + 1);
    return { data, error, retry: reload, reload };
}
