"use strict";
/* Sons do jogo: motor em sete faixas de giro, músicas e efeitos. Nada toca antes de um clique. */
const Som = (() => {
  const MOTORES = {
    i4: { giros: [950, 1500, 2300, 3300, 4600, 6200, 7900], lacos: [[.08, 4.62737], [4.81238, 7.13237], [7.31738, 9.61303], [9.79803, 12.08894], [12.27394, 14.56959], [14.75459, 17.05781], [17.24281, 19.53647]] },
    v6: { giros: [950, 1500, 2300, 3300, 4600, 6300, 8200], lacos: [[.08, 4.62737], [4.81238, 7.13237], [7.31738, 9.61303], [9.79803, 12.08894], [12.27394, 14.56959], [14.75459, 17.05934], [17.24434, 19.54191]] },
    v8: { giros: [900, 1400, 2000, 2800, 3800, 5000, 6500], lacos: [[.08, 4.61334], [4.79834, 7.11263], [7.29763, 9.57762], [9.76262, 12.07691], [12.26191, 14.56716], [14.75216, 17.05616], [17.24116, 19.54884]] },
    v10: { giros: [1000, 1600, 2500, 3600, 5000, 6800, 8700], lacos: [[.08, 4.64], [4.825, 7.15], [7.335, 9.639], [9.824, 12.124], [12.309, 14.613], [14.798, 17.09212], [17.27713, 19.58056]] },
    w16: { giros: [950, 1600, 2500, 3700, 5200, 7100, 9300], lacos: [[.08, 4.62737], [4.81238, 7.13737], [7.32238, 9.62637], [9.81137, 12.11406], [12.29906, 14.60675], [14.79175, 17.09034], [17.27534, 19.57212]] },
    ev: { giros: [700, 1300, 2200, 3400, 4900, 6700, 8800], lacos: [[.08, 4.70906], [4.89406, 7.89456], [8.07956, 11.08006], [11.26506, 14.26556], [14.45056, 17.45106], [17.63606, 20.63656], [20.82156, 23.82206]] }
  };
  /* motor, marcha lenta, corte de giro */
  const DO_CARRO = {
    vortex_s: ["i4", 900, 7800], tatu_68: ["i4", 900, 7000], brezza_90: ["i4", 900, 8100], piko_rs: ["i4", 900, 7600], kairo_gt: ["v6", 900, 8200], brutus_x: ["v8", 900, 6200],
    titan_v8: ["v8", 900, 6500], atlas_gx: ["v8", 900, 6800], aurelia_63: ["v10", 900, 8000], ronin_r: ["v6", 900, 8000], stiletto_84: ["v10", 900, 8300], phantom_r: ["v10", 900, 8600],
    monarca_gt: ["v10", 900, 8200], volt_e: ["ev", 500, 9000], spectra_lm: ["v6", 900, 8800], zenith_x: ["w16", 900, 9200], flecha_01: ["v10", 900, 9800], quasar: ["ev", 500, 9000]
  };
  let ctx, saida, guardados = new Map();
  function abrir() {
    if (!ctx) {
      ctx = new AudioContext();
      saida = ctx.createDynamicsCompressor(); saida.threshold.value = -14; saida.ratio.value = 5;
      saida.connect(ctx.destination);
    }
    if (ctx.state === "suspended") ctx.resume();
    return ctx;
  }
  function carregar(nome) {
    abrir();
    if (!guardados.has(nome)) guardados.set(nome, fetch(`som/${nome}.mp3`).then((r) => { if (!r.ok) throw new Error(nome); return r.arrayBuffer(); }).then((b) => ctx.decodeAudioData(b)).catch((e) => { guardados.delete(nome); throw e; }));
    return guardados.get(nome);
  }
  async function toque(nome, volume = .6, altura = 1) {
    try {
      const b = await carregar(nome), f = ctx.createBufferSource(), g = ctx.createGain();
      f.buffer = b; f.playbackRate.value = altura; g.gain.value = volume; f.connect(g).connect(saida); f.start();
    } catch { /* sem som, o resto segue */ }
  }
  async function motor(idCarro, volume = .5) {
    const [nome, lenta, corte] = DO_CARRO[idCarro], { giros, lacos } = MOTORES[nome];
    const buffer = await carregar(nome), geral = ctx.createGain();
    geral.gain.value = 0; geral.connect(saida);
    const vozes = lacos.map(([a, b]) => {
      const f = ctx.createBufferSource(), g = ctx.createGain();
      f.buffer = buffer; f.loop = true; f.loopStart = a; f.loopEnd = b; g.gain.value = 0; f.connect(g).connect(geral); f.start(0, a);
      return [f, g];
    });
    return {
      lenta, corte,
      giro(rpm, carga) {
        let k = 0; while (k < 5 && rpm >= giros[k + 1]) k++;
        const t = Math.min(1, Math.max(0, Math.log(rpm / giros[k]) / Math.log(giros[k + 1] / giros[k]))), agora = ctx.currentTime;
        vozes.forEach(([f, g], i) => {
          g.gain.setTargetAtTime(i === k ? Math.cos(t * Math.PI / 2) : i === k + 1 ? Math.sin(t * Math.PI / 2) : 0, agora, .015);
          f.playbackRate.setTargetAtTime(Math.min(1.9, Math.max(.45, rpm / giros[i])), agora, .015);
        });
        geral.gain.setTargetAtTime(volume * (.45 + .55 * carga), agora, .04);
      },
      calar(tempo = .25) {
        geral.gain.setTargetAtTime(0, ctx.currentTime, tempo / 3);
        setTimeout(() => { for (const [f] of vozes) f.stop(); geral.disconnect(); }, tempo * 1000 + 200);
      }
    };
  }
  /* Uma música por vez no site todo. */
  let tocando = null;
  function musica(nome, volume = .5, avisar) {
    parar();
    const a = new Audio(`som/${nome}.mp3`);
    a.loop = true; a.volume = volume;
    const esta = tocando = { a, avisar };
    return a.play().catch(() => { if (tocando === esta) parar(); });
  }
  function parar() { if (tocando) { const { a, avisar } = tocando; tocando = null; a.pause(); a.removeAttribute("src"); avisar?.(); } }
  document.querySelector("#trailer video")?.addEventListener("play", parar);
  return { abrir, carregar, toque, motor, musica, parar };
})();
