/* =====================================================
   Fondo animado de rayas/puntos que se mueven.

   Corrige los "saltos" y los huecos del fondo:
   - Cada fila tiene dos mitades IDÉNTICAS y el espacio entre piezas va
     DENTRO de la mitad (padding-right), así el desplazamiento de -50% cae
     exacto y el bucle no da tirones.
   - La cantidad de piezas se calcula según el tamaño real de la pantalla
     (diagonal), así nunca quedan huecos en pantallas anchas o verticales.
   - En el celular NO se reconstruye cuando aparece/desaparece la barra del
     navegador (iPhone/Android): antes eso reiniciaba todo el fondo y se veía
     como un parpadeo. Se usa el tamaño real de la pantalla, que no cambia.
   ===================================================== */
(function(){
  var host = document.getElementById('streaks');
  if (!host) return;

  var styles = ['solid','pale','line','solid','dark','pale','dot','solid','pale','line'];
  var widths = [28,15,36,10,22,46,13,18,32,18,40,9,26,16,52,12];   /* en vmin */
  var speeds = [78,60,94,52,72,63,88];                              /* px por segundo */
  var builtDiag = 0, timer;
  var coarse = window.matchMedia && window.matchMedia('(pointer:coarse)').matches;

  /* Tamaño de referencia: en pantallas táctiles, el de la pantalla completa (estable aunque la barra
     del navegador suba o baje); en computador, el de la ventana. */
  function viewport(){
    var w = window.innerWidth, h = window.innerHeight;
    if (coarse && window.screen){
      var a = Math.max(screen.width || 0, screen.height || 0), b = Math.min(screen.width || 0, screen.height || 0);
      if (a && b){
        if (w <= h){ w = Math.max(w, b); h = Math.max(h, a); } else { w = Math.max(w, a); h = Math.max(h, b); }
      }
    }
    return { w: w, h: h };
  }

  /* ---------- Celular y tablet: todo el fondo en UN solo lienzo ----------
     Antes cada fila era una capa HTML de miles de píxeles de ancho. iPhone, iPad y Android
     no alcanzan a mantenerlas todas en la memoria gráfica y el fondo pestañeaba.
     Un canvas del tamaño de la pantalla es una sola capa liviana. El computador no cambia. */
  var canvas, ctx, scene, colors, raf = 0, cw = 0, ch = 0, dpr = 1;
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* Los colores se leen del CSS, así los temas de festividad siguen funcionando */
  function readColors(){
    var probe = document.createElement('div');
    probe.className = 'track';
    probe.style.cssText = 'position:absolute;visibility:hidden;animation:none';
    host.appendChild(probe);
    colors = {};
    styles.forEach(function(k){
      var i = document.createElement('i');
      i.className = k;
      probe.appendChild(i);
      var cs = getComputedStyle(i);
      colors[k] = { fill: cs.backgroundColor, line: cs.borderTopColor };
    });
    host.removeChild(probe);
  }

  function pill(x, y, w, h){
    var r = Math.min(w, h) / 2;
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function draw(now){
    var t = reduce ? 0 : now / 1000;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, cw, ch);
    ctx.translate(cw / 2, ch / 2);
    ctx.rotate(-35 * Math.PI / 180);
    var reach = Math.sqrt(cw * cw + ch * ch) / 2 + scene.barH;   /* lo que queda fuera no se dibuja */
    var left = -scene.need / 2, lineW = 2.5;
    var y = -(scene.rows.length * (scene.barH + scene.gap) - scene.gap) / 2;
    ctx.lineWidth = lineW;
    scene.rows.forEach(function(row){
      if (y < reach && y + scene.barH > -reach){
        var phase = ((t + row.offset) % row.dur) / row.dur;
        for (var x = left - phase * row.total; x < reach; x += row.total){
          var bx = x;
          for (var j = 0; j < row.items.length; j++){
            var it = row.items[j];
            if (bx + it.w > -reach && bx < reach){
              var c = colors[it.kind];
              pill(bx, y, it.w, scene.barH);
              ctx.fillStyle = c.fill; ctx.fill();
              pill(bx + lineW / 2, y + lineW / 2, it.w - lineW, scene.barH - lineW);
              ctx.strokeStyle = c.line; ctx.stroke();
            }
            bx += it.w + scene.gap;
          }
        }
      }
      y += scene.barH + scene.gap;
    });
  }

  function loop(now){ draw(now); raf = requestAnimationFrame(loop); }

  function sizeCanvas(){
    var box = canvas.parentNode;
    var w = box.clientWidth, h = box.clientHeight;
    if (w === cw && h === ch) return;          /* la barra del navegador no lo reinicia */
    cw = w; ch = h;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    draw(performance.now());                   /* se repinta al instante: sin cuadro en blanco */
  }

  function buildCanvas(w, h, barH, gap, need, rows){
    var vmin = Math.min(w, h) / 100;
    var list = [];
    for (var r = 0; r < rows; r++){
      var items = [], total = 0, i = 0;
      while (total < need){
        var kind = styles[(i + r * 3) % styles.length];
        var bw = kind === 'dot' ? barH : widths[(i + r * 5) % widths.length] * vmin;
        items.push({ kind: kind, w: bw });
        total += bw + gap; i++;
      }
      var dur = total / speeds[r % speeds.length];
      list.push({ items: items, total: total, dur: dur, offset: (r * 5.3) % dur });
    }
    scene = { rows: list, barH: barH, gap: gap, need: need };

    if (!canvas){
      canvas = document.createElement('canvas');
      canvas.style.cssText = 'position:absolute;left:0;top:0;width:100%;height:100%';
      host.parentNode.insertBefore(canvas, host);
      ctx = canvas.getContext('2d');
      readColors();
      new MutationObserver(function(){ readColors(); draw(performance.now()); })
        .observe(document.documentElement, { attributes: true, attributeFilter: ['data-tema'] });
      /* si el sistema descarta el lienzo (p. ej. al volver de otra app), se repinta */
      window.addEventListener('pageshow', function(){ draw(performance.now()); });
    }
    cw = ch = 0;
    sizeCanvas();
    draw(performance.now());
    if (!raf && !reduce) raf = requestAnimationFrame(loop);
  }

  function build(){
    var vp = viewport(), w = vp.w, h = vp.h;
    var vmin = Math.min(w, h) / 100, vmax = Math.max(w, h) / 100;
    var diag = Math.sqrt(w * w + h * h);
    var barH = Math.max(42, 5.5 * vmax), gap = 3.5 * vmax;
    var need = diag * 1.15;                    /* ancho mínimo de cada mitad */
    var rows = Math.max(7, Math.ceil(need / (barH + gap)) + 1);
    builtDiag = diag;

    if (coarse && window.MutationObserver){
      buildCanvas(w, h, barH, gap, need, rows);
      return;
    }

    host.style.width = need + 'px';
    host.style.height = need + 'px';
    host.style.gap = gap + 'px';
    host.textContent = '';

    var frag = document.createDocumentFragment();
    for (var r = 0; r < rows; r++){
      var track = document.createElement('div');
      track.className = 'track';

      var half = document.createElement('span');
      half.className = 'half';
      half.style.paddingRight = gap + 'px';
      half.style.gap = gap + 'px';

      var total = 0, i = 0;
      while (total < need){
        var kind = styles[(i + r * 3) % styles.length];
        var bar = document.createElement('i');
        bar.className = kind;
        var bw = kind === 'dot' ? barH : widths[(i + r * 5) % widths.length] * vmin;
        /* medidas en px fijos: así no cambian cuando el navegador del celular redimensiona la ventana */
        bar.style.width = bw + 'px';
        bar.style.height = barH + 'px';
        half.appendChild(bar);
        total += bw + gap; i++;
      }
      track.appendChild(half);
      track.appendChild(half.cloneNode(true));

      /* velocidad constante en px/s sin importar el tamaño de pantalla */
      track.style.animationDuration = (total / speeds[r % speeds.length]).toFixed(1) + 's';
      track.style.animationDelay = (-(r * 5.3) % (total / speeds[r % speeds.length])).toFixed(1) + 's';
      frag.appendChild(track);
    }
    host.appendChild(frag);
  }

  build();
  window.addEventListener('resize', function(){
    clearTimeout(timer);
    timer = setTimeout(function(){
      if (canvas) sizeCanvas();
      var vp = viewport(), d = Math.sqrt(vp.w * vp.w + vp.h * vp.h);
      if (d > builtDiag * 1.02 || d < builtDiag * 0.7) build();
    }, 250);
  });
})();
