interface DashboardProps {
    accountType: unknown;
}

export default function Dashboard({ accountType }: DashboardProps) {
    switch (accountType) {
        case "admin":
            return <h1>Painel de administração</h1>;
        case "worker":
            return <h1>Painel de colaborador</h1>;
        case "client":
            return <h1>Área do cliente</h1>;
        default:
            return <p>Tipo de conta não reconhecido.</p>;
    }
}
