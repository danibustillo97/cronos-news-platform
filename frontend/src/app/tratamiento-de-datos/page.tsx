import type { Metadata } from "next";
import Link from "next/link";
import ModernNavbar from "@/components/portal/PortalNavbar";
import { DATA_CONTROLLER, POLICY_EFFECTIVE, POLICY_VERSION, PURPOSES, type PurposeId } from "@/lib/dataPolicy";
import DataRequestForm from "./DataRequestForm";

export const metadata: Metadata = {
  title: "Política de Tratamiento de Datos Personales",
  description: "Cómo NEXUS News recolecta, usa, protege y suprime tus datos personales conforme a la Ley 1581 de 2012, y cómo ejercer tus derechos de habeas data.",
  alternates: { canonical: "/tratamiento-de-datos" },
};

function Section({ n, title, children }: { n: number; title: string; children: React.ReactNode }) {
  return (
    <section id={`s${n}`} className="scroll-mt-24">
      <h2 className="mb-3 flex items-baseline gap-3 text-xl font-black text-neutral-900">
        <span className="text-sm font-black text-yellow-500">{String(n).padStart(2, "0")}</span>{title}
      </h2>
      <div className="space-y-3">{children}</div>
    </section>
  );
}

export default function DataPolicyPage() {
  const c = DATA_CONTROLLER;
  return (
    <>
      <ModernNavbar />
      <main className="min-h-screen bg-white pt-20">
        <article className="mx-auto max-w-3xl px-4 py-10 text-[15px] leading-relaxed text-neutral-700">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-yellow-500">Habeas data · Ley 1581 de 2012</p>
          <h1 className="mt-2 text-3xl font-black leading-tight text-neutral-900 md:text-4xl">Política de Tratamiento de Datos Personales</h1>
          <p className="mt-3 text-sm text-neutral-500">Versión {POLICY_VERSION} · Vigente desde el {POLICY_EFFECTIVE}</p>

          <div className="mt-8 space-y-10">
            <Section n={1} title="Responsable del tratamiento">
              <p>
                El responsable del tratamiento de tus datos personales es <strong className="text-neutral-900">{c.name}</strong>, titular del medio digital {c.brand}, con domicilio en {c.city}.
              </p>
              <ul className="space-y-1 rounded-xl bg-neutral-50 p-4 text-sm">
                <li><strong className="text-neutral-900">Dirección:</strong> {c.address}</li>
                <li><strong className="text-neutral-900">Correo:</strong> <a className="underline" href={`mailto:${c.email}`}>{c.email}</a></li>
                <li><strong className="text-neutral-900">Teléfono:</strong> {c.phone}</li>
              </ul>
              <p>
                Esta política se rige por la Ley Estatutaria 1581 de 2012, el Decreto 1377 de 2013 (compilado en el Decreto Único 1074 de 2015) y las demás normas que los modifiquen o complementen.
              </p>
            </Section>

            <Section n={2} title="Qué datos tratamos">
              <p><strong className="text-neutral-900">Si lees NEXUS sin cuenta:</strong> no te pedimos datos personales. Para medir audiencia y evitar abusos usamos un identificador aleatorio de sesión, la página visitada, el tipo de dispositivo, el país o región aproximados y la página de origen. Los votos, reacciones y comentarios anónimos se asocian a un identificador del navegador que guardamos cifrado (hash), nunca en claro.</p>
              <p><strong className="text-neutral-900">Si creas tu NEXUS FAN ID:</strong> tu correo electrónico, nombre de usuario, nombre visible (opcional), el avatar que elijas entre los disponibles (no pedimos fotos), tu equipo favorito (opcional), tu historial de participación, insignias, puntos NXP y canjes, y el registro de las autorizaciones que nos das. Para prevenir fraude guardamos un resumen cifrado (hash) de la dirección IP y el tipo de navegador; nunca la IP en claro.</p>
              <p><strong className="text-neutral-900">Si inicias sesión con Google:</strong> recibimos de Google tu correo y el identificador de tu cuenta, con tu autorización. No recibimos tu contraseña.</p>
              <p><strong className="text-neutral-900">No tratamos datos sensibles</strong> (origen racial o étnico, orientación política, convicciones religiosas, salud, vida sexual, datos biométricos) ni datos de niños, niñas o adolescentes: NEXUS FAN ID es solo para mayores de 18 años. Si detectamos una cuenta de un menor, la eliminaremos.</p>
            </Section>

            <Section n={3} title="Para qué los usamos (finalidades)">
              <ul className="space-y-3">
                {(Object.keys(PURPOSES) as PurposeId[]).map((id) => (
                  <li key={id} className="rounded-xl border border-neutral-200 p-4">
                    <p className="font-bold text-neutral-900">{PURPOSES[id].title} {PURPOSES[id].required ? <span className="ml-1 rounded bg-neutral-900 px-1.5 py-0.5 text-[10px] font-bold uppercase text-white">necesaria para la cuenta</span> : <span className="ml-1 rounded bg-yellow-100 px-1.5 py-0.5 text-[10px] font-bold uppercase text-yellow-800">opcional</span>}</p>
                    <p className="mt-1 text-sm">{PURPOSES[id].text}</p>
                  </li>
                ))}
              </ul>
              <p>No vendemos tus datos. Los puntos NXP no son dinero, no se compran, no se cambian por efectivo y no se usan para apuestas.</p>
            </Section>

            <Section n={4} title="Tu autorización">
              <p>
                Antes de crear tu FAN ID te pedimos una autorización previa, expresa e informada, marcando las casillas correspondientes. Las finalidades opcionales son independientes: puedes aceptarlas o no sin que eso afecte tu cuenta. Guardamos prueba de cada autorización (versión de la política, finalidades, fecha y hora) y puedes cambiar las opcionales en cualquier momento desde <Link className="underline" href="/cuenta">tu cuenta</Link>.
              </p>
            </Section>

            <Section n={5} title="Tus derechos como titular">
              <p>De acuerdo con el artículo 8 de la Ley 1581 de 2012, tienes derecho a:</p>
              <ul className="list-disc space-y-1 pl-5">
                <li>Conocer, actualizar y rectificar tus datos personales.</li>
                <li>Solicitar prueba de la autorización que nos otorgaste.</li>
                <li>Ser informado, previa solicitud, del uso que les hemos dado.</li>
                <li>Presentar quejas ante la Superintendencia de Industria y Comercio (SIC), una vez agotado el trámite de consulta o reclamo ante nosotros.</li>
                <li>Revocar la autorización y solicitar la supresión de tus datos, salvo que exista un deber legal o contractual de conservarlos.</li>
                <li>Acceder gratuitamente a tus datos personales.</li>
              </ul>
              <p>Desde <Link className="underline" href="/cuenta">tu cuenta</Link> puedes descargar todos tus datos, editarlos, cambiar tus autorizaciones opcionales o eliminar tu cuenta de inmediato.</p>
            </Section>

            <Section n={6} title="Cómo ejercerlos: consultas y reclamos">
              <p>El área responsable de atender tus peticiones, consultas y reclamos es el responsable del tratamiento, en el correo <a className="underline" href={`mailto:${c.email}`}>{c.email}</a> o con el formulario de esta página.</p>
              <ul className="list-disc space-y-1 pl-5">
                <li><strong className="text-neutral-900">Consultas:</strong> respondemos en máximo 10 días hábiles desde su recibo. Si no es posible, te informaremos el motivo y la nueva fecha, que no superará 5 días hábiles adicionales.</li>
                <li><strong className="text-neutral-900">Reclamos</strong> (corrección, actualización, supresión o incumplimiento): respondemos en máximo 15 días hábiles, prorrogables hasta 8 días hábiles más, informándote el motivo. Si el reclamo está incompleto te pediremos completarlo dentro de los 5 días siguientes; si pasan 2 meses sin que lo completes, entenderemos que desististe.</li>
                <li>Mientras tramitamos un reclamo, marcaremos los datos involucrados con la leyenda «reclamo en trámite».</li>
                <li>Para identificarte te pediremos responder desde el correo asociado a tu cuenta.</li>
              </ul>
              <DataRequestForm />
            </Section>

            <Section n={7} title="Encargados y transferencia internacional">
              <p>
                Para operar NEXUS usamos proveedores que tratan datos por nuestra cuenta como encargados: Supabase (base de datos y autenticación) y Vercel (alojamiento del sitio); si inicias sesión con Google, Google actúa como proveedor de identidad. Sus servidores pueden estar ubicados fuera de Colombia (por ejemplo, en Estados Unidos). Al autorizar el tratamiento aceptas esta transmisión internacional, que se limita a las finalidades descritas y se realiza con proveedores que aplican medidas de seguridad y confidencialidad.
              </p>
            </Section>

            <Section n={8} title="Seguridad">
              <p>
                Los datos viajan cifrados (HTTPS). Las tablas con datos de lectores solo son accesibles desde nuestro servidor, nunca directamente desde el navegador; cada operación verifica tu sesión. No usamos contraseñas: inicias sesión con un enlace enviado a tu correo o con Google. Guardamos resúmenes cifrados en lugar de direcciones IP.
              </p>
            </Section>

            <Section n={9} title="Cookies y almacenamiento local">
              <p>
                Usamos almacenamiento del navegador para mantener tu sesión y tus preferencias, y analítica propia de audiencia. Si están activos, los servicios publicitarios y de medición de Google (AdSense, Analytics) pueden usar sus propias cookies. Más detalles en la <Link className="underline" href="/cookies">política de cookies</Link>.
              </p>
            </Section>

            <Section n={10} title="Vigencia">
              <p>
                Esta política rige desde el {POLICY_EFFECTIVE}. Tus datos se conservan mientras tengas tu cuenta y sean necesarios para las finalidades descritas; al eliminar tu cuenta se suprimen, salvo lo que la ley obligue a conservar. Las solicitudes de habeas data se conservan con el correo de contacto el tiempo necesario para demostrar su atención. Si cambiamos esta política de forma sustancial te avisaremos y te pediremos una nueva autorización.
              </p>
            </Section>
          </div>

          <footer className="mt-12 flex flex-wrap gap-4 border-t border-neutral-200 pt-6 text-xs text-neutral-500">
            <Link href="/" className="hover:text-neutral-900">Inicio</Link>
            <Link href="/privacy" className="hover:text-neutral-900">Privacidad</Link>
            <Link href="/terms" className="hover:text-neutral-900">Términos</Link>
            <Link href="/cookies" className="hover:text-neutral-900">Cookies</Link>
            <Link href="/cuenta" className="hover:text-neutral-900">Mi FAN ID</Link>
          </footer>
        </article>
      </main>
    </>
  );
}
