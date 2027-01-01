const ARMONICHE = [0, 1, .62, .5, .4, .32, .25, .2, .15, .12, .09, .07, .05, .04];
const SPINTA = .8;
const ATTACCO = .045;
const RILASCIO = .06;

let contesto = null;
let inCorso = null;

const frequenza = (midi) => 440 * 2 ** ((midi - 69) / 12);

function creaOnda(audio) {
  const coseni = new Float32Array(ARMONICHE.length);
  const seni = new Float32Array(ARMONICHE.length);
  ARMONICHE.forEach((forza, numero) => {
    (numero % 3 === 2 ? coseni : seni)[numero] = forza;
  });
  return audio.createPeriodicWave(coseni, seni);
}

function creaCassa(audio, volume) {
  const ingresso = audio.createGain();
  ingresso.gain.value = volume;
  const corpo = audio.createBiquadFilter();
  corpo.type = 'peaking';
  corpo.frequency.value = 750;
  corpo.Q.value = .8;
  corpo.gain.value = 3;
  const velo = audio.createBiquadFilter();
  velo.type = 'lowpass';
  velo.frequency.value = 3400;
  ingresso.connect(corpo).connect(velo).connect(audio.destination);
  return ingresso;
}

export function componi(audio, passi, inizio, durata) {
  const onda = creaOnda(audio);
  const voci = passi.flatMap(({ dopo, voci: nuove }) => nuove.map((voce) => ({ ...voce, dopo })));
  const cassa = creaCassa(audio, SPINTA / voci.reduce((somma, { forza }) => somma + forza, 0));
  const fine = inizio + durata;
  const ance = voci.map(({ midi, forza, dopo }) => {
    const attacco = inizio + dopo;
    const ancia = audio.createOscillator();
    ancia.setPeriodicWave(onda);
    ancia.frequency.value = frequenza(midi);
    ancia.detune.value = (((midi % 12) * 5) % 7 - 3) * .8;
    const mantice = audio.createGain();
    mantice.gain.setValueAtTime(0, inizio);
    mantice.gain.setValueAtTime(0, attacco);
    mantice.gain.linearRampToValueAtTime(forza, attacco + ATTACCO);
    mantice.gain.setTargetAtTime(forza * .85, attacco + ATTACCO, .5);
    mantice.gain.setTargetAtTime(0, fine, RILASCIO);
    ancia.connect(mantice).connect(cassa);
    ancia.start(inizio);
    ancia.stop(fine + RILASCIO * 8);
    return ancia;
  });
  return { cassa, ance };
}

export function ferma() {
  if (!inCorso) return;
  const { cassa, ance } = inCorso;
  inCorso = null;
  const adesso = contesto.currentTime;
  cassa.gain.setTargetAtTime(0, adesso, .02);
  ance.forEach((ancia) => ancia.stop(adesso + .15));
}

export function suona(passi, durata) {
  ferma();
  if (navigator.audioSession) navigator.audioSession.type = 'playback';
  contesto ??= new AudioContext();
  if (contesto.state !== 'running') contesto.resume();
  inCorso = componi(contesto, passi, contesto.currentTime + .05, durata);
}
