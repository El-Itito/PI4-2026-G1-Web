import { useEffect, useState } from "react";

export interface Me {
    name: string;
    accountType: string;
}

const ROLES: Record<string, string> = { admin: "Administrador", worker: "Colaborador", client: "Cliente" };
const cache = new Map<string, Promise<Me>>();

export const roleLabel = (accountType: string) => ROLES[accountType] ?? accountType;

export const initials = (name: string) =>
    name.split(" ").filter(Boolean).slice(0, 2).map((word) => word[0]).join("").toUpperCase();

/** Nome e tipo de conta de quem tem a sessão iniciada (um só pedido para a página toda). */
export function useMe(userId: unknown): Me | null {
    const [me, setMe] = useState<Me | null>(null);

    useEffect(() => {
        const key = String(userId);
        if (!cache.has(key)) {
            cache.set(
                key,
                fetch(`/backoffice/api/me/${encodeURIComponent(key)}/`).then((response) => {
                    if (!response.ok) throw new Error(`Pedido falhou (${response.status}).`);
                    return response.json() as Promise<Me>;
                }),
            );
        }
        let active = true;
        cache.get(key)!.then(
            (value) => active && setMe(value),
            () => cache.delete(key),
        );
        return () => {
            active = false;
        };
    }, [userId]);

    return me;
}
