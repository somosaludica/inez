import { redirect } from "next/navigation";

/** inez.somosaludica.com abre o painel (quem não entrou vai para /entrar pelo proxy). */
export default function Raiz() {
  redirect("/painel");
}
