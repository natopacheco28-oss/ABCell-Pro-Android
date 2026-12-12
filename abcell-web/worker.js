export default {
  async fetch(request) {
    const url = new URL(request.url);
    const path = url.pathname;

    const css = `
      *{box-sizing:border-box} body{margin:0;font-family:system-ui,-apple-system,Segoe UI,Roboto,Arial,sans-serif;background:#0E1621;color:#E8EEF4;line-height:1.6}
      .wrap{max-width:760px;margin:0 auto;padding:32px 20px 64px}
      h1{font-size:28px;margin:8px 0 4px} h2{font-size:19px;margin:28px 0 8px;color:#7DD3C0}
      p,li{color:#C7D2DE} a{color:#7DD3C0} .sub{color:#93A4B5;margin-top:0}
      .card{background:#162231;border:1px solid #22344A;border-radius:12px;padding:18px 20px;margin-top:20px}
      .btn{display:inline-block;background:#0E9F8A;color:#fff;text-decoration:none;padding:10px 18px;border-radius:8px;font-weight:600;margin-top:6px}
      ul{padding-left:20px} .foot{margin-top:40px;font-size:13px;color:#7C8DA0;border-top:1px solid #22344A;padding-top:16px}
    `;

    const home = `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>ABCell Móvil — Taller de celulares</title><style>${css}</style></head><body><div class="wrap">
<h1>ABCell Móvil</h1><p class="sub">Aplicación Android para talleres de reparación de celulares.</p>
<div class="card"><p>ABCell Móvil ayuda a llevar el trabajo del taller desde el teléfono: órdenes de servicio, clientes, inventario, caja y notas del día.</p>
<p>La información se guarda primero en el teléfono. De forma opcional, el usuario puede activar una copia de seguridad en su propia cuenta de Google Drive. La copia se guarda en una carpeta privada de la aplicación dentro de su Drive. Solo la ve el dueño de la cuenta.</p>
<h2>Qué hace la aplicación</h2><ul>
<li>Crear y seguir órdenes de reparación.</li>
<li>Guardar clientes e inventario del taller.</li>
<li>Imprimir tickets en impresoras Bluetooth de 58 mm y 80 mm.</li>
<li>Hacer copia de seguridad y restaurarla cuando el usuario lo pide.</li></ul>
<p><a class="btn" href="/privacidad.html">Ver política de privacidad</a></p></div>
<p class="foot">ABCell Móvil · La copia de Drive usa la cuenta de Google de cada usuario. El desarrollador no recibe esa copia.</p>
</div></body></html>`;

    const privacy = `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Política de privacidad — ABCell Móvil</title><style>${css}</style></head><body><div class="wrap">
<h1>Política de privacidad</h1><p class="sub">ABCell Móvil · Última actualización: diciembre de 2026</p>
<div class="card">
<h2>1. Qué datos guarda la aplicación</h2>
<p>ABCell Móvil guarda en el teléfono los datos del taller que el usuario carga: órdenes de servicio, nombres y teléfonos de clientes, inventario, movimientos de caja y notas. Estos datos permanecen en el teléfono mientras el usuario no active la copia en la nube.</p>
<h2>2. Copia en Google Drive (opcional)</h2>
<p>Si el usuario activa la copia en Google Drive, la aplicación pide acceso solo a la carpeta privada de la aplicación en Drive (<em>appDataFolder</em>). Esta carpeta no es visible en el Drive normal del usuario y no da acceso a sus otros archivos.</p>
<p>La copia contiene los datos del taller descritos arriba, en un solo archivo de respaldo. La copia se guarda en la cuenta de Google del propio usuario. El desarrollador de ABCell Móvil no recibe, no ve y no almacena esa copia.</p>
<h2>3. Para qué se usa el acceso a Drive</h2>
<ul><li>Guardar la copia de seguridad automática o manual.</li>
<li>Descargar la última copia solo cuando el usuario pide restaurarla.</li></ul>
<p>El acceso a Drive no se usa para publicidad, análisis ni para compartir datos con terceros.</p>
<h2>4. Compartir datos</h2>
<p>ABCell Móvil no vende datos ni los comparte con terceros. Los datos salen del teléfono solo cuando el usuario comparte un ticket o activa la copia en su propio Drive.</p>
<h2>5. Conservación y borrado</h2>
<p>La aplicación guarda hasta 3 copias en la carpeta privada de Drive y borra las más antiguas. El usuario puede vincular o desvincular su cuenta en cualquier momento desde Configuración. Al desvincular, la aplicación borra el acceso en el teléfono. El usuario puede borrar la copia en cualquier momento desde su cuenta de Google.</p>
<h2>6. Contacto</h2>
<p>Para preguntas sobre esta política, escriba al correo de asistencia indicado en la pantalla de acceso de Google de la aplicación.</p>
<p><a href="/">Volver a la página principal</a></p>
</div><p class="foot">ABCell Móvil</p></div></body></html>`;

    if (path === "/privacidad.html" || path === "/privacidad" || path === "/privacy.html") {
      return new Response(privacy, { headers: { "content-type": "text/html; charset=utf-8" } });
    }
    if (path === "/" || path === "/index.html" || path === "") {
      return new Response(home, { headers: { "content-type": "text/html; charset=utf-8" } });
    }
    return new Response(home, { status: 404, headers: { "content-type": "text/html; charset=utf-8" } });
  }
};
