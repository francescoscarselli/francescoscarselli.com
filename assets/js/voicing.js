import { altezza, conSimboli, leggiAccordo, nomeAccordo, nomeNota, scriviAccordo } from './stradella-core.js?v=e68483ce';
import {
  FAMIGLIE, TASTIERE, altezzaSulManico, filaContiene, passiDelVoicing, trovaVoicing
} from './voicing-core.js?v=3ca7ec40';
import { ferma, suona } from './stradella-suono.js?v=dbe76927';

const TESTI = {
  it: {
    famiglie: { drop2: 'Drop 2', rootless: 'Rootless', quartali: 'Quartali' },
    ascolta: 'Ascolta',
    ferma: 'Ferma',
    nota: 'Nota',
    altro: 'altro',
    tipo: 'Accordo',
    triade: 'maggiore',
    minore: 'minore',
    gruppi: ['Maggiori', 'Minori', 'Dominanti', 'Altri'],
    aiuto: 'Qui sotto trovi gli accordi più usati. Nel campo puoi scriverne altri, per esempio C13♯11 o Cmaj13.',
    mantice: 'mantice',
    mento: '↑ verso il mento',
    terra: '↓ verso terra',
    parametroTastiera: 'tastiera',
    canto: (nota) => `Al canto ${nota}.`,
    aggiunge: (note) => `Aggiunge ${note}.`,
    manca: (note) => `Manca ${note}.`,
    basso: (nota) => `Al basso ${nota}.`,
    aspra: (sotto, sopra) => `Tra ${sotto} e ${sopra} c'è una nona minore, un suono aspro che di solito si evita.`,
    schema: (nome, famiglia, note) => `Tastiera della mano destra. ${nome}, ${famiglia}, dalla nota più grave: ${note}.`,
    ignoto: (testo) => `Non riconosco «${testo}». Prova a scriverlo come Cmin7b5, F#maj7 o Sib13.`
  },
  en: {
    famiglie: { drop2: 'Drop 2', rootless: 'Rootless', quartali: 'Quartal' },
    ascolta: 'Listen',
    ferma: 'Stop',
    nota: 'Note',
    altro: 'other',
    tipo: 'Chord',
    triade: 'major',
    minore: 'minor',
    gruppi: ['Major', 'Minor', 'Dominant', 'Other'],
    aiuto: 'The most common chords are listed below. You can type others in the field, such as C13♯11 or Cmaj13.',
    mantice: 'bellows',
    mento: '↑ towards the chin',
    terra: '↓ towards the floor',
    parametroTastiera: 'keyboard',
    canto: (nota) => `${nota} on top.`,
    aggiunge: (note) => `Adds ${note}.`,
    manca: (note) => `${note} is left out.`,
    basso: (nota) => `${nota} in the bass.`,
    aspra: (sotto, sopra) => `${sotto} and ${sopra} form a minor ninth, a harsh sound that is usually avoided.`,
    schema: (nome, famiglia, note) => `Right-hand keyboard. ${nome}, ${famiglia}, from the lowest note: ${note}.`,
    ignoto: (testo) => `“${testo}” is not a chord I recognise. Try writing it as Cmin7b5, F#maj7 or Bb13.`
  }
};

const RADICI = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];
const TIPI = [
  ['', '6', '6/9', 'maj7', 'maj9', 'maj7#11', 'maj7#5', 'add9'],
  ['min', 'min6', 'min7', 'min9', 'min11', 'min7b5', 'min(maj7)'],
  ['7', '9', '13', '7b9', '7#9', '7b5', '7#5', '7#11', '13b9', '7b9b13', '7alt'],
  ['dim7', 'aug', 'sus2', 'sus4', '7sus4', '9sus4']
];
const INIZIALE = leggiAccordo('Cmaj7');
const TASTIERA_INIZIALE = 'do';
const SISTEMA_INIZIALE = 'lettere';
const TENUTA = 2.2;
const FUORI_ELENCO = '?';

const NOTE_DELLA_SCALA = RADICI.map((radice) => leggiAccordo(radice, { lingua: 'en' }).radice);
const NERI = [1, 3, 6, 8, 10];

const PASSO = 44;
const FILA = 42;
const RAGGIO = 20;
const MARGINE = 25;
const TASTO_BIANCO = 29;
const TASTO_NERO = 19;
const LUNGO_BIANCO = 168;
const LUNGO_NERO = 104;

const linguaPagina = () => (document.documentElement.lang === 'en' ? 'en' : 'it');
const eNero = (midi) => NERI.includes(midi % 12);

function crea(nome, proprieta = {}, ...figli) {
  const elemento = document.createElement(nome);
  Object.entries(proprieta).forEach(([chiave, valore]) => {
    if (chiave in elemento) elemento[chiave] = valore;
    else elemento.setAttribute(chiave, valore);
  });
  elemento.append(...figli);
  return elemento;
}

function disegna(nome, attributi, ...figli) {
  const elemento = document.createElementNS('http://www.w3.org/2000/svg', nome);
  Object.entries(attributi).forEach(([chiave, valore]) => elemento.setAttribute(chiave, valore));
  elemento.append(...figli);
  return elemento;
}

const scritta = (attributi = {}) => disegna('text', { 'text-anchor': 'middle', dy: '.35em', ...attributi });

function bottoniCromatica(tastiera) {
  const { prima, ultima, file } = TASTIERE[tastiera];
  const tasti = [];
  for (let fila = 0; fila < file; fila += 1) {
    for (let midi = prima; midi <= ultima; midi += 1) {
      if (filaContiene(tastiera, fila, midi)) tasti.push({ fila, midi, quota: altezzaSulManico(tastiera, { fila, midi }) });
    }
  }
  const cima = Math.min(...tasti.map(({ quota }) => quota));
  const fondo = Math.max(...tasti.map(({ quota }) => quota));
  return {
    larghezza: 2 * MARGINE + FILA * (file - 1),
    altezza: 2 * MARGINE + PASSO * (fondo - cima),
    tasti: tasti.map(({ fila, midi, quota }) => ({
      fila,
      midi,
      x: MARGINE + FILA * fila,
      y: MARGINE + PASSO * (quota - cima),
      forme: [disegna('circle', { r: RAGGIO }), scritta()]
    }))
  };
}

function tastiPianoforte() {
  const { prima, ultima } = TASTIERE.piano;
  const tasti = [];
  let bianchi = 0;
  for (let midi = prima; midi <= ultima; midi += 1) {
    const nero = eNero(midi);
    const alto = nero ? TASTO_NERO : TASTO_BIANCO;
    const lungo = nero ? LUNGO_NERO : LUNGO_BIANCO;
    tasti.push({
      fila: 0,
      midi,
      x: nero ? LUNGO_BIANCO - LUNGO_NERO + 1 : 1,
      y: 1 + TASTO_BIANCO * bianchi - (nero ? TASTO_NERO / 2 : 0),
      forme: [
        disegna('rect', { width: lungo, height: alto, rx: 2 }),
        scritta({ x: nero ? lungo / 2 : 30, y: alto / 2 })
      ]
    });
    if (!nero) bianchi += 1;
  }
  return {
    larghezza: LUNGO_BIANCO + 2,
    altezza: TASTO_BIANCO * bianchi + 2,
    tasti: tasti.sort((a, b) => eNero(a.midi) - eNero(b.midi))
  };
}

function creaTastiera(testi, tipo) {
  const { larghezza, altezza: alta, tasti: disegnati } = tipo === 'piano' ? tastiPianoforte() : bottoniCromatica(tipo);
  const schema = disegna('svg', { viewBox: `0 0 ${larghezza} ${alta.toFixed(1)}`, role: 'img' });
  const tasti = new Map();
  disegnati.forEach(({ fila, midi, x, y, forme }) => {
    const gruppo = disegna('g', { transform: `translate(${x} ${y.toFixed(1)})` }, ...forme);
    schema.append(gruppo);
    tasti.set(`${fila}/${midi}`, { fila, midi, gruppo, nome: forme[1] });
  });
  const elemento = crea('div', { className: 'bottoniera' },
    crea('p', { className: 'minuto', textContent: testi.mento }),
    crea('p', { className: 'bottoniera-mantice minuto', textContent: testi.mantice }),
    schema,
    crea('p', { className: 'minuto', textContent: testi.terra }));
  elemento.style.setProperty('--larghezza', larghezza);
  return { tipo, elemento, schema, tasti };
}

function monta(sezione) {
  const lingua = linguaPagina();
  const testi = TESTI[lingua];
  const parametro = sezione.dataset.parametro;
  const modulo = sezione.querySelector('.stradella-cerca');
  const campo = modulo.querySelector('input');
  const avviso = sezione.querySelector('.stradella-avviso');
  const manici = sezione.querySelector('.voicing-manici');
  const quadro = sezione.querySelector('.stradella-schema');
  const esito = sezione.querySelector('.stradella-esito');
  const scelte = sezione.querySelector('.stradella-scelte');
  const ascolto = sezione.querySelector('.stradella-ascolta');
  const gruppiVoicing = sezione.querySelector('.voicing-famiglie');
  const indirizzoIniziale = new URLSearchParams(location.search);

  let tastiera = null;
  let accordo = null;
  let proposte = [];
  let scelto = null;
  let sistema = SISTEMA_INIZIALE;
  let sistemaSottinteso = SISTEMA_INIZIALE;
  let radiceSottintesa = INIZIALE.radice;
  let attesaAvviso = 0;
  let attesaIndirizzo = 0;
  let inAscolto = false;
  let attese = [];

  const nome = (nota) => nomeNota(nota, sistema);
  const conGrado = (voci) => voci.map(({ nota, grado }) => `${nome(nota)} (${conSimboli(grado)})`).join(', ');
  const stessaFamiglia = (famiglia) => proposte.filter((proposta) => proposta.famiglia === famiglia);

  function dipingiTastiera() {
    const nota = new Map(scelto.note.map((voce) => [voce.midi % 12, voce.nota]));
    const canto = scelto.note[scelto.note.length - 1].midi;
    const contiene = (elenco, tasto) => elenco.some(({ fila, midi }) => fila === tasto.fila && midi === tasto.midi);
    tastiera.tasti.forEach((tasto) => {
      const classi = ['tasto', eNero(tasto.midi) && 'nero'];
      if (contiene(scelto.tasti, tasto)) classi.push('premuto', tasto.midi === canto ? 'canto' : 'accordo');
      else if (contiene(scelto.doppi, tasto)) classi.push('doppio');
      tasto.gruppo.setAttribute('class', classi.filter(Boolean).join(' '));
      const daScrivere = tastiera.tipo !== 'piano' || classi.includes('premuto') || tasto.midi % 12 === 0;
      tasto.nome.textContent = daScrivere
        ? nome(nota.get(tasto.midi % 12) ?? NOTE_DELLA_SCALA[tasto.midi % 12]) : '';
    });
    tastiera.schema.setAttribute('aria-label', testi.schema(
      nomeAccordo(accordo, sistema), testi.famiglie[scelto.famiglia], scelto.note.map((voce) => nome(voce.nota)).join(', ')
    ));
  }

  function dipingiEsito() {
    const ultima = scelto.note.length - 1;
    esito.querySelector('h2').textContent = nomeAccordo(accordo, sistema);
    esito.querySelector('.stradella-tasti').replaceChildren(...scelto.note.map(({ nota, grado }, numero) => crea('li',
      { className: numero === ultima ? 'canto' : 'accordo' },
      crea('strong', { textContent: nome(nota) }), ` ${conSimboli(grado)}`)));
    esito.querySelector('.stradella-note').textContent = [
      testi.canto(nome(scelto.note[ultima].nota)),
      scelto.aggiunte.length && testi.aggiunge(conGrado(scelto.aggiunte)),
      scelto.mancanti.length && testi.manca(conGrado(scelto.mancanti)),
      testi.basso(nome(accordo.basso ?? accordo.radice)),
      ...scelto.aspre.map(([sotto, sopra]) => testi.aspra(nome(sotto.nota), nome(sopra.nota)))
    ].filter(Boolean).join(' ');

    gruppiVoicing.replaceChildren(...FAMIGLIE.filter((famiglia) => stessaFamiglia(famiglia).length)
      .map((famiglia) => crea('div', { className: 'stradella-posizioni', role: 'group', 'aria-label': testi.famiglie[famiglia] },
        crea('span', { className: 'minuto', textContent: testi.famiglie[famiglia] }),
        crea('div', {}, ...stessaFamiglia(famiglia).map((proposta) => crea('button', {
          type: 'button',
          textContent: conSimboli(proposta.gradi.join(' ')),
          'aria-pressed': String(proposta === scelto),
          onclick: () => {
            zittisci();
            scelto = proposta;
            dipingi();
            gruppiVoicing.querySelector('[aria-pressed="true"]').focus();
            ricordaIndirizzo();
          }
        }))))));
  }

  function dipingiScelte() {
    const suffisso = accordo.basso ? null : accordo.suffisso;
    const diRadice = (radice) => NOTE_DELLA_SCALA[RADICI.indexOf(radice)];
    const attiva = (radice) => altezza(diRadice(radice)) === altezza(accordo.radice);
    scelte.querySelectorAll('[data-radice]').forEach((tasto) => {
      tasto.textContent = nome(diRadice(tasto.dataset.radice));
      tasto.setAttribute('aria-pressed', String(attiva(tasto.dataset.radice)));
    });
    scelte.querySelectorAll('[data-tipo]').forEach((tasto) => {
      tasto.setAttribute('aria-pressed', String(tasto.dataset.tipo === suffisso));
    });
    [...menuNota.options].forEach((voce) => {
      voce.textContent = nome(diRadice(voce.value));
      voce.selected = attiva(voce.value);
    });
    menuTipo.value = TIPI.flat().includes(suffisso) ? suffisso : FUORI_ELENCO;
    modulo.querySelectorAll('[data-sistema]').forEach((tasto) => {
      tasto.setAttribute('aria-pressed', String(tasto.dataset.sistema === sistema));
    });
    manici.querySelectorAll('[data-tastiera]').forEach((tasto) => {
      tasto.setAttribute('aria-pressed', String(tasto.dataset.tastiera === tastiera.tipo));
    });
  }

  function dipingi() {
    dipingiEsito();
    dipingiTastiera();
    dipingiScelte();
  }

  function segnaAscolto(acceso) {
    inAscolto = acceso;
    const etichetta = acceso ? testi.ferma : testi.ascolta;
    ascolto.classList.toggle('in-ascolto', acceso);
    ascolto.querySelector('span').textContent = etichetta;
  }

  function zittisci() {
    if (!inAscolto) return;
    ferma();
    attese.forEach(clearTimeout);
    attese = [];
    tastiera.tasti.forEach(({ gruppo }) => gruppo.classList.remove('suona'));
    segnaAscolto(false);
  }

  function ascolta() {
    if (inAscolto) {
      zittisci();
      return;
    }
    const passi = passiDelVoicing(scelto, accordo.basso ?? accordo.radice);
    document.querySelector('.barra:not(.in-pausa):not(.in-uscita) .barra-play')?.click();
    const durata = passi[passi.length - 1].dopo + TENUTA;
    suona(passi, durata);
    segnaAscolto(true);
    const illumina = (premuti) => premuti.forEach(({ fila, midi }) => {
      tastiera.tasti.get(`${fila}/${midi}`).gruppo.classList.add('suona');
    });
    attese = [
      ...passi.map(({ tasti, dopo }) => setTimeout(illumina, dopo * 1000, tasti)),
      setTimeout(zittisci, durata * 1000 + 250)
    ];
  }

  function ricordaIndirizzo() {
    clearTimeout(attesaIndirizzo);
    attesaIndirizzo = setTimeout(() => {
      if (!sezione.isConnected) return;
      const indirizzo = new URL(location.href);
      indirizzo.searchParams.set(parametro, scriviAccordo(accordo, sistema));
      indirizzo.searchParams.set('voicing', `${scelto.famiglia}-${stessaFamiglia(scelto.famiglia).indexOf(scelto) + 1}`);
      if (tastiera.tipo === TASTIERA_INIZIALE) indirizzo.searchParams.delete(testi.parametroTastiera);
      else indirizzo.searchParams.set(testi.parametroTastiera, tastiera.tipo);
      history.replaceState(history.state, '', indirizzo);
    }, 400);
  }

  function aggiorna() {
    const prima = scelto;
    proposte = trovaVoicing(accordo, { tastiera: tastiera.tipo });
    const stessi = prima ? stessaFamiglia(prima.famiglia) : [];
    scelto = stessi.find(({ gradi }) => gradi.join() === prima.gradi.join()) ?? stessi[0] ?? proposte[0];
    dipingi();
  }

  function montaTastiera(tipo) {
    tastiera = creaTastiera(testi, tipo);
    quadro.replaceChildren(tastiera.elemento);
  }

  function ricordaSottintesi() {
    radiceSottintesa = accordo.radice;
    sistemaSottinteso = sistema;
  }

  function mostra(nuovo, { scrivi = true } = {}) {
    zittisci();
    clearTimeout(attesaAvviso);
    avviso.hidden = true;
    accordo = nuovo;
    if (scrivi) {
      campo.value = scriviAccordo(accordo, sistema);
      ricordaSottintesi();
    }
    aggiorna();
  }

  function segnala(testo) {
    avviso.textContent = testi.ignoto(testo);
    avviso.hidden = false;
  }

  function cerca(subito) {
    clearTimeout(attesaAvviso);
    const testo = campo.value.trim();
    if (!testo) {
      avviso.hidden = true;
      ricordaSottintesi();
      return;
    }
    const letto = leggiAccordo(testo, { lingua, radice: radiceSottintesa });
    if (letto) {
      sistema = (testo.length > 1 && letto.sistema) || sistemaSottinteso;
      mostra(letto, { scrivi: false });
      ricordaIndirizzo();
    } else if (subito) segnala(testo);
    else attesaAvviso = setTimeout(() => segnala(testo), 700);
  }

  function scegli(radice, suffisso) {
    const letto = leggiAccordo(radice + suffisso, { lingua: 'en' });
    if (!letto) return;
    mostra(letto);
    ricordaIndirizzo();
  }

  const gruppo = (titolo, tasti) => crea('div', { className: 'stradella-gruppo', role: 'group', 'aria-label': titolo },
    crea('span', { className: 'minuto', textContent: titolo }), crea('div', {}, ...tasti));
  const nomeTipo = (tipo) => ({ '': testi.triade, min: testi.minore })[tipo] ?? conSimboli(tipo);
  const radiceScritta = () => scriviAccordo({ radice: accordo.radice, suffisso: '' }, 'lettere');
  const menuNota = crea('select', { 'aria-label': testi.nota, onchange: () => scegli(menuNota.value, accordo.suffisso) },
    ...RADICI.map((radice) => crea('option', { value: radice })));
  const menuTipo = crea('select', { 'aria-label': testi.tipo, onchange: () => scegli(radiceScritta(), menuTipo.value) },
    ...TIPI.map((tipi, numero) => crea('optgroup', { label: testi.gruppi[numero] },
      ...tipi.map((tipo) => crea('option', { value: tipo, textContent: nomeTipo(tipo) })))),
    crea('option', { value: FUORI_ELENCO, textContent: testi.altro, hidden: true }));

  scelte.replaceChildren(
    crea('p', { className: 'stradella-aiuto', textContent: testi.aiuto }),
    crea('div', { className: 'stradella-menu' }, menuNota, menuTipo),
    gruppo(testi.nota, RADICI.map((radice) => crea('button', {
      type: 'button', 'data-radice': radice, onclick: () => scegli(radice, accordo.suffisso)
    }))),
    ...TIPI.map((tipi, numero) => gruppo(testi.gruppi[numero], tipi.map((tipo) => crea('button', {
      type: 'button', 'data-tipo': tipo, textContent: nomeTipo(tipo),
      onclick: () => scegli(radiceScritta(), tipo)
    }))))
  );

  ascolto.addEventListener('click', ascolta);
  modulo.addEventListener('submit', (event) => {
    event.preventDefault();
    cerca(true);
  });
  campo.addEventListener('focus', ricordaSottintesi);
  campo.addEventListener('input', () => cerca(false));
  modulo.querySelectorAll('[data-sistema]').forEach((tasto) => {
    tasto.addEventListener('click', () => {
      sistema = tasto.dataset.sistema;
      mostra(accordo);
      ricordaIndirizzo();
    });
  });
  manici.querySelectorAll('[data-tastiera]').forEach((tasto) => {
    tasto.addEventListener('click', () => {
      zittisci();
      montaTastiera(tasto.dataset.tastiera);
      aggiorna();
      ricordaIndirizzo();
    });
  });

  const tastieraRichiesta = indirizzoIniziale.get(testi.parametroTastiera);
  montaTastiera(Object.hasOwn(TASTIERE, tastieraRichiesta ?? '') ? tastieraRichiesta : TASTIERA_INIZIALE);
  segnaAscolto(false);
  [manici, quadro, esito, scelte].forEach((parte) => { parte.hidden = false; });

  const richiesto = indirizzoIniziale.get(parametro);
  const iniziale = richiesto && leggiAccordo(richiesto, { lingua, radice: INIZIALE.radice });
  if (iniziale) {
    sistema = iniziale.sistema ?? sistema;
    mostra(iniziale);
  } else {
    mostra(INIZIALE);
    campo.value = richiesto ?? '';
    if (richiesto) segnala(richiesto);
  }

  const [famigliaRichiesta, numeroRichiesto] = (indirizzoIniziale.get('voicing') ?? '').split('-');
  const voicingRichiesto = stessaFamiglia(famigliaRichiesta)[Number(numeroRichiesto) - 1];
  if (voicingRichiesto) {
    scelto = voicingRichiesto;
    dipingi();
  }
}

function prepara() {
  const sezione = document.querySelector('.voicing');
  if (!sezione || sezione.dataset.pronta) return;
  sezione.dataset.pronta = 'si';
  monta(sezione);
}

prepara();
window.addEventListener('page:changed', prepara);
