import { useEffect, useState } from "react";
import NewWork, { type SubmittedWorkSummary } from "./NewWork";
import Orders, { type Order, type Role } from "./Orders";
import type { ToothRecord } from "./Odontogram";
import type { SearchableOption } from "./SearchableSelect";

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

function mapAccountTypeToRole(accountType: unknown): Role {
  if (typeof accountType !== "string") return "Admin";
  const normalized = accountType.trim().toLowerCase();
  if (normalized === "client" || normalized === "cliente") return "Cliente";
  if (normalized === "worker" || normalized === "colaborador") return "Colaborador";
  return "Admin";
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function parseCatalog(data: unknown, catalogName: "materials" | "colors"): SearchableOption[] {
    if (!Array.isArray(data)) {
        throw new Error(`${catalogName} response must be an array.`);
    }

    return data.map((item, index) => {
        if (!isRecord(item)) {
            throw new Error(`${catalogName} response contains an invalid entry at index ${index}.`);
    }

    const name =
      item.name ??
      item[`${catalogName.slice(0, -1)}Name`] ??
      item[`${catalogName.slice(0, -1)}_name`];
    if (typeof name !== "string" || !name.trim()) {
      throw new Error(`${catalogName} response contains an invalid entry at index ${index}.`);
    }

        const singularName = catalogName === "materials" ? "material" : "color";
        const name = item.name ?? item[`${singularName}Name`] ?? item[`${singularName}_name`];
        const id = item.id ?? item[`${singularName}Id`] ?? item[`${singularName}_id`];
        const validId = (typeof id === "number" && Number.isFinite(id)) ||
            (typeof id === "string" && id.trim() !== "");
        if (typeof name !== "string" || !name.trim() || !validId) {
            throw new Error(`${catalogName} response contains an invalid entry at index ${index}.`);
        }

        return { id, name: name.trim() };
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
    const validId =
      (typeof workTypeId === "number" && Number.isFinite(workTypeId)) ||
      (typeof workTypeId === "string" && workTypeId.trim() !== "");

    if (!validId || typeof item.name !== "string" || typeof item.description !== "string") {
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
    const [isCreating, setIsCreating] = useState(false);
    const [submittedWorkId, setSubmittedWorkId] = useState<string | null>(null);
    const [submittedWorks, setSubmittedWorks] = useState<SubmittedWorkSummary[]>([]);
    const [successToast, setSuccessToast] = useState("");
    const [orders, setOrders] = useState<Order[]>([]);
    const [search, setSearch] = useState("");
    const [statusFilter, setStatusFilter] = useState("Todos os estados");
    const [catalogs, setCatalogs] = useState<{
        workTypes: WorkType[];
        teeth: ToothRecord[];
        materials: SearchableOption[];
        colors: SearchableOption[];
    } | null>(null);

  useEffect(() => {
    const controller = new AbortController();

    async function loadData() {
      setLoadError("");

      try {
        const [
          ordersResponse,
          workTypesResponse,
          teethResponse,
          materialsResponse,
          colorsResponse,
        ] = await Promise.all([
          fetch("/backoffice/api/orders/", { signal: controller.signal }),
          fetch("/backoffice/api/work-types/", { signal: controller.signal }),
          fetch("/backoffice/api/teeth/", { signal: controller.signal }),
          fetch("/backoffice/api/materials/", { signal: controller.signal }),
          fetch("/backoffice/api/colors/", { signal: controller.signal }),
        ]);

        if (!ordersResponse.ok) throw new Error(`Orders request failed (${ordersResponse.status}).`);
        if (!workTypesResponse.ok) throw new Error(`Work types request failed (${workTypesResponse.status}).`);
        if (!teethResponse.ok) throw new Error(`Teeth request failed (${teethResponse.status}).`);
        if (!materialsResponse.ok) throw new Error(`Materials request failed (${materialsResponse.status}).`);
        if (!colorsResponse.ok) throw new Error(`Colors request failed (${colorsResponse.status}).`);

        const [ordersData, workTypesData, teethData, materialsData, colorsData]: [
          unknown,
          unknown,
          unknown,
          unknown,
          unknown,
        ] = await Promise.all([
          ordersResponse.json(),
          workTypesResponse.json(),
          teethResponse.json(),
          materialsResponse.json(),
          colorsResponse.json(),
        ]);

        setOrders(Array.isArray(ordersData) ? (ordersData as Order[]) : []);
        setCatalogs({
          workTypes: parseWorkTypes(workTypesData),
          teeth: parseTeeth(teethData),
          materials: parseCatalog(materialsData, "materials"),
          colors: parseCatalog(colorsData, "colors"),
        });
      } catch (error) {
        if (!controller.signal.aborted) {
          setLoadError("Não foi possível carregar os trabalhos e catálogos.");
          console.error("WorksTab load failed:", error);
        }
      }
    }

    void loadData();
    return () => controller.abort();
  }, [retryCount]);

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
        materials={catalogs.materials}
        colors={catalogs.colors}
        onCancel={() => setIsCreating(false)}
        onSubmit={(workOrderId, createdWorks) => {
          setSubmittedWorkId(workOrderId);
          setSubmittedWorks(createdWorks);
          setSuccessToast(`Encomenda ${workOrderId} e ${createdWorks.length} trabalho(s) criados com sucesso.`);
          setIsCreating(false);
        }}
      />
    );
  }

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
    return <p role="status">A carregar trabalhos…</p>;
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
        onSubmit={() => {
          setIsCreating(false);
          setRetryCount((count) => count + 1); // Re-fetch orders after creation
        }}
      />
    );
  }

  return (
    <Orders
      role={mapAccountTypeToRole(accountType)}
      currentUserId={userId}
      orders={orders}
      search={search}
      setSearch={setSearch}
      statusFilter={statusFilter}
      setStatusFilter={setStatusFilter}
      onOpen={(id) => {
        console.log("Abrir detalhe do pedido:", id);
      }}
      onCreate={() => setIsCreating(true)}
    />
  );
}