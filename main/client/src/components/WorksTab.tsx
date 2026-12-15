import { useEffect, useState } from "react";
import NewWork from "./NewWork";
import type { ToothRecord } from "./Odontogram";

interface WorkType {
    workTypeId: string | number;
    name: string;
    description: string;
}

interface WorkCatalogItem {
    name: string;
}

interface WorksTabProps {
    accountType: unknown;
    userId: unknown;
}

function isRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === "object" && value !== null && !Array.isArray(value);
}

function parseCatalog(data: unknown, catalogName: string): WorkCatalogItem[] {
    if (!Array.isArray(data)) {
        throw new Error(`${catalogName} response must be an array.`);
    }

    return data.map((item, index) => {
        if (!isRecord(item)) {
            throw new Error(`${catalogName} response contains an invalid entry at index ${index}.`);
        }

        const name = item.name ??
            item[`${catalogName.slice(0, -1)}Name`] ??
            item[`${catalogName.slice(0, -1)}_name`];
        if (typeof name !== "string" || !name.trim()) {
            throw new Error(`${catalogName} response contains an invalid entry at index ${index}.`);
        }

        return { name: name.trim() };
    });
}

function parseWorkTypes(data: unknown): WorkType[] {
    if (!Array.isArray(data)) {
        throw new Error("Work types response must be an array.");
    }

    return data.map((item, index) => {
        if (!isRecord(item)) {
            throw new Error(`Work types response contains an invalid entry at index ${index}.`);
        }

        const workTypeId = item.workTypeId ?? item.work_type_id;
        const validId = (typeof workTypeId === "number" && Number.isFinite(workTypeId)) ||
            (typeof workTypeId === "string" && workTypeId.trim() !== "");

        if (
            !validId ||
            typeof item.name !== "string" ||
            typeof item.description !== "string"
        ) {
            throw new Error(`Work types response contains an invalid entry at index ${index}.`);
        }

        return {
            workTypeId,
            name: item.name,
            description: item.description,
        };
    });
}

function parseTeeth(data: unknown): ToothRecord[] {
    if (!Array.isArray(data)) {
        throw new Error("Teeth response must be an array.");
    }

    return data.map((item, index) => {
        if (!isRecord(item) || typeof item.name !== "string") {
            throw new Error(`Teeth response contains an invalid entry at index ${index}.`);
        }

        const toothId = item.toothId ?? item.tooth_id;
        return {
            toothId:
                (typeof toothId === "number" && Number.isFinite(toothId)) ||
                (typeof toothId === "string" && toothId.trim() !== "")
                    ? toothId
                    : undefined,
            name: item.name,
        };
    });
}

export default function WorksTab({ accountType, userId }: WorksTabProps) {
    const [isCreating, setIsCreating] = useState(true);
    const [submittedWorkId, setSubmittedWorkId] = useState<string | null>(null);
    const [catalogs, setCatalogs] = useState<{
        workTypes: WorkType[];
        teeth: ToothRecord[];
        materials: WorkCatalogItem[];
        colors: WorkCatalogItem[];
    } | null>(null);
    const [loadError, setLoadError] = useState("");
    const [retryCount, setRetryCount] = useState(0);

    useEffect(() => {
        const controller = new AbortController();

        async function loadCatalogs() {
            setCatalogs(null);
            setLoadError("");

            try {
                const [workTypesResponse, teethResponse, materialsResponse, colorsResponse] = await Promise.all([
                    fetch("/backoffice/api/work-types/", { signal: controller.signal }),
                    fetch("/backoffice/api/teeth/", { signal: controller.signal }),
                    fetch("/backoffice/api/materials/", { signal: controller.signal }),
                    fetch("/backoffice/api/colors/", { signal: controller.signal }),
                ]);
                if (!workTypesResponse.ok) {
                    throw new Error(`Work types request failed (${workTypesResponse.status}).`);
                }
                if (!teethResponse.ok) {
                    throw new Error(`Teeth request failed (${teethResponse.status}).`);
                }
                if (!materialsResponse.ok) {
                    throw new Error(`Materials request failed (${materialsResponse.status}).`);
                }
                if (!colorsResponse.ok) {
                    throw new Error(`Colors request failed (${colorsResponse.status}).`);
                }

                const [workTypesData, teethData, materialsData, colorsData]: [unknown, unknown, unknown, unknown] = await Promise.all([
                    workTypesResponse.json(),
                    teethResponse.json(),
                    materialsResponse.json(),
                    colorsResponse.json(),
                ]);
                setCatalogs({
                    workTypes: parseWorkTypes(workTypesData),
                    teeth: parseTeeth(teethData),
                    materials: parseCatalog(materialsData, "materials"),
                    colors: parseCatalog(colorsData, "colors"),
                });
            } catch (error) {
                if (!controller.signal.aborted) {
                    setLoadError("Não foi possível carregar os catálogos de trabalho.");
                    console.error("Work catalogs request failed:", error);
                }
            }
        }

        void loadCatalogs();
        return () => controller.abort();
    }, [retryCount]);

    if (loadError) {
        return (
            <section role="alert">
                <p>{loadError}</p>
                <button type="button" onClick={() => setRetryCount((count) => count + 1)}>
                    Tentar novamente
                </button>
            </section>
        );
    }

    if (catalogs === null) {
        return <p role="status">A carregar catálogos de trabalho…</p>;
    }

    if (isCreating) {
        return (
            <NewWork
                accountType={accountType}
                userId={userId}
                workTypes={catalogs.workTypes}
                teeth={catalogs.teeth}
                materials={catalogs.materials.map(({ name }) => name)}
                colors={catalogs.colors.map(({ name }) => name)}
                onCancel={() => setIsCreating(false)}
                onSubmit={(work) => {
                    setSubmittedWorkId(work.id);
                    setIsCreating(false);
                }}
            />
        );
    }

    return (
        <section>
            <h1>Trabalhos</h1>
            {submittedWorkId && <p>Trabalho {submittedWorkId} submetido para teste.</p>}
            <button type="button" onClick={() => setIsCreating(true)}>
                Testar criação de trabalho
            </button>
        </section>
    );
}
