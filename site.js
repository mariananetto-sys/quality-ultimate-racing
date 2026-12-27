"use strict";
const $ = (id) => document.getElementById(id);
const calmo = matchMedia("(prefers-reduced-motion: reduce)");
const { carros, pistas } = window.DADOS;

/* Lançamento. O download só aparece quando `liberado` virar true, e isso depende de autorização do dono do jogo: chegar a data não basta. */
const LANCAMENTO = { dia: Date.parse("2026-12-30T00:00:00-03:00"), liberado: false, arquivo: "", tamanho: "" };
{
  const curto = document.querySelector("[data-falta]"), quadro = $("contagem"), estado = $("estado"), porta = $("porta");
  const nome = (n, um, varios) => `${n} ${n === 1 ? um : varios}`;
  let relogio;
  function contar() {
    const s = Math.floor((LANCAMENTO.dia - Date.now()) / 1000);
    if (LANCAMENTO.liberado || s <= 0) {
      clearInterval(relogio); quadro.hidden = true;
      if (!LANCAMENTO.liberado && s < -86400) { curto.previousElementSibling.textContent = "Lançamento em breve."; $("t-lancamento").textContent = "A largada está chegando"; }
      curto.textContent = LANCAMENTO.liberado ? "Já dá para baixar." : "Falta só abrir a pista.";
      if (!LANCAMENTO.liberado) estado.textContent = "As luzes estão prontas, mas a pista ainda não abriu. O botão de baixar aparece aqui assim que a Quality: Studios der a largada. É de graça, para Windows, sem anúncio e sem cadastro.";
      return;
    }
    const d = Math.floor(s / 86400), h = Math.floor(s / 3600) % 24, m = Math.floor(s / 60) % 60;
    curto.textContent = d ? `Faltam ${nome(d, "dia", "dias")} e ${nome(h, "hora", "horas")}.` : `Faltam ${nome(h, "hora", "horas")} e ${nome(m, "minuto", "minutos")}.`;
    quadro.innerHTML = [[d, "dia", "dias"], [h, "hora", "horas"], [m, "minuto", "minutos"], [s % 60, "segundo", "segundos"]].map(([n, um, v]) => `<div><dt>${n === 1 ? um : v}</dt><dd>${String(n).padStart(2, "0")}</dd></div>`).join("");
    quadro.hidden = false;
  }
  if (LANCAMENTO.liberado) {
    $("t-lancamento").textContent = "Baixe e corra hoje";
    estado.textContent = "De graça, sem anúncio e sem cadastro.";
    porta.innerHTML = `<a class="botao grande" href="${LANCAMENTO.arquivo}"><span>Baixar para Windows</span></a><p class="peso">Arquivo .zip de ${LANCAMENTO.tamanho}. Extraia tudo e abra QualityUltimateRacing.exe. Se o Windows avisar que não conhece o jogo, clique em “Mais informações” e em “Executar assim mesmo”.</p>`;
    porta.hidden = false;
  }
  relogio = setInterval(contar, 1000); contar();
}

/* Semáforo: cinco colunas acendem uma a uma, esperam um tempo que ninguém adivinha e apagam. */
{
  const luzes = $("semaforo"), fala = $("reflexo-fala"), botao = $("treinar");
  luzes.innerHTML = "<div><i></i><i></i></div>".repeat(5);
  const colunas = [...luzes.children];
  let fase = "parado", espera = [], t0 = 0, melhor = 0;
  try { melhor = +localStorage.getItem("qur-reflexo") || 0; } catch { /* modo privado */ }
  const seg = (ms) => (ms / 1000).toLocaleString("pt-BR", { minimumFractionDigits: 3, maximumFractionDigits: 3 }) + " s";
  const depois = (ms, f) => espera.push(setTimeout(f, ms));
  const limpar = () => { espera.forEach(clearTimeout); espera = []; colunas.forEach((c) => c.classList.remove("acesa")); };
  function acender() {
    limpar(); fase = "luzes"; botao.textContent = "Largar!"; fala.textContent = "Espere apagar."; Som.abrir(); Som.carregar("largada").catch(() => {});
    colunas.forEach((c, i) => depois(700 + i * 800, () => { c.classList.add("acesa"); Som.toque("contagem", .35); }));
    depois(700 + 4 * 800 + 700 + Math.random() * 2300, () => {
      colunas.forEach((c) => c.classList.remove("acesa"));
      requestAnimationFrame((t) => { t0 = t; fase = "vai"; });
      depois(2500, () => { if (fase === "vai") { fase = "parado"; fala.textContent = "O grid inteiro já foi embora. Tente de novo."; botao.textContent = "Tentar de novo"; } });
    });
  }
  function agir(ev) {
    ev.preventDefault();
    if (fase === "parado") return acender();
    const ms = Math.round(ev.timeStamp - t0), queimou = fase === "luzes" || ms < 60;
    limpar(); fase = "parado"; botao.textContent = "Tentar de novo";
    if (queimou) { fala.textContent = "Queimou a largada! Só vale depois que as luzes apagam."; Som.toque("erro", .5); return; }
    Som.toque("largada", .5);
    const nota = ms < 200 ? "Largada de pole position." : ms < 260 ? "Ninguém te passa na primeira curva." : ms < 340 ? "Boa, dá para brigar pelo pódio." : ms < 450 ? "Largou no meio do pelotão." : "Os retrovisores estão vazios.";
    const novo = !melhor || ms < melhor;
    if (novo) { melhor = ms; try { localStorage.setItem("qur-reflexo", ms); } catch { /* modo privado */ } }
    fala.textContent = `${seg(ms)}. ${nota} ` + (novo ? "É o seu melhor tempo." : `Seu melhor é ${seg(melhor)}.`);
  }
  botao.addEventListener("pointerdown", (ev) => { if (ev.button === 0) agir(ev); });
  botao.addEventListener("keydown", (ev) => { if ((ev.key === " " || ev.key === "Enter") && !ev.repeat) agir(ev); });
  botao.addEventListener("click", (ev) => { if (ev.detail === 0 && fase === "parado" && !ev.pointerType) agir(ev); });
  if (melhor) fala.textContent += ` Seu melhor é ${seg(melhor)}.`;
}

/* Vídeo da abertura: só carrega para quem aceita movimento e não está economizando dados. */
{
  const fundo = $("fundo"), parar = $("parar");
  if (!calmo.matches && !navigator.connection?.saveData) {
    fundo.src = fundo.dataset.src;
    fundo.play().catch(() => {});
    fundo.addEventListener("playing", () => { parar.hidden = false; }, { once: true });
    parar.onclick = () => {
      fundo.paused ? fundo.play() : fundo.pause();
      parar.textContent = fundo.paused ? "Continuar vídeo" : "Pausar vídeo";
    };
  }
}

/* Garagem: cada ângulo são duas imagens, o carro com pintura preta e a luz que a pintura recebe.
   O shader soma as duas com a cor escolhida, igual ao menu do jogo. */
{
  const ANGULOS = 24, VOLTA = 360 / ANGULOS;
  const tela = $("carro"), garagem = $("garagem");
  const gl = tela.getContext("webgl", { premultipliedAlpha: true, alpha: true, preserveDrawingBuffer: true });
  const guardados = new Map();
  let atual, angulo = 0, tinta = [1, .4, 0], correndo = 0, uTinta;

  const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
  const texto = (c) => `rgb(${c.map((v) => Math.round(v * 255)).join(" ")})`;
  const mistura = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);
  const brilho = (c) => c.map((v) => (v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4)).reduce((s, v, i) => s + v * [.2126, .7152, .0722][i], 0);

  if (gl) {
    const parte = (tipo, fonte) => { const s = gl.createShader(tipo); gl.shaderSource(s, fonte); gl.compileShader(s); return s; };
    const p = gl.createProgram();
    gl.attachShader(p, parte(gl.VERTEX_SHADER, "attribute vec2 p; varying vec2 u; void main(){ u = vec2(p.x, 1.0 - p.y); gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0); }"));
    gl.attachShader(p, parte(gl.FRAGMENT_SHADER, "precision mediump float; varying vec2 u; uniform sampler2D base, luz; uniform vec3 tinta; void main(){ vec4 b = texture2D(base, u); vec3 c = min(b.rgb + tinta * texture2D(luz, u).r, 1.0); gl_FragColor = vec4(c * b.a, b.a); }"));
    gl.linkProgram(p); gl.useProgram(p);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(gl.getAttribLocation(p, "p"), 2, gl.FLOAT, false, 0, 0);
    gl.uniform1i(gl.getUniformLocation(p, "luz"), 1);
    uTinta = gl.getUniformLocation(p, "tinta");
    for (const i of [0, 1]) {
      gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
      for (const [k, v] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    }
  }

  const imagem = (src) => { const i = new Image(); i.src = src; return i.decode().then(() => i); };
  function quadro(carro, n) {
    const chave = `${carro.id}/${String(n).padStart(2, "0")}`;
    if (!guardados.has(chave)) {
      const item = { pronto: null };
      item.vem = Promise.all([imagem(`carros/${chave}.webp`), imagem(`carros/${chave}_tinta.webp`)]).then((par) => (item.pronto = par)).catch(() => guardados.delete(chave));
      guardados.set(chave, item);
    }
    return guardados.get(chave);
  }
  let desenhado = "";
  function desenhar() {
    if (!gl) return;
    const n = ((Math.round(angulo / VOLTA) % ANGULOS) + ANGULOS) % ANGULOS;
    // Enquanto o ângulo exato não chega, mostra o mais perto que já chegou.
    let par = null, achado = n;
    for (let d = 0; d <= ANGULOS / 2 && !par; d++) for (const s of [n + d, n - d]) {
      const k = (s + ANGULOS) % ANGULOS, item = guardados.get(`${atual.id}/${String(k).padStart(2, "0")}`);
      if (item?.pronto) { par = item.pronto; achado = k; break; }
    }
    if (par) {
      const chave = atual.id + achado;
      if (chave !== desenhado) {
        gl.activeTexture(gl.TEXTURE0); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, par[0]);
        gl.activeTexture(gl.TEXTURE1); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, par[1]);
        desenhado = chave;
      }
      gl.uniform3fv(uTinta, tinta);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }
    const graus = n * VOLTA;
    tela.setAttribute("aria-valuenow", graus);
    tela.setAttribute("aria-valuetext", `${graus} graus`);
  }
  function ir(ate, tempo) {
    cancelAnimationFrame(correndo);
    if (calmo.matches) { angulo = ate; desenhar(); return; }
    const de = angulo, t0 = performance.now();
    const passo = (t) => {
      const k = Math.min(1, Math.max(0, (t - t0) / tempo));
      angulo = de + (ate - de) * (1 - (1 - k) ** 3);
      desenhar();
      if (k < 1) correndo = requestAnimationFrame(passo);
    };
    correndo = requestAnimationFrame(passo);
  }
  function pintar(cor) {
    tinta = hex(cor);
    const noite = hex("#150c3d");
    let piso = mistura(noite, tinta, .62);
    // Letra branca precisa ler em cima do piso: escurece até passar de 5 para 1.
    while (1.05 / (brilho(piso) + .05) < 5.2) piso = mistura(piso, noite, .06);
    if (brilho(piso) < .022) piso = mistura(piso, hex("#4536a3"), .45);
    garagem.style.setProperty("--piso", texto(piso));
    garagem.style.setProperty("--tinta-nome", texto(mistura(piso, [1, 1, 1], .5)));
    desenhar();
  }
  const numero = (v) => v.toLocaleString("pt-BR");
  let pedido = 0;
  async function escolher(carro, girar) {
    const meu = ++pedido;
    if (atual !== carro) pisar(false);
    atual = carro;
    $("nome").textContent = carro.nome; $("nome").style.setProperty("--n", Math.max(carro.nome.length, 5));
    $("tipo").textContent = `${carro.tipo}, classe ${carro.classe}`;
    $("texto").textContent = carro.texto;
    $("como").textContent = carro.preco === 0 ? "É seu desde a primeira corrida." : `${numero(carro.preco)} créditos, a partir do nível ${carro.nivel}` + (carro.copa ? `, ou o prêmio da ${carro.copa}.` : ".");
    $("numeros").innerHTML = [[`${carro.maxima} km/h`, "Velocidade máxima"], [`${numero(carro.cem)} s`, "De 0 a 100 km/h"], [`${numero(carro.peso)} kg`, "Peso"], [carro.tracao[0].toUpperCase() + carro.tracao.slice(1), "Tração"]]
      .map(([v, n]) => `<div><dt>${n}</dt><dd>${v}</dd></div>`).join("");
    for (const b of $("fila").children) b.setAttribute("aria-pressed", b.dataset.id === carro.id);
    const original = $("tintas").querySelector("input");
    original.value = carro.cor; original.checked = true; original.nextElementSibling.style.setProperty("--c", carro.cor);
    cancelAnimationFrame(correndo);
    angulo = 0;
    await quadro(carro, 0).vem;
    if (meu !== pedido) return;
    pintar(carro.cor);
    // Os outros ângulos chegam aos poucos: primeiro um a cada quatro, depois o resto.
    const ordem = [...Array(ANGULOS).keys()].sort((a, b) => (a % 4 > 0) - (b % 4 > 0) || (a % 2) - (b % 2) || a - b);
    for (let i = 0; i < ordem.length; i += 4) {
      await Promise.all(ordem.slice(i, i + 4).map((n) => quadro(carro, n).vem));
      if (meu !== pedido) return;
    }
    desenhar();
    if (girar && Math.abs(angulo) < 1) ir(360, 1400);
    // Guarda só os carros mais recentes na memória.
    for (const chave of guardados.keys()) { if (guardados.size <= ANGULOS * 4) break; if (!chave.startsWith(atual.id + "/")) guardados.delete(chave); }
  }

  const cores = [["Original", "#ff6308"], ["Laranja", "#ff5c05"], ["Vermelho", "#b80a12"], ["Amarelo", "#f7b801"], ["Verde", "#0f8a3c"], ["Turquesa", "#089c9c"], ["Azul", "#0d5cf2"], ["Roxo", "#6a1fd0"], ["Rosa", "#ef3d93"], ["Branco", "#eceff6"]];
  $("tintas").insertAdjacentHTML("beforeend", cores.map(([n, c], i) => `<label title="${n}"><input type="radio" name="tinta" value="${c}" aria-label="${n}"${i ? "" : " checked"}><i style="--c:${c}"></i></label>`).join(""));
  $("tintas").addEventListener("change", (e) => pintar(e.target.value));
  $("fila").innerHTML = carros.map((c) => `<button type="button" data-id="${c.id}" aria-pressed="false"><img src="carros/${c.id}/mini.webp" width="300" height="150" alt="" loading="lazy">${c.nome}</button>`).join("");
  $("fila").addEventListener("click", (e) => {
    const b = e.target.closest("button");
    if (b) escolher(carros.find((c) => c.id === b.dataset.id), true);
  });

  /* Ronco: o giro sobe enquanto a pessoa segura, bate no corte e volta para a marcha lenta. */
  const pedal = $("acelera"), ponteiro = $("ponteiro");
  let pisando = false, ronco = null, giro = 0, volta = 0;
  function pisar(sim) {
    if (sim === pisando) return;
    pisando = sim; pedal.classList.toggle("pisando", sim);
    if (!sim || ronco) return;
    Som.parar();
    const meu = ronco = {}, id = atual.id;
    Som.motor(id, .6).then((m) => {
      if (ronco !== meu) return m.calar(.05);
      ronco = m; giro = m.lenta; let antes = performance.now(), quieto = 0, corte = 0;
      const passo = (t) => {
        const dt = Math.min(.05, (t - antes) / 1000); antes = t;
        if (atual.id !== id) pisando = false;
        if (pisando && giro > m.corte) corte = .055;
        corte -= dt;
        giro += pisando ? (corte > 0 ? -m.corte * 1.6 : (m.corte - giro * .55) * 2.3) * dt : (m.lenta - giro) * Math.min(1, dt * 2.6);
        m.giro(Math.max(m.lenta, giro), pisando && corte <= 0 ? 1 : .25);
        ponteiro.style.transform = `scaleX(${Math.max(0, Math.min(1, (giro - m.lenta) / (m.corte - m.lenta)))})`;
        quieto = pisando ? 0 : quieto + dt;
        if (quieto > 2.6 || atual.id !== id) { m.calar(.5); ronco = null; ponteiro.style.transform = "scaleX(0)"; return; }
        volta = requestAnimationFrame(passo);
      };
      cancelAnimationFrame(volta); volta = requestAnimationFrame(passo);
    }).catch(() => { ronco = null; pisar(false); });
  }
  pedal.addEventListener("pointerdown", (e) => { if (e.button === 0) { pedal.setPointerCapture(e.pointerId); pisar(true); } });
  for (const n of ["pointerup", "pointercancel", "lostpointercapture", "blur"]) pedal.addEventListener(n, () => pisar(false));
  pedal.addEventListener("contextmenu", (e) => e.preventDefault());
  pedal.addEventListener("keydown", (e) => { if (e.key === " " || e.key === "Enter") { e.preventDefault(); pisar(true); } });
  pedal.addEventListener("keyup", () => pisar(false));

  let x0 = null, a0 = 0, xAntes = 0, tAntes = 0, impulso = 0;
  tela.addEventListener("pointerdown", (e) => { cancelAnimationFrame(correndo); x0 = xAntes = e.clientX; a0 = angulo; tAntes = e.timeStamp; impulso = 0; tela.setPointerCapture(e.pointerId); $("dica").classList.add("sumiu"); });
  tela.addEventListener("pointermove", (e) => {
    if (x0 === null) return;
    const escala = 300 / tela.clientWidth;
    angulo = a0 + (e.clientX - x0) * escala;
    const dt = e.timeStamp - tAntes;
    if (dt > 8) { impulso = ((e.clientX - xAntes) * escala) / dt; xAntes = e.clientX; tAntes = e.timeStamp; }
    desenhar();
  });
  const soltar = (e) => { if (x0 === null) return; x0 = null; if (e.timeStamp - tAntes < 60 && Math.abs(impulso) > .05) ir(angulo + impulso * 260, 700); };
  tela.addEventListener("pointerup", soltar);
  tela.addEventListener("pointercancel", soltar);
  tela.addEventListener("keydown", (e) => {
    const d = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key];
    if (!d) return;
    e.preventDefault(); cancelAnimationFrame(correndo); angulo = (Math.round(angulo / VOLTA) + d) * VOLTA; desenhar(); $("dica").classList.add("sumiu");
  });

  // A primeira carga espera a seção chegar perto.
  new IntersectionObserver((v, o) => { if (v.some((i) => i.isIntersecting)) { o.disconnect(); escolher(carros.find((c) => c.id === "spectra_lm"), true); } }, { rootMargin: "600px" }).observe(garagem);
}

/* Pistas */
{
  const lista = $("pista-lista"), foto = $("pista-foto"), linha = $("tracado");
  lista.innerHTML = pistas.map((p, i) => `<button type="button" role="tab" id="aba-${p.id}" aria-controls="pista-ficha" aria-selected="false" tabindex="-1" data-i="${i}">${p.nome}</button>`).join("");
  const abas = [...lista.children], fotos = new Map();
  const MUSICAS = { sunset_coast: "coast", neon_city: "neon", mountain_pass: "mountain", sakura_valley: "sakura", red_canyon: "desert", aurora_fjord: "snow", copacabana: "rio", volcano_island: "volcano" };
  const ouvir = $("pista-som");
  let aberta = 0;
  const rotulo = (sim) => { ouvir.setAttribute("aria-pressed", sim); ouvir.textContent = sim ? "Parar a música" : "Ouvir a música da pista"; };
  const cantar = () => { Som.musica(MUSICAS[pistas[aberta].id], .6, () => rotulo(false)); rotulo(true); };
  ouvir.onclick = () => (ouvir.getAttribute("aria-pressed") === "true" ? Som.parar() : cantar());
  function mostrar(i, animar) {
    const p = pistas[i], soava = ouvir.getAttribute("aria-pressed") === "true" && aberta !== i;
    aberta = i;
    if (soava) cantar();
    abas.forEach((b, k) => { b.setAttribute("aria-selected", k === i); b.tabIndex = k === i ? 0 : -1; });
    $("pista-ficha").setAttribute("aria-labelledby", `aba-${p.id}`);
    $("pista-texto").textContent = p.texto;
    $("pista-km").textContent = `${p.km.toLocaleString("pt-BR", { minimumFractionDigits: 1 })} km por volta`;
    if (!fotos.has(i)) { const im = new Image(); im.alt = ""; im.src = `img/pistas/${p.id}.jpg`; foto.append(im); fotos.set(i, im); }
    const im = fotos.get(i);
    im.decode().catch(() => {}).then(() => { if (abas[i].getAttribute("aria-selected") === "true") for (const f of fotos.values()) f.classList.toggle("ativa", f === im); });
    linha.setAttribute("d", p.tracado); $("tracado-sombra").setAttribute("d", p.tracado);
    linha.style.stroke = p.cor;
    if (animar && !calmo.matches) {
      const n = linha.getTotalLength();
      linha.animate([{ strokeDasharray: `${n} ${n}`, strokeDashoffset: n }, { strokeDasharray: `${n} ${n}`, strokeDashoffset: 0 }], { duration: 900, easing: "cubic-bezier(.3,0,.2,1)" });
    }
  }
  lista.addEventListener("click", (e) => { const b = e.target.closest("button"); if (b) mostrar(+b.dataset.i, true); });
  lista.addEventListener("keydown", (e) => {
    const i = abas.indexOf(document.activeElement), fim = abas.length - 1;
    const k = { ArrowDown: i + 1, ArrowRight: i + 1, ArrowUp: i - 1, ArrowLeft: i - 1, Home: 0, End: fim }[e.key];
    if (k === undefined) return;
    e.preventDefault(); const n = (k + abas.length) % abas.length; mostrar(n, true); abas[n].focus();
  });
  const primeira = pistas.findIndex((p) => p.id === "volcano_island");
  new IntersectionObserver((v, o) => { if (v.some((i) => i.isIntersecting)) { o.disconnect(); mostrar(primeira, false); } }, { rootMargin: "500px" }).observe($("pistas"));
}

/* Cenas */
$("tiras").innerHTML = window.CENAS.map((c) => `<li style="--l:${c.largura || 1.25};--foco:${c.foco || "50%"}"><img src="img/cenas/${c.foto}.jpg" width="1600" height="900" alt="${c.alt}" loading="lazy"><p>${c.texto}</p></li>`).join("");
