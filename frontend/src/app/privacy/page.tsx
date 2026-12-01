import { Metadata } from 'next';
import ModernNavbar from '@/components/portal/PortalNavbar';
import Link from 'next/link';

export const metadata: Metadata = {
  title: 'Política de Privacidad',
  description: 'Conoce qué datos procesa NEXUS News, para qué se utilizan y cómo se protegen al navegar, crear una cuenta o utilizar las funciones del sitio.',
  alternates: { canonical: '/privacy' },
};

export default function PrivacyPolicy() {
  return (
    <>
      <ModernNavbar />
      <main className="min-h-screen bg-white pt-20">
        <div className="max-w-4xl mx-auto px-4 py-8">
          <h1 className="text-3xl font-bold text-neutral-900 mb-2">
            Política de Privacidad
          </h1>
          <p className="text-neutral-500 mb-4">Última actualización: 30 de noviembre de 2026</p>
          <p className="mb-8 rounded-xl bg-neutral-50 p-4 text-neutral-700">
            El tratamiento de tus datos personales se rige por nuestra{' '}
            <Link href="/tratamiento-de-datos" className="font-semibold text-neutral-900 underline">Política de Tratamiento de Datos Personales</Link>{' '}
            (Ley 1581 de 2012), donde están el responsable, las finalidades, tus derechos y cómo ejercerlos. Este resumen no la reemplaza.
          </p>

          <div className="space-y-6 text-neutral-700 leading-relaxed">
            <section>
              <h2 className="text-xl font-semibold text-red-600 mb-3">1. Quiénes somos</h2>
              <p className="mb-2">
                Nexus News es una plataforma de creación de contenido de noticias deportivas. 
                Operamos desde Puerto Colombia, Atlántico, Colombia.
              </p>
              <p>
                <strong className="text-neutral-900">Contacto:</strong><br />
                Email: danibustillo97@gmail.com<br />
                Teléfono: +57 300 647 6527<br />
                Dirección: Cra 13 # 10-25, Puerto Colombia, Atlántico, Colombia
              </p>
            </section>

            <section>
              <h2 className="text-xl font-semibold text-red-600 mb-3">2. Información que recopilamos</h2>
              <ul className="list-disc pl-5 space-y-2">
                <li>Cuenta de lector (NEXUS FAN ID): correo electrónico, nombre de usuario, nombre visible y equipo favorito opcionales, avatar elegido entre los disponibles, participación y autorizaciones.</li>
                <li>Información de TikTok: open_id, nombre de usuario, avatar público y tokens de acceso (solo si conectas tu cuenta).</li>
                <li>Contenido que creas: videos, imágenes, textos.</li>
                <li>Datos técnicos: dirección IP, navegador, cookies esenciales.</li>
              </ul>
            </section>

            <section>
              <h2 className="text-xl font-semibold text-red-600 mb-3">3. Integración con TikTok</h2>
              <p className="mb-2">
                Cuando conectas tu cuenta de TikTok:
              </p>
              <ul className="list-disc pl-5 space-y-2">
                <li>Solo solicitamos permisos mínimos: video.upload y user.info.basic.</li>
                <li>No accedemos a tu contraseña. Usamos OAuth 2.0 seguro.</li>
                <li>Los tokens expiran y puedes revocarlos desde TikTok.</li>
                <li>Solo publicamos contenido con tu autorización explícita.</li>
              </ul>
            </section>

            <section>
              <h2 className="text-xl font-semibold text-red-600 mb-3">4. Tus derechos</h2>
              <ul className="list-disc pl-5 space-y-2">
                <li>Acceder a tus datos personales.</li>
                <li>Corregir información inexacta.</li>
                <li>Solicitar eliminación de tu cuenta (puedes hacerlo tú mismo desde <Link href="/cuenta" className="underline">Mi FAN ID</Link>).</li>
                <li>Revocar tu autorización y presentar consultas o reclamos con el <Link href="/tratamiento-de-datos#s6" className="underline">formulario de habeas data</Link>.</li>
                <li>Desconectar integración con TikTok.</li>
              </ul>
            </section>

            <section>
              <h2 className="text-xl font-semibold text-red-600 mb-3">5. Contacto</h2>
              <p>
                Para preguntas sobre privacidad:<br />
                danibustillo97@gmail.com | +57 300 647 6527
              </p>
            </section>

            <div className="border-t border-neutral-200 pt-6 mt-8 text-sm text-neutral-500">
              <p>
                El tratamiento de datos personales en Colombia se rige por la Ley 1581 de 2012 y el Decreto 1377 de 2013; consulta la{' '}
                <Link href="/tratamiento-de-datos" className="underline">Política de Tratamiento de Datos Personales</Link>.
              </p>
            </div>
          </div>
        </div>

        {/* Footer */}
        <footer className="border-t border-neutral-200 mt-8 py-3">
          <div className="flex justify-center space-x-4 text-xs text-neutral-500">
            <Link href="/" className="hover:text-red-600 transition">Inicio</Link>
            <Link href="/privacy" className="text-red-600">Privacidad</Link>
            <Link href="/terms" className="hover:text-red-600 transition">Términos</Link>
            <Link href="/tratamiento-de-datos" className="hover:text-red-600 transition">Tratamiento de datos</Link>
          </div>
        </footer>
      </main>
    </>
  );
}
