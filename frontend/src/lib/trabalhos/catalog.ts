import type { Role } from "./types";

/** Catálogos locais (mais tarde virão da API). Os clientes vivem na store. */
export const clientTypes = ["Clínica", "Consultório", "Dentista independente", "Outra entidade"];

export const workTypes = ["Coroa", "Goteira", "Faceta", "Ponte", "Prótese acrílica", "Provisório"];
export const materials = ["Zircónia multicamada", "Dissilicato de lítio", "PMMA", "Resina acrílica", "Cerâmica"];
export const colors = ["VITA A1", "VITA A2", "VITA A3", "Transparente"];
export const laboratoryUsers = ["Marta Silva", "Rui Costa", "Ana Lopes", "Miguel Santos", "Joana Ferreira"];
export const fileCategories = ["Ficheiro STL", "Fotografia clínica", "Prescrição", "Ficheiro de produção", "Outro documento"];

export const sessionUsers: Record<Role, string> = {
  Administrador: "Marta Silva",
  Colaborador: "Rui Costa",
  Cliente: "Clínica Exemplo",
};
