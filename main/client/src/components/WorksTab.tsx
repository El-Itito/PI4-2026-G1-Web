import { useState } from "react";
import NewWork from "./NewWork";

export default function WorksTab() {
    const [isCreating, setIsCreating] = useState(true);
    const [submittedWorkId, setSubmittedWorkId] = useState<string | null>(null);

    if (isCreating) {
        return (
            <NewWork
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
