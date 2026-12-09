// Arcana Manager · animación de la partida. Solo DIBUJA el resultado que ya calculó el servidor;
// no decide nada ni envía datos (RNF-04).
(function () {
  const lienzo = document.getElementById('mapa');
  if (!lienzo) return;
  const c = lienzo.getContext('2d');
  const datos = JSON.parse(lienzo.dataset.partida || '[]');
  const ganador = lienzo.dataset.ganador;
  const W = lienzo.width, H = lienzo.height;
  const base = { azul: [40, H - 40], rojo: [W - 40, 40] };
  // tres líneas: superior, central e inferior, más la jungla
  const lineas = [
    [[40, H - 40], [40, 40], [W - 40, 40]],
    [[40, H - 40], [W - 40, 40]],
    [[40, H - 40], [W - 40, H - 40], [W - 40, 40]],
  ];
  const punto = (ruta, t) => {
    if (ruta.length === 2) return [ruta[0][0] + (ruta[1][0] - ruta[0][0]) * t, ruta[0][1] + (ruta[1][1] - ruta[0][1]) * t];
    const m = t < 0.5 ? 0 : 1, u = t < 0.5 ? t * 2 : (t - 0.5) * 2;
    return [ruta[m][0] + (ruta[m + 1][0] - ruta[m][0]) * u, ruta[m][1] + (ruta[m + 1][1] - ruta[m][1]) * u];
  };
  const jugadores = datos.map((d, i) => ({ ...d, linea: lineas[[0, 1, 1, 2, 2][i % 5]], fase: (i % 5) * 0.07 }));
  const reducido = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let t0 = null;
  function cuadro(ts) {
    if (t0 === null) t0 = ts;
    const p = reducido ? 1 : Math.min(1, (ts - t0) / 6000);
    c.fillStyle = '#0b1a12'; c.fillRect(0, 0, W, H);
    c.strokeStyle = '#2f4a37'; c.lineWidth = 10; c.lineCap = 'round';
    lineas.forEach(r => { c.beginPath(); c.moveTo(...r[0]); r.slice(1).forEach(q => c.lineTo(...q)); c.stroke(); });
    for (const [lado, [x, y]] of Object.entries(base)) {
      const caido = p >= 1 && lado !== ganador;
      c.fillStyle = caido ? '#333' : (lado === 'azul' ? '#5aa9ff' : '#ff6b6b');
      c.beginPath(); c.arc(x, y, 16, 0, Math.PI * 2); c.fill();
    }
    jugadores.forEach(j => {
      // cada lado avanza hacia el centro y luego el ganador empuja hasta el núcleo rival
      let t = Math.min(0.5, p * 0.8 + j.fase);
      if (p > 0.6) t = j.l === ganador ? 0.5 + (p - 0.6) * 1.25 : 0.5 - (p - 0.6) * 1.0;
      const [x, y] = punto(j.l === 'azul' ? j.linea : [...j.linea].reverse(), Math.max(0, Math.min(1, t)));
      const destello = (Math.sin(ts / 120 + j.k) > 0.92) && j.k > 0 && p < 1;
      c.fillStyle = destello ? '#f2b65a' : (j.l === 'azul' ? '#9cc9ff' : '#ff9d9d');
      c.beginPath(); c.arc(x, y, 6 + Math.min(j.k, 8) * 0.5, 0, Math.PI * 2); c.fill();
    });
    if (p >= 1) {
      c.fillStyle = 'rgba(0,0,0,.55)'; c.fillRect(0, H / 2 - 22, W, 44);
      c.fillStyle = '#f2b65a'; c.font = 'bold 20px system-ui'; c.textAlign = 'center';
      c.fillText('Victoria del lado ' + ganador, W / 2, H / 2 + 7);
      return;
    }
    requestAnimationFrame(cuadro);
  }
  requestAnimationFrame(cuadro);
})();
