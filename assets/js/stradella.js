import {
  FILE, PRIMA_COLONNA, ULTIMA_COLONNA, INCLINAZIONE, altezza, conSimboli, leggiAccordo,
  nomeAccordo, nomeNota, notaDelTasto, scriviAccordo, trovaPosizioni
} from './stradella-core.js';

const TESTI = {
  it: {
    sistema: 'sillabe',
    file: ['controbassi', 'bassi', 'maggiori', 'minori', 'settime', 'diminuite'],
    tasto: ['controbasso', 'basso', 'maggiore', 'minore', 'settima', 'diminuita'],
    breve: ['controbasso', 'basso', 'magg', 'min', '7', 'dim'],
    suona: 'Suonano',
    manca: 'Manca',
    inPiu: 'In più',
    posizioni: 'Posizioni',
    nota: 'Nota',
    triade: 'maggiore',
    minore: 'minore',
    gruppi: ['Maggiori', 'Minori', 'Dominanti', 'Altri'],
    mantice: 'mantice',
    terra: '← verso terra',
    mento: 'verso il mento →',
    schema: (nome, tasti) => `Schema dei 120 bassi. Per ${nome} premi: ${tasti}.`,
    ignoto: (testo) => `Non riconosco «${testo}». Prova a scriverlo come Do min7b5, F#maj7 o Sib13.`
  },
  en: {
    sistema: 'lettere',
    file: ['counterbass', 'bass', 'major', 'minor', 'seventh', 'diminished'],
    tasto: ['counterbass', 'bass', 'major', 'minor', 'seventh', 'diminished'],
    breve: ['counterbass', 'bass', 'maj', 'min', '7', 'dim'],
    suona: 'Sounding',
    manca: 'Missing',
    inPiu: 'Added',
    posizioni: 'Positions',
    nota: 'Note',
    triade: 'major',
    minore: 'minor',
    gruppi: ['Major', 'Minor', 'Dominant', 'Other'],
    mantice: 'bellows',
    terra: '← towards the floor',
    mento: 'towards the chin →',
    schema: (nome, tasti) => `120-bass layout. For ${nome} press: ${tasti}.`,
    ignoto: (testo) => `“${testo}” is not a chord I recognise. Try writing it as Cmin7b5, F#maj7 or Bb13.`
  }
};

const RADICI = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];
const TIPI = [
  ['', '6', '6/9', 'maj7', 'maj9', 'maj7#11', 'maj7#5', 'add9'],
  ['min', 'min6', 'min7', 'min9', 'min11', 'min7b5', 'min(maj7)'],
  ['7', '9', '13', '7b9', '7#9', '7b5', '7#5', '7#11', '13b9', '7b9b13', '7alt'],
  ['dim7', 'aug', 'sus4', '7sus4', '9sus4']
];
const INIZIALE = 'Cmin7b5';

const PASSO = 52;
const RIGA = 45;
const RAGGIO = 20;
const MARGINE = 25;
const LARGHEZZA = MARGINE * 2
  + PASSO * (ULTIMA_COLONNA - PRIMA_COLONNA + INCLINAZIONE * (FILE.length - 1));
const ALTEZZA = MARGINE * 2 + RIGA * (FILE.length - 1);
const CON_INCAVO = [-4, 0, 4];

const ascissa = ({ fila, colonna }) => MARGINE + PASSO * (colonna - PRIMA_COLONNA + INCLINAZIONE * fila);
const ordinata = ({ fila }) => MARGINE + RIGA * fila;
const ruolo = ({ fila }) => (fila < 2 ? 'basso' : 'accordo');

function crea(nome, proprieta = {}, ...figli) {
  const elemento = document.createElement(nome);
  Object.entries(proprieta).forEach(([chiave, valore]) => {
    if (chiave in elemento) elemento[chiave] = valore;
    else elemento.setAttribute(chiave, valore);
  });
  elemento.append(...figli);
  return elemento;
}

function disegna(nome, attributi, testo = '') {
  const elemento = document.createElementNS('http://www.w3.org/2000/svg', nome);
  Object.entries(attributi).forEach(([chiave, valore]) => elemento.setAttribute(chiave, valore));
  elemento.textContent = testo;
  return elemento;
}

function creaBottoniera(testi) {
  const schema = disegna('svg', { viewBox: `0 0 ${LARGHEZZA} ${ALTEZZA}`, role: 'img' });
  const tasti = new Map();

  FILE.forEach((_, fila) => {
    for (let colonna = PRIMA_COLONNA; colonna <= ULTIMA_COLONNA; colonna += 1) {
      const tasto = { fila, colonna };
      const gruppo = disegna('g', {
        class: 'tasto', transform: `translate(${ascissa(tasto).toFixed(1)} ${ordinata(tasto)})`
      });
      const scritta = disegna('text', { 'text-anchor': 'middle', dy: '.35em' });
      gruppo.append(disegna('circle', { r: RAGGIO }));
      if (fila === 1 && CON_INCAVO.includes(colonna)) {
        gruppo.append(disegna('circle', { class: 'incavo', r: RAGGIO - 3.5 }));
      }
      gruppo.append(scritta);
      schema.append(gruppo);
      tasti.set(`${fila}/${colonna}`, { tasto, gruppo, scritta });
    }
  });

  const finestra = crea('div', { className: 'bottoniera-finestra' });
  finestra.append(schema);
  const file = crea('div', { className: 'bottoniera-file', 'aria-hidden': 'true' });
  testi.file.forEach((nome, fila) => {
    const voce = crea('span', { textContent: nome });
    voce.style.top = `${(100 * ordinata({ fila })) / ALTEZZA}%`;
    file.append(voce);
  });

  const elemento = crea('div', { className: 'bottoniera' },
    crea('p', { className: 'bottoniera-mantice minuto', textContent: testi.mantice }),
    file,
    finestra,
    crea('p', { className: 'bottoniera-verso minuto' },
      crea('span', { textContent: testi.terra }), crea('span', { textContent: testi.mento })));

  return { elemento, schema, finestra, tasti };
}

function monta(sezione) {
  const lingua = document.documentElement.lang === 'en' ? 'en' : 'it';
  const testi = TESTI[lingua];
  const parametro = sezione.dataset.parametro;
  const modulo = sezione.querySelector('.stradella-cerca');
  const campo = modulo.querySelector('input');
  const avviso = sezione.querySelector('.stradella-avviso');
  const esito = sezione.querySelector('.stradella-esito');
  const scelte = sezione.querySelector('.stradella-scelte');
  const bottoniera = creaBottoniera(testi);

  let sistema = testi.sistema;
  let accordo = null;
  let posizioni = [];
  let indice = 0;
  let scritto = '';
  let radiceScelta = null;
  let radiceSottintesa = null;
  let attesaAvviso = 0;
  let attesaIndirizzo = 0;

  const leggi = (testo) => leggiAccordo(testo, { lingua, radice: radiceSottintesa });
  const nomeTasto = (tasto) => nomeNota(notaDelTasto({
    ...tasto, fila: Math.min(tasto.fila, 1)
  }), sistema);
  const unisci = (voci) => voci
    .map(({ nota, grado }) => `${nomeNota(nota, sistema)} (${conSimboli(grado)})`).join(', ');

  function dipingiTasti() {
    const { tasti } = posizioni[indice];
    bottoniera.tasti.forEach(({ tasto, gruppo, scritta }) => {
      const premuto = tasti.some((t) => t.fila === tasto.fila && t.colonna === tasto.colonna);
      gruppo.setAttribute('class', premuto ? `tasto premuto ${ruolo(tasto)}` : 'tasto');
      scritta.textContent = nomeTasto(tasto);
    });
    const elenco = tasti.map((tasto) => `${nomeTasto(tasto)} ${testi.tasto[tasto.fila]}`).join(', ');
    bottoniera.schema.setAttribute('aria-label', testi.schema(nomeAccordo(accordo, sistema), elenco));
  }

  function inquadra(dolce) {
    const { finestra, schema } = bottoniera;
    const ascisse = posizioni[indice].tasti.map(ascissa);
    const centro = (Math.min(...ascisse) + Math.max(...ascisse)) / 2;
    const scala = schema.getBoundingClientRect().width / LARGHEZZA;
    const fermo = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    finestra.scrollTo({
      left: centro * scala - finestra.clientWidth / 2,
      behavior: dolce && !fermo ? 'smooth' : 'auto'
    });
  }

  function dipingiEsito() {
    const { tasti, note, mancanti, inPiu } = posizioni[indice];
    esito.querySelector('h2').textContent = nomeAccordo(accordo, sistema);
    esito.querySelector('.stradella-tasti').replaceChildren(...tasti.map((tasto) => crea(
      'li', { className: ruolo(tasto) },
      crea('strong', { textContent: nomeTasto(tasto) }), ` ${testi.tasto[tasto.fila]}`
    )));

    const righe = [[testi.suona, note], [testi.manca, mancanti], [testi.inPiu, inPiu]]
      .filter(([, voci]) => voci.length)
      .map(([titolo, voci]) => `${titolo} ${unisci(voci)}.`);
    esito.querySelector('.stradella-note').textContent = righe.join(' ');

    const elenco = esito.querySelector('.stradella-posizioni');
    elenco.hidden = posizioni.length < 2;
    elenco.querySelector('div').replaceChildren(...posizioni.map((posizione, numero) => crea('button', {
      type: 'button',
      textContent: posizione.tasti
        .map((tasto) => `${nomeTasto(tasto)} ${testi.breve[tasto.fila]}`).join(' + '),
      'aria-pressed': String(numero === indice),
      onclick: () => {
        indice = numero;
        dipingi(true);
        elenco.querySelectorAll('button')[numero].focus();
      }
    })));
  }

  function dipingiScelte() {
    const suffisso = accordo.basso ? null : accordo.suffisso;
    scelte.querySelectorAll('[data-radice]').forEach((tasto) => {
      const { radice } = leggiAccordo(tasto.dataset.radice, { lingua: 'en' });
      tasto.textContent = nomeNota(radice, sistema);
      tasto.setAttribute('aria-pressed', String(altezza(radice) === altezza(accordo.radice)));
    });
    scelte.querySelectorAll('[data-tipo]').forEach((tasto) => {
      tasto.setAttribute('aria-pressed', String(tasto.dataset.tipo === suffisso));
    });
    modulo.querySelectorAll('[data-sistema]').forEach((tasto) => {
      tasto.setAttribute('aria-pressed', String(tasto.dataset.sistema === sistema));
    });
  }

  function dipingi(dolce) {
    dipingiEsito();
    dipingiTasti();
    dipingiScelte();
    inquadra(dolce);
  }

  function ricordaIndirizzo() {
    clearTimeout(attesaIndirizzo);
    attesaIndirizzo = setTimeout(() => {
      if (!sezione.isConnected) return;
      const indirizzo = new URL(location.href);
      indirizzo.searchParams.set(parametro, scriviAccordo(accordo, 'lettere'));
      history.replaceState(history.state, '', indirizzo);
    }, 400);
  }

  function compila(testo) {
    campo.value = testo;
    scritto = testo;
  }

  function mostra(nuovo, { scrivi = true, dolce = true } = {}) {
    clearTimeout(attesaAvviso);
    avviso.hidden = true;
    const trovate = trovaPosizioni(nuovo);
    if (!trovate.length) return false;
    accordo = nuovo;
    posizioni = trovate;
    indice = 0;
    if (scrivi) {
      compila(scriviAccordo(accordo, sistema));
      radiceScelta = accordo.radice;
    }
    dipingi(dolce);
    return true;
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
      return false;
    }
    const letto = leggi(testo);
    if (letto && mostra(letto, { scrivi: false })) {
      ricordaIndirizzo();
      return true;
    }
    if (subito) segnala(testo);
    else attesaAvviso = setTimeout(() => segnala(testo), 700);
    return false;
  }

  function digita() {
    const testo = campo.value.trim();
    const daCapo = !scritto || testo[0] !== scritto[0];
    const allungato = testo.length > scritto.length;
    scritto = testo;
    if (daCapo) radiceSottintesa = radiceScelta;
    if (cerca(false) && (daCapo || allungato)) radiceScelta = accordo.radice;
  }

  function scegli(radice, suffisso) {
    const letto = leggiAccordo(radice + suffisso, { lingua: 'en' });
    if (letto && mostra(letto)) ricordaIndirizzo();
  }

  const gruppo = (titolo, tasti) => crea('div', { className: 'stradella-gruppo', role: 'group', 'aria-label': titolo },
    crea('span', { className: 'minuto', textContent: titolo }), crea('div', {}, ...tasti));
  const nomeTipo = (tipo) => ({ '': testi.triade, min: testi.minore })[tipo] ?? conSimboli(tipo);

  scelte.replaceChildren(
    gruppo(testi.nota, RADICI.map((radice) => crea('button', {
      type: 'button', 'data-radice': radice, onclick: () => scegli(radice, accordo.suffisso)
    }))),
    ...TIPI.map((tipi, numero) => gruppo(testi.gruppi[numero], tipi.map((tipo) => crea('button', {
      type: 'button', 'data-tipo': tipo, textContent: nomeTipo(tipo),
      onclick: () => scegli(scriviAccordo({ radice: accordo.radice, suffisso: '' }, 'lettere'), tipo)
    }))))
  );

  modulo.addEventListener('submit', (event) => {
    event.preventDefault();
    cerca(true);
  });
  campo.addEventListener('input', digita);
  modulo.querySelectorAll('[data-sistema]').forEach((tasto) => {
    tasto.addEventListener('click', () => {
      sistema = tasto.dataset.sistema;
      if (campo.value && leggi(campo.value)) compila(scriviAccordo(accordo, sistema));
      dipingi(false);
    });
  });

  esito.querySelector('.stradella-bottoniera').replaceChildren(bottoniera.elemento);
  esito.hidden = false;
  scelte.hidden = false;

  const richiesto = new URLSearchParams(location.search).get(parametro);
  const iniziale = richiesto && leggiAccordo(richiesto, { lingua });
  if (!(iniziale && mostra(iniziale, { dolce: false }))) {
    mostra(leggiAccordo(INIZIALE), { scrivi: false, dolce: false });
    radiceScelta = accordo.radice;
    if (richiesto) {
      compila(richiesto);
      segnala(richiesto);
    }
  }
}

function prepara() {
  const sezione = document.querySelector('.stradella');
  if (!sezione || sezione.dataset.pronta) return;
  sezione.dataset.pronta = 'si';
  monta(sezione);
}

prepara();
window.addEventListener('page:changed', prepara);
