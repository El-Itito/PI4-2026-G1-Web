import { Navigate, Route, Routes, useParams } from "react-router-dom";
import AppLayout from "@/components/AppLayout";
import Clientes from "@/pages/clientes/Clientes";
import Colaboradores from "@/pages/colaboradores/Colaboradores";
import Dashboard from "@/pages/dashboard/Dashboard";
import Login from "@/pages/login/Login";
import Materiais from "@/pages/materiais/Materiais";
import TrabalhoDetalhe from "@/pages/trabalhos/TrabalhoDetalhe";
import TrabalhoForm from "@/pages/trabalhos/TrabalhoForm";
import Trabalhos from "@/pages/trabalhos/Trabalhos";

function Detalhe() {
  const { id } = useParams();
  return <TrabalhoDetalhe key={id} id={id} />;
}

function Editar() {
  const { id } = useParams();
  return <TrabalhoForm key={id} orderId={id} />;
}

export default function App() {
  return (
    <AppLayout>
      <Routes>
        <Route path="/" element={<Dashboard />} />
        <Route path="/login" element={<Login />} />
        <Route path="/trabalhos" element={<Trabalhos />} />
        <Route path="/trabalhos/novo" element={<TrabalhoForm />} />
        <Route path="/trabalhos/:id" element={<Detalhe />} />
        <Route path="/trabalhos/:id/editar" element={<Editar />} />
        <Route path="/clientes" element={<Clientes />} />
        <Route path="/colaboradores" element={<Colaboradores />} />
        <Route path="/materiais" element={<Materiais />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </AppLayout>
  );
}
