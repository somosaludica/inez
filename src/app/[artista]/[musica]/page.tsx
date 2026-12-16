import type { Metadata, Viewport } from "next";
import { notFound } from "next/navigation";
import { linkPorSlug } from "@/lib/registro";
import { LOGOS, nomePlataforma, plataformasVisiveis, playlistValida, type ChavePlataforma } from "@/lib/plataformas";
import { AVISO_PIXEL, TEXTO_CONSENTIMENTO } from "@/lib/textos";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ artista: string; musica: string }> };

const limpo = (s: string) => s.toLowerCase().replace(/[^a-z0-9-]/g, "").slice(0, 80);

/** Preto ou creme, o que tiver mais contraste com a cor do painel. */
function corDoTexto(hex: string): string {
  const n = parseInt(hex.slice(1), 16);
  const lum = (0.299 * ((n >> 16) & 255) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255;
  return lum > 0.6 ? "#0b0b0b" : "#f6f1ea";
}

async function dados(params: Props["params"]) {
  const p = await params;
  return linkPorSlug(limpo(p.artista), limpo(p.musica));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const d = await dados(params);
  if (!d) return { title: "INEZ" };
  const titulo = [d.link.titulo, d.link.subtitulo || d.artista.nome].filter(Boolean).join(" — ");
  return {
    title: titulo,
    description: titulo,
    robots: { index: false },
    openGraph: { type: "music.song", title: titulo, images: d.link.capa_url ? [d.link.capa_url] : undefined },
    twitter: { card: d.link.capa_url ? "summary_large_image" : "summary" },
  };
}

export async function generateViewport({ params }: Props): Promise<Viewport> {
  const d = await dados(params);
  return { themeColor: d?.artista.cor_painel ?? "#111111", width: "device-width", initialScale: 1, viewportFit: "cover" };
}

function NomeOuLogo({ chave }: { chave: string }) {
  const logo = LOGOS[chave as ChavePlataforma];
  const nome = nomePlataforma(chave);
  if (!logo) return <>{nome}</>;
  const cls = `ines-logo${logo.mono ? " ines-logo--mono" : ""}${logo.selo ? " ines-logo--selo" : ""}`;
  return (
    <>
      <img className={`${cls}${logo.escuro ? " ines-logo--claro" : ""}`} src={logo.src} alt={nome} style={{ height: logo.altura }} />
      {logo.escuro ? <img className="ines-logo ines-logo--escuro" src={logo.escuro} alt="" aria-hidden="true" style={{ height: logo.altura }} /> : null}
    </>
  );
}

export default async function PaginaDoFa({ params }: Props) {
  const d = await dados(params);
  if (!d) notFound();
  const { link, artista } = d;
  const plataformas = plataformasVisiveis(link.plataformas);
  const playlist = artista.playlist_url && playlistValida(artista.playlist_url);
  const subtitulo = link.subtitulo || artista.nome;
  const config = {
    link: link.id,
    titulo: link.titulo,
    pixel: Boolean(artista.pixel_id),
    retorno: true,
  };
  const ir = (p: string, extra = "") => `/api/f/ir?l=${link.id}&p=${encodeURIComponent(p)}${extra}`;

  const formContato = (rotulo: string) => (
    <form className="ines-mail" data-ines-mail noValidate>
      <label className="ines-mail__field">
        <span className={rotulo ? "ines-mail__label" : "ines-visually-hidden"}>{rotulo || "seu e-mail"}</span>
        <input type="email" name="email" placeholder="seu e-mail" autoComplete="email" inputMode="email" required />
      </label>
      <label className="ines-check">
        <input type="checkbox" name="consent" value="1" />
        <span>
          {TEXTO_CONSENTIMENTO}.{" "}
          <a href="/privacidade" target="_blank" rel="noopener">
            política de privacidade
          </a>
        </span>
      </label>
      <input type="text" name="website" tabIndex={-1} autoComplete="off" className="ines-hp" aria-hidden="true" />
      <button type="submit" className="ines-mail__send">
        enviar <span className="ines-chev" aria-hidden="true">&gt;&gt;&gt;</span>
      </button>
      <p className="ines-mail__msg" role="status" aria-live="polite"></p>
    </form>
  );

  return (
    <>
      <link rel="stylesheet" href="/fa.css" />
      <link rel="preload" href="/fonts/poppins-latin-700-normal.woff2" as="font" type="font/woff2" crossOrigin="" />
      <style>{`:root{--panel:${artista.cor_painel};--accent:${artista.cor_destaque};--paper:${corDoTexto(artista.cor_painel)};--on-accent:${corDoTexto(artista.cor_destaque)};}`}</style>
      {artista.pixel_id ? (
        <script
          dangerouslySetInnerHTML={{
            __html: `!function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,document,'script','https://connect.facebook.net/en_US/fbevents.js');fbq('init',${JSON.stringify(artista.pixel_id)});`,
          }}
        />
      ) : null}
      <main className="ines" data-ines-main data-destaque={corDoTexto(artista.cor_destaque) === "#0b0b0b" ? "claro" : "escuro"}>
        <section className="ines-stage">
          {link.capa_url ? (
            <>
              <img className="ines-stage__bg" src={link.capa_url} alt="" aria-hidden="true" />
              <img className="ines-stage__cover" src={link.capa_url} alt={`Capa de ${link.titulo}`} width={1000} height={1000} fetchPriority="high" />
            </>
          ) : (
            <div className="ines-stage__word" aria-hidden="true">
              {link.titulo}
            </div>
          )}
        </section>

        <section className="ines-panel">
          <div className="ines-front">
            <header className="ines-head">
              <h1 className="ines-title">{link.titulo}</h1>
              <p className="ines-sub">{subtitulo}</p>
              {link.mensagem ? <p className="ines-msg">{link.mensagem}</p> : null}
            </header>

            {plataformas.length ? (
              <ul className="ines-list">
                {plataformas.map((p, i) => (
                  <li key={p.chave} style={{ ["--i" as string]: i }}>
                    <a className="ines-row" href={ir(p.chave)} rel="noopener" aria-label={`ouvir no ${nomePlataforma(p.chave)}`} data-ines-go data-platform={p.chave} data-label={nomePlataforma(p.chave)}>
                      <span className="ines-row__name">
                        <NomeOuLogo chave={p.chave} />
                      </span>
                      <span className="ines-row__cta">
                        ouvir <span className="ines-chev" aria-hidden="true">&gt;&gt;&gt;</span>
                      </span>
                    </a>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="ines-empty">em breve nas plataformas.</p>
            )}
          </div>

          <div className="ines-back" data-ines-back hidden>
            <p className="ines-eyebrow">
              <span className="ines-chev" aria-hidden="true">&gt;&gt;&gt;</span> <span data-ines-back-where>abrindo a música</span>
            </p>
            <h2 className="ines-title ines-title--back" tabIndex={-1}>
              valeu por ouvir.
            </h2>
            <p className="ines-sub">se curtiu, fica perto.</p>
            {playlist ? (
              <ul className="ines-list">
                <li>
                  <a className="ines-row" href={ir("playlist", "&a=playlist")} rel="noopener" data-ines-go data-ines-follow>
                    <span className="ines-row__name ines-row__name--text">seguir a playlist de {artista.nome}</span>
                    <span className="ines-row__cta">
                      <span className="ines-chev" aria-hidden="true">&gt;&gt;&gt;</span>
                    </span>
                  </a>
                </li>
              </ul>
            ) : null}
            {link.pede_contato ? formContato("me avisa do próximo") : null}
            <p className="ines-back__other">
              <button type="button" className="ines-linkbtn" data-ines-front>
                ouvir em outra plataforma
              </button>
            </p>
          </div>

          <footer className="ines-foot">
            {artista.pixel_id ? (
              <p className="ines-notice">
                {AVISO_PIXEL}{" "}
                <a href="/privacidade" target="_blank" rel="noopener">
                  política de privacidade
                </a>
              </p>
            ) : null}
            <p>INEZ powered by Lúdica</p>
          </footer>
        </section>
      </main>
      <script type="application/json" id="inez-config" dangerouslySetInnerHTML={{ __html: JSON.stringify(config).replace(/</g, "\\u003c") }} />
      <script src="/fa.js" defer />
    </>
  );
}
