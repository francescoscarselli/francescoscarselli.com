import {
  BOTTONIERE, INCLINAZIONE, altezza, conSimboli, leggiAccordo,
  nomeAccordo, nomeNota, notaDelTasto, passiDellAscolto, scriviAccordo, trovaPosizioni, vociDeiPassi
} from './stradella-core.js?v=e68483ce';
import { ferma, suona } from './stradella-suono.js?v=dbe76927';

const TESTI = {
  it: {
    sistema: 'lettere',
    file: ['contr.', 'bassi', 'M', 'm', '7', 'dim'],
    tasto: ['controbasso', 'basso', 'maggiore', 'minore', 'settima', 'diminuita'],
    breve: ['controbasso', 'basso', 'magg', 'min', '7', 'dim'],
    suona: 'Suonano',
    manca: 'Manca',
    inPiu: 'In più',
    ascolta: 'Ascolta',
    ferma: 'Ferma',
    facoltativo: (fila) => (fila < 4 ? 'facoltativo' : 'facoltativa'),
    completa: (aggiunge, ripete) => `Il tasto facoltativo ${[
      aggiunge && `aggiunge ${aggiunge}`, ripete && `raddoppia ${ripete}`
    ].filter(Boolean).join(' e ')}.`,
    registro: 'Con più bassi insieme conviene un registro a una voce.',
    posizioni: 'Posizioni',
    nota: 'Nota',
    tipo: 'Accordo',
    altro: 'altro',
    triade: 'maggiore',
    minore: 'minore',
    gruppi: ['Maggiori', 'Minori', 'Dominanti', 'Altri'],
    aiuto: 'Qui sotto trovi gli accordi più usati. Nel campo puoi scriverne altri, per esempio C13♯11 o Cmaj13.',
    mantice: 'mantice',
    terra: '↓ verso terra',
    mento: '↑ verso il mento',
    parametroBassi: 'bassi',
    schema: (bassi, nome, tasti) => `Schema dei ${bassi} bassi. Per ${nome} premi: ${tasti}.`,
    nessuna: (bassi) => `Su ${bassi} bassi non c'è una posizione comoda per questo accordo.`,
    ignoto: (testo) => `Non riconosco «${testo}». Prova a scriverlo come Cmin7b5, F#maj7 o Sib13.`
  },
  en: {
    sistema: 'lettere',
    file: ['ctr.', 'bass', 'M', 'm', '7', 'dim'],
    tasto: ['counterbass', 'bass', 'major', 'minor', 'seventh', 'diminished'],
    breve: ['counterbass', 'bass', 'maj', 'min', '7', 'dim'],
    suona: 'Sounding',
    manca: 'Missing',
    inPiu: 'Added',
    ascolta: 'Listen',
    ferma: 'Stop',
    facoltativo: () => 'optional',
    completa: (aggiunge, ripete) => `The optional button ${[
      aggiunge && `adds ${aggiunge}`, ripete && `doubles ${ripete}`
    ].filter(Boolean).join(' and ')}.`,
    registro: 'With several bass notes at once, a single-reed register works best.',
    posizioni: 'Positions',
    nota: 'Note',
    tipo: 'Chord',
    altro: 'other',
    triade: 'major',
    minore: 'minor',
    gruppi: ['Major', 'Minor', 'Dominant', 'Other'],
    aiuto: 'The most common chords are listed below. You can type others in the field, such as C13♯11 or Cmaj13.',
    mantice: 'bellows',
    terra: '↓ towards the floor',
    mento: '↑ towards the chin',
    parametroBassi: 'bass',
    schema: (bassi, nome, tasti) => `${bassi}-bass layout. For ${nome} press: ${tasti}.`,
    nessuna: (bassi) => `There is no comfortable position for this chord on ${bassi} bass.`,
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
const INIZIALE = leggiAccordo('Cmin7b5');
const BASSI_INIZIALI = 120;
const TENUTA = 1.9;
const FUORI_ELENCO = '?';

const PASSO = 44;
const RIGA = 45;
const RAGGIO = 20;
const MARGINE = 25;
const ALTEZZA_ANTEPRIMA = 430;
const CON_INCAVO = [-4, 0, 4];

const ascissa = ({ fila }) => MARGINE + RIGA * fila;
const ruolo = ({ fila }) => (fila < 2 ? 'basso' : 'accordo');
const linguaPagina = () => (document.documentElement.lang === 'en' ? 'en' : 'it');
const tastiInVista = ({ tasti, facoltativo }) => (facoltativo ? [...tasti, facoltativo.tasto] : tasti);
const nomeDelTasto = (tasto, sistema) => nomeNota(
  notaDelTasto({ ...tasto, fila: Math.min(tasto.fila, 1) }), sistema
);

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

function creaBottoniera(testi, bassi) {
  const { prima, ultima, file: quanteFile } = BOTTONIERE[bassi];
  const cima = ultima + INCLINAZIONE * (quanteFile - 1);
  const ordinata = ({ fila, colonna }) => MARGINE + PASSO * (cima - colonna - INCLINAZIONE * fila);
  const larghezza = MARGINE + ascissa({ fila: quanteFile - 1 });
  const alta = MARGINE + ordinata({ fila: 0, colonna: prima });
  const schema = disegna('svg', { viewBox: `0 0 ${larghezza} ${alta}`, role: 'img' });
  const tasti = new Map();

  for (let fila = 0; fila < quanteFile; fila += 1) {
    for (let colonna = prima; colonna <= ultima; colonna += 1) {
      const tasto = { fila, colonna };
      const gruppo = disegna('g', {
        class: 'tasto', transform: `translate(${ascissa(tasto)} ${ordinata(tasto).toFixed(1)})`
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
  }

  const file = crea('div', { className: 'bottoniera-file', 'aria-hidden': 'true' });
  testi.file.slice(0, quanteFile).forEach((nome, fila) => {
    const voce = crea('span', { textContent: nome });
    voce.style.left = `${(100 * ascissa({ fila })) / larghezza}%`;
    file.append(voce);
  });

  const elemento = crea('div', { className: 'bottoniera' },
    crea('p', { className: 'minuto', textContent: testi.mento }),
    file,
    crea('p', { className: 'bottoniera-mantice minuto', textContent: testi.mantice }),
    schema,
    crea('p', { className: 'minuto', textContent: testi.terra }));
  elemento.style.setProperty('--larghezza', larghezza);

  const centro = (premuti) => {
    const altezze = premuti.map(ordinata);
    return (Math.min(...altezze) + Math.max(...altezze)) / 2;
  };

  return { bassi, elemento, schema, tasti, larghezza, centro };
}

function accendi({ bassi, schema, tasti: disegnati }, accordo, { tasti, facoltativo }, sistema, testi) {
  disegnati.forEach(({ tasto, gruppo, scritta }) => {
    const stesso = (altro) => altro?.fila === tasto.fila && altro.colonna === tasto.colonna;
    const stato = tasti.some(stesso) ? `tasto premuto ${ruolo(tasto)}` : 'tasto';
    gruppo.setAttribute('class', stesso(facoltativo?.tasto) ? 'tasto facoltativo' : stato);
    scritta.textContent = nomeDelTasto(tasto, sistema);
  });
  const esteso = (tasto) => `${nomeDelTasto(tasto, sistema)} ${testi.tasto[tasto.fila]}`;
  const elenco = tasti.map(esteso)
    .concat(facoltativo ? `${esteso(facoltativo.tasto)} (${testi.facoltativo(facoltativo.tasto.fila)})` : []).join(', ');
  schema.setAttribute('aria-label', tasti.length
    ? testi.schema(bassi, nomeAccordo(accordo, sistema), elenco) : testi.nessuna(bassi));
}

function montaAnteprima(figura) {
  const testi = TESTI[linguaPagina()];
  const accordo = leggiAccordo(figura.dataset.accordo);
  const [posizione] = trovaPosizioni(accordo);
  const bottoniera = creaBottoniera(testi, BASSI_INIZIALI);
  accendi(bottoniera, accordo, posizione, testi.sistema, testi);
  const alto = bottoniera.centro(tastiInVista(posizione)) - ALTEZZA_ANTEPRIMA / 2;
  bottoniera.schema.setAttribute('viewBox', `0 ${alto} ${bottoniera.larghezza} ${ALTEZZA_ANTEPRIMA}`);
  figura.prepend(bottoniera.schema);
}

function monta(sezione) {
  const lingua = linguaPagina();
  const testi = TESTI[lingua];
  const parametro = sezione.dataset.parametro;
  const modulo = sezione.querySelector('.stradella-cerca');
  const campo = modulo.querySelector('input');
  const avviso = sezione.querySelector('.stradella-avviso');
  const quadro = sezione.querySelector('.stradella-schema');
  const esito = sezione.querySelector('.stradella-esito');
  const scelte = sezione.querySelector('.stradella-scelte');
  const ascolti = sezione.querySelectorAll('.stradella-ascolta');
  const indirizzoIniziale = new URLSearchParams(location.search);

  let bottoniera = null;
  let sistema = testi.sistema;
  let sistemaSottinteso = testi.sistema;
  let accordo = null;
  let posizioni = [];
  let indice = 0;
  let scritto = '';
  let radiceScelta = null;
  let radiceSottintesa = null;
  let attesaAvviso = 0;
  let attesaIndirizzo = 0;
  let inAscolto = false;
  let attese = [];

  const leggi = (testo) => leggiAccordo(testo, { lingua, radice: radiceSottintesa });
  const nomeTasto = (tasto) => nomeDelTasto(tasto, sistema);
  const unisci = (voci) => voci
    .map(({ nota, grado }) => `${nomeNota(nota, sistema)} (${conSimboli(grado)})`).join(', ');

  function montaBottoniera(bassi) {
    bottoniera = creaBottoniera(testi, bassi);
    quadro.querySelector('.stradella-bottoniera').replaceChildren(bottoniera.elemento);
  }

  const posizione = () => posizioni[indice] ?? { tasti: [], note: [], mancanti: [], inPiu: [] };

  function dipingiEsito() {
    const { tasti, note, mancanti, inPiu, facoltativo } = posizione();
    const voceTasto = (tasto, classe, coda = '') => crea('li', { className: classe },
      crea('strong', { textContent: nomeTasto(tasto) }), ` ${testi.tasto[tasto.fila]}${coda}`);
    esito.querySelector('h2').textContent = nomeAccordo(accordo, sistema);
    esito.querySelector('.stradella-tasti').replaceChildren(
      ...tasti.map((tasto) => voceTasto(tasto, ruolo(tasto))),
      ...(facoltativo ? [voceTasto(facoltativo.tasto, 'facoltativo', ` (${testi.facoltativo(facoltativo.tasto.fila)})`)] : [])
    );

    const righe = [[testi.suona, note], [testi.manca, mancanti], [testi.inPiu, inPiu]]
      .filter(([, voci]) => voci.length)
      .map(([titolo, voci]) => `${titolo} ${unisci(voci)}.`);
    if (facoltativo) righe.push(testi.completa(unisci(facoltativo.aggiunge), unisci(facoltativo.ripete)));
    const piuBassi = tasti.filter(({ fila }) => fila < 2).length > 1;
    esito.querySelector('.stradella-note').textContent = tasti.length
      ? righe.join(' ') + (piuBassi ? `\n${testi.registro}` : '') : testi.nessuna(bottoniera.bassi);

    const elenco = esito.querySelector('.stradella-posizioni');
    elenco.hidden = posizioni.length < 2;
    elenco.querySelector('div').replaceChildren(...posizioni.map((proposta, numero) => crea('button', {
      type: 'button',
      textContent: proposta.tasti
        .map((tasto) => `${nomeTasto(tasto)} ${testi.breve[tasto.fila]}`).join(' + '),
      'aria-pressed': String(numero === indice),
      onclick: () => {
        zittisci();
        indice = numero;
        dipingi();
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
    [...menuNota.options].forEach((voce) => {
      const { radice } = leggiAccordo(voce.value, { lingua: 'en' });
      voce.textContent = nomeNota(radice, sistema);
      voce.selected = altezza(radice) === altezza(accordo.radice);
    });
    menuTipo.value = TIPI.flat().includes(suffisso) ? suffisso : FUORI_ELENCO;
    modulo.querySelectorAll('[data-sistema]').forEach((tasto) => {
      tasto.setAttribute('aria-pressed', String(tasto.dataset.sistema === sistema));
    });
    quadro.querySelectorAll('[data-bassi]').forEach((tasto) => {
      tasto.setAttribute('aria-pressed', String(Number(tasto.dataset.bassi) === bottoniera.bassi));
    });
  }

  function segnaAscolto(acceso) {
    inAscolto = acceso;
    const nome = acceso ? testi.ferma : testi.ascolta;
    ascolti.forEach((ascolto) => {
      ascolto.classList.toggle('in-ascolto', acceso);
      ascolto.setAttribute('aria-label', nome);
      ascolto.querySelector('span').textContent = nome;
    });
  }

  function zittisci() {
    if (!inAscolto) return;
    ferma();
    attese.forEach(clearTimeout);
    attese = [];
    bottoniera.tasti.forEach(({ gruppo }) => gruppo.classList.remove('suona'));
    segnaAscolto(false);
  }

  function ascolta() {
    if (inAscolto) {
      zittisci();
      return;
    }
    const passi = passiDellAscolto(posizione());

    document.querySelector('.barra:not(.in-pausa):not(.in-uscita) .barra-play')?.click();
    const durata = passi[passi.length - 1].dopo + TENUTA;
    suona(vociDeiPassi(passi), durata);
    segnaAscolto(true);
    const illumina = (premuti) => premuti.forEach(({ fila, colonna }) => {
      bottoniera.tasti.get(`${fila}/${colonna}`).gruppo.classList.add('suona');
    });
    attese = [
      ...passi.map(({ tasti: premuti, dopo }) => setTimeout(illumina, dopo * 1000, premuti)),
      setTimeout(zittisci, durata * 1000 + 250)
    ];
  }

  function dipingi() {
    dipingiEsito();
    accendi(bottoniera, accordo, posizione(), sistema, testi);
    dipingiScelte();
  }

  function ricordaIndirizzo() {
    clearTimeout(attesaIndirizzo);
    attesaIndirizzo = setTimeout(() => {
      if (!sezione.isConnected) return;
      const indirizzo = new URL(location.href);
      indirizzo.searchParams.set(parametro, scriviAccordo(accordo, sistema));
      if (bottoniera.bassi === BASSI_INIZIALI) indirizzo.searchParams.delete(testi.parametroBassi);
      else indirizzo.searchParams.set(testi.parametroBassi, bottoniera.bassi);
      history.replaceState(history.state, '', indirizzo);
    }, 400);
  }

  function compila(testo) {
    campo.value = testo;
    scritto = testo;
  }

  function mostra(nuovo, { scrivi = true } = {}) {
    zittisci();
    clearTimeout(attesaAvviso);
    avviso.hidden = true;
    accordo = nuovo;
    posizioni = trovaPosizioni(nuovo, { bassi: bottoniera.bassi });
    indice = 0;
    if (scrivi) {
      compila(scriviAccordo(accordo, sistema));
      radiceScelta = accordo.radice;
    }
    dipingi();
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
    if (letto) {
      sistema = (testo.length > 1 && letto.sistema) || sistemaSottinteso;
      mostra(letto, { scrivi: false });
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
    if (daCapo) {
      radiceSottintesa = radiceScelta;
      sistemaSottinteso = sistema;
    }
    if (cerca(false) && (daCapo || allungato)) radiceScelta = accordo.radice;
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

  ascolti.forEach((ascolto) => ascolto.addEventListener('click', ascolta));
  modulo.addEventListener('submit', (event) => {
    event.preventDefault();
    cerca(true);
  });
  campo.addEventListener('input', digita);
  modulo.querySelectorAll('[data-sistema]').forEach((tasto) => {
    tasto.addEventListener('click', () => {
      zittisci();
      sistema = tasto.dataset.sistema;
      sistemaSottinteso = sistema;
      if (campo.value && leggi(campo.value)) compila(scriviAccordo(accordo, sistema));
      dipingi();
      ricordaIndirizzo();
    });
  });

  quadro.querySelectorAll('[data-bassi]').forEach((tasto) => {
    tasto.addEventListener('click', () => {
      zittisci();
      montaBottoniera(Number(tasto.dataset.bassi));
      mostra(accordo, { scrivi: false });
      ricordaIndirizzo();
    });
  });

  const bassiRichiesti = Number(indirizzoIniziale.get(testi.parametroBassi));
  montaBottoniera(BOTTONIERE[bassiRichiesti] ? bassiRichiesti : BASSI_INIZIALI);
  segnaAscolto(false);
  quadro.hidden = false;
  esito.hidden = false;
  scelte.hidden = false;

  const richiesto = indirizzoIniziale.get(parametro);
  const iniziale = richiesto && leggiAccordo(richiesto, { lingua, radice: INIZIALE.radice });
  if (iniziale) {
    sistema = iniziale.sistema ?? sistema;
    mostra(iniziale);
  }
  else {
    mostra(INIZIALE, { scrivi: false });
    radiceScelta = accordo.radice;
    if (richiesto) {
      compila(richiesto);
      segnala(richiesto);
    }
  }
}

function prepara() {
  ferma();
  document.querySelectorAll('.stradella-anteprima:not(:has(svg))').forEach(montaAnteprima);

  const sezione = document.querySelector('.stradella:not(.voicing)');
  if (!sezione || sezione.dataset.pronta) return;
  sezione.dataset.pronta = 'si';
  monta(sezione);
}

prepara();
window.addEventListener('page:changed', prepara);
