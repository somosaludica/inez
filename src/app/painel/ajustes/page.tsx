import { sessaoComArtista, PODE } from "@/lib/sessao";
import { adminClient } from "@/lib/supabase/admin";
import { dataHora } from "@/lib/formato";
import { testeValido, TESTE_VALE_MS } from "@/lib/meta";
import { Formulario } from "@/components/Formulario";
import { mudarFiltro, salvarArtista, salvarMeta, testarMeta } from "./acoes";

export const metadata = { title: "Ajustes" };

export default async function Ajustes() {
  const s = await sessaoComArtista();
  const a = s.atual;
  const pode = PODE.operar(s.papel);
  const { data: hist } = await s.supabase.from("filtro_historico").select("ligado, em").eq("artista_id", a.id).order("em", { ascending: false }).limit(5);
  // Só mostra SE existe token, nunca o valor.
  const seg = pode ? (await adminClient().from("artistas_segredos").select("capi_token, capi_codigo_teste, atualizado_em").eq("artista_id", a.id).maybeSingle()).data : null;

  return (
    <>
      <h1 className="titulo-pagina">Ajustes de {a.nome}</h1>
      <p className="sub-pagina">
        {pode ? "Página do fã, pixel do Meta e filtro de robôs." : "Só a equipe da Lúdica muda estes ajustes. Fale com eles se algo estiver errado."}
      </p>

      <div className="linha">
        <section className="cartao vidro" style={{ flex: "1 1 100%" }}>
          <div className="cabeca">
            <h2>
              Artista e página do fã
              <small>nome, como a INEZ te chama, playlist da tela de volta e cores da página</small>
            </h2>
          </div>
          <fieldset disabled={!pode} style={{ border: 0, padding: 0, margin: 0 }}>
            <Formulario acao={salvarArtista} botao="salvar">
              <div className="grade">
                <label className="campo">
                  <span>Nome artístico</span>
                  <input name="nome" defaultValue={a.nome} required maxLength={80} />
                </label>
                <label className="campo">
                  <span>Como a INEZ chama no painel</span>
                  <input name="chamar_como" defaultValue={a.chamar_como} maxLength={40} placeholder={a.nome} />
                </label>
                <label className="campo">
                  <span>Pronome</span>
                  <select name="pronome" defaultValue={a.pronome}>
                    <option value="ela">ela</option>
                    <option value="ele">ele</option>
                    <option value="elu">elu</option>
                  </select>
                </label>
                <label className="campo">
                  <span>Playlist do artista</span>
                  <input name="playlist_url" defaultValue={a.playlist_url ?? ""} inputMode="url" placeholder="https://open.spotify.com/playlist/…" />
                </label>
                <label className="campo">
                  <span>Foto (endereço https)</span>
                  <input name="imagem_url" defaultValue={a.imagem_url ?? ""} inputMode="url" />
                </label>
                <label className="campo">
                  <span>Cor do painel da página</span>
                  <input type="color" name="cor_painel" defaultValue={a.cor_painel} />
                </label>
                <label className="campo">
                  <span>Cor de destaque</span>
                  <input type="color" name="cor_destaque" defaultValue={a.cor_destaque} />
                </label>
              </div>
            </Formulario>
          </fieldset>
        </section>
      </div>

      {pode ? (
        <div className="linha">
          <section className="cartao vidro" style={{ flex: "2 1 420px" }}>
            <div className="cabeca">
              <h2>
                Pixel e API de Conversões
                <small>cada artista tem o seu pixel. O token é guardado só no servidor e nunca aparece de novo.</small>
              </h2>
              <span className={`chip ${a.pixel_id && seg?.capi_token ? "chip--ok" : ""}`}>{a.pixel_id && seg?.capi_token ? "conectado" : "incompleto"}</span>
            </div>
            <Formulario acao={salvarMeta} botao="salvar">
              <div className="grade">
                <label className="campo">
                  <span>ID do pixel (conjunto de dados)</span>
                  <input name="pixel_id" defaultValue={a.pixel_id ?? ""} inputMode="numeric" pattern="[0-9]{6,20}" />
                </label>
                <label className="campo">
                  <span>Código de teste (opcional)</span>
                  <input name="capi_codigo_teste" defaultValue={seg?.capi_codigo_teste ?? ""} placeholder="TEST12345" />
                  <small>
                    {seg?.capi_codigo_teste
                      ? testeValido(seg)
                        ? `Em teste até ${dataHora(new Date(new Date(seg.atualizado_em).getTime() + TESTE_VALE_MS).toISOString())}: até lá os eventos vão só para Eventos de teste.`
                        : "Este código já venceu (vale 2 horas): os eventos estão contando para as campanhas. Salve de novo para testar por mais 2 horas."
                      : "Com código, os eventos vão só para Eventos de teste por 2 horas. Depois voltam a contar sozinhos."}
                  </small>
                </label>
              </div>
              <label className="campo">
                <span>Token da API de Conversões {seg?.capi_token ? `(guardado em ${dataHora(seg.atualizado_em)})` : ""}</span>
                <input name="capi_token" type="password" autoComplete="off" placeholder={seg?.capi_token ? "deixe vazio para manter o atual" : "cole o token gerado no Gerenciador de Eventos"} />
              </label>
              {seg?.capi_token ? (
                <label className="troca">
                  <input type="checkbox" name="apagar_token" value="1" />
                  <span>Apagar o token guardado</span>
                </label>
              ) : null}
            </Formulario>
          </section>
          <section className="cartao vidro">
            <div className="cabeca">
              <h2>
                Testar a conexão
                <small>manda um PageView de teste e mostra a resposta do Meta</small>
              </h2>
            </div>
            <Formulario acao={testarMeta} botao="testar agora" classe="pilula">
              {null}
            </Formulario>
          </section>
        </div>
      ) : null}

      <div className="linha" id="filtro">
        <section className="cartao vidro" style={{ flex: "1 1 100%" }}>
          <div className="cabeca">
            <h2>
              Filtro de robôs
              <small>
                Ligado: só conta (e só vai para o Meta) quem é gente: pré-visualização de app, robô declarado, quem abre e sai sem interagir e repetição ficam de fora.
                Desligado: tudo conta, e o motivo fica anotado para comparar depois. A equipe nunca conta.
              </small>
            </h2>
            <span className={`chip ${a.filtro_ligado ? "chip--ok" : "chip--quente"}`}>{a.filtro_ligado ? "ligado" : "desligado"}</span>
          </div>
          {pode ? (
            <Formulario acao={mudarFiltro} botao={a.filtro_ligado ? "desligar o filtro" : "ligar o filtro"} classe="pilula">
              <input type="hidden" name="ligar" value={a.filtro_ligado ? "0" : "1"} />
            </Formulario>
          ) : null}
          {hist?.length ? (
            <p className="rotulo" style={{ marginTop: 16 }}>
              Últimas mudanças: {hist.map((h) => `${h.ligado ? "ligado" : "desligado"} em ${dataHora(h.em)}`).join(" · ")}
            </p>
          ) : null}
        </section>
      </div>
    </>
  );
}
