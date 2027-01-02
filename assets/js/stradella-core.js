const LETTERE = ['C', 'D', 'E', 'F', 'G', 'A', 'B'];
const SILLABE = ['Do', 'Re', 'Mi', 'Fa', 'Sol', 'La', 'Si'];
const SEMITONI = [0, 2, 4, 5, 7, 9, 11];
const QUINTE = [0, 2, 4, -1, 1, 3, 5];
const ORDINE_QUINTE = [3, 0, 4, 1, 5, 2, 6];

export const BOTTONIERE = {
  120: { prima: -9, ultima: 10, file: 6 },
  96: { prima: -7, ultima: 8, file: 6 },
  80: { prima: -7, ultima: 8, file: 5 }
};
export const INCLINAZIONE = 0.42;
const PASSO_FILE = 0.85;

export const FILE = [
  { id: 'controbasso', intervalli: [4] },
  { id: 'basso', intervalli: [0] },
  { id: 'maggiore', intervalli: [0, 4, 7] },
  { id: 'minore', intervalli: [0, 3, 7] },
  { id: 'settima', intervalli: [0, 4, 10] },
  { id: 'diminuito', intervalli: [0, 3, 9] }
];

const GRADI = {
  '1': [0, 0],
  'b9': [1, 1], '2': [1, 2], '9': [1, 2], '#9': [1, 3],
  'b3': [2, 3], '3': [2, 4],
  '4': [3, 5], '11': [3, 5], '#11': [3, 6],
  'b5': [4, 6], '5': [4, 7], '#5': [4, 8],
  'b13': [5, 8], '6': [5, 9], '13': [5, 9],
  'bb7': [6, 9], 'b7': [6, 10], '7': [6, 11]
};

const ORDINE_ALTERAZIONI = ['b5', '#5', 'b9', '#9', '#11', 'b13'];

const resto = (valore, modulo) => ((valore % modulo) + modulo) % modulo;

export const altezza = (nota) => resto(SEMITONI[nota.lettera] + nota.alterazione, 12);

const quintaDi = (nota) => QUINTE[nota.lettera] + 7 * nota.alterazione;

const altezzaDaQuinta = (quinta) => resto(quinta * 7, 12);

function notaDaQuinta(quinta) {
  return {
    lettera: ORDINE_QUINTE[resto(quinta + 1, 7)],
    alterazione: Math.floor((quinta + 1) / 7)
  };
}

export function notaDelGrado(radice, grado) {
  const [passi, semitoni] = GRADI[grado];
  const lettera = (radice.lettera + passi) % 7;
  const naturale = resto(SEMITONI[lettera] - altezza(radice), 12);
  return { lettera, alterazione: resto(semitoni - naturale + 6, 12) - 6 };
}

export function nomeNota(nota, sistema) {
  const nome = (sistema === 'sillabe' ? SILLABE : LETTERE)[nota.lettera];
  return nome + (nota.alterazione < 0 ? '♭' : '♯').repeat(Math.abs(nota.alterazione));
}

export const conSimboli = (testo) => testo.replace(/#/g, '♯').replace(/b(?=[b\d])/g, '♭');

export function notaDelTasto(tasto) {
  return notaDaQuinta(tasto.fila === 0 ? tasto.colonna + 4 : tasto.colonna);
}

export function suoniDelTasto(tasto) {
  const base = altezzaDaQuinta(tasto.colonna);
  return FILE[tasto.fila].intervalli.map((intervallo) => resto(base + intervallo, 12));
}

const REGISTRI_BASSI = [[28, .9], [40, .8], [52, .4]];
const REGISTRI_ACCORDI = [[55, .5], [67, .22]];

const PRIMO_ACCORDO = .45;
const ACCORDO_SEGUENTE = .7;
const PRIMA_DEL_FACOLTATIVO = 1.25;

export function passiDellAscolto({ tasti, facoltativo }) {
  const accordi = tasti.filter(({ fila }) => fila > 1);
  const passi = [
    { tasti: tasti.filter(({ fila }) => fila < 2), dopo: 0 },
    ...accordi.map((tasto, numero) => ({
      tasti: [tasto], dopo: PRIMO_ACCORDO + ACCORDO_SEGUENTE * numero
    }))
  ];
  if (facoltativo) {
    passi.push({ tasti: [facoltativo.tasto], dopo: passi[passi.length - 1].dopo + PRIMA_DEL_FACOLTATIVO });
  }
  return passi;
}

export function vociDeiPassi(passi) {
  const sentite = new Set();
  return passi.map(({ tasti, dopo }) => {
    const voci = tasti.flatMap((tasto) => {
      const registri = tasto.fila < 2 ? REGISTRI_BASSI : REGISTRI_ACCORDI;
      return suoniDelTasto(tasto).flatMap((suono) => registri.map(([base, forza]) => (
        { base, forza, midi: base + resto(suono - base, 12) }
      )));
    });
    return {
      dopo,
      voci: voci.filter(({ base, midi }) => {
        const ancia = `${base}/${midi}`;
        return !sentite.has(ancia) && sentite.add(ancia);
      }).map(({ forza, midi }) => ({ forza, midi }))
    };
  });
}

function pulisci(testo) {
  return testo
    .replace(/♭/g, 'b')
    .replace(/♯/g, '#')
    .replace(/[Δ△]/g, 'maj')
    .replace(/[øØ]/g, 'm7b5')
    .replace(/[°º]/g, 'dim')
    .replace(/[–−]/g, '-')
    .replace(/\s*(diesis|sharp)\s*/gi, '#')
    .replace(/\s*(bemolle|flat)\s*/gi, 'b')
    .replace(/settima|seventh/gi, '7')
    .replace(/sesta|sixth/gi, '6')
    .replace(/nona|ninth/gi, '9')
    .replace(/undicesima|eleventh/gi, '11')
    .replace(/tredicesima|thirteenth/gi, '13')
    .replace(/\(\s*(?=[b#])/g, '|')
    .replace(/[\s(),[\]]/g, '');
}

function radiciPossibili(testo, lingua) {
  const sistemi = lingua === 'en' ? [LETTERE, SILLABE] : [SILLABE, LETTERE];
  const trovate = [];
  for (const nomi of sistemi) {
    nomi.forEach((nome, lettera) => {
      if (!testo.toLowerCase().startsWith(nome.toLowerCase())) return;
      const coda = testo.slice(nome.length);
      const segni = coda.match(/^(#{1,2}|b{1,2})/)?.[0] ?? '';
      for (let quanti = segni.length; quanti >= 0; quanti -= 1) {
        trovate.push({
          nota: { lettera, alterazione: segni[0] === 'b' ? -quanti : quanti },
          sistema: nomi === SILLABE ? 'sillabe' : 'lettere',
          coda: coda.slice(quanti)
        });
      }
    });
  }
  return trovate;
}

const SIMBOLI = [
  ['semidiminuito', /^(?:semidiminuit[oa]|semidim|halfdiminished|half-diminished|halfdim|hdim)7?/],
  ['diminuito', /^(?:diminuit[oa]|diminished|dim|o(?=7|$))7?/],
  ['aumentato', /^(?:aumentat[oa]|augmented|aug|aum)/],
  ['alterato', /^7?(?:alterat[oa]|altered|alt)/],
  ['dominante', /^(?:7dominante|dominante|dominant|dom)7?/],
  ['maggiore', /^(?:maggiore|major|magg|maj|ma)/],
  ['minore', /^(?:minore|minor|min|mi|m)/],
  ['sospeso', /^(?:sospes[oa]|sus)([24]?)/],
  ['aggiunta', /^(?:add|agg)(9|2|11|4|6|13)/],
  ['segnoDopo', /^(5|9|11|13)([+-])(?!\d)/],
  ['segnoPrima', /^([b#+-])(5|9|11|13|4|6)/],
  ['numero', /^(13|11|9|7|6)/],
  ['piu', /^\+/]
];

function leggiSuffisso(grezzo, lingua) {
  let testo = grezzo.replace(/\|/g, '').replace(/M(?![aAiI])/g, 'maj').toLowerCase();
  const stato = {
    minore: false, maggiore: false, diminuito: false, alterato: false, sospeso: null,
    quinte: new Set(), sesta: false, settima: null, estensione: 0, tensioni: new Set()
  };

  const altera = (segno, numero) => {
    const grado = ({ 4: '11', 6: '13' })[numero] ?? numero;
    const scritto = ('+#'.includes(segno) ? '#' : 'b') + grado;
    if (grado === '5') stato.quinte.add(scritto);
    else if (GRADI[scritto]) stato.tensioni.add(scritto);
    else return false;
    return true;
  };

  if (testo.startsWith('-')) {
    stato.minore = true;
    testo = testo.slice(1);
  } else if (/^\+(?!5)/.test(testo)) {
    stato.quinte.add('#5');
    testo = testo.slice(1);
  }

  while (testo) {
    const trovato = SIMBOLI
      .map(([tipo, forma]) => [tipo, testo.match(forma)])
      .find(([, esito]) => esito);
    if (!trovato) return null;
    const [tipo, [intero, primo, secondo]] = trovato;
    testo = testo.slice(intero.length);

    if (tipo === 'semidiminuito') {
      stato.minore = true;
      stato.settima = 'b7';
      stato.quinte.add('b5');
    } else if (tipo === 'diminuito') stato.diminuito = true;
    else if (tipo === 'aumentato') stato.quinte.add('#5');
    else if (tipo === 'alterato') stato.alterato = true;
    else if (tipo === 'dominante') stato.settima = 'b7';
    else if (tipo === 'maggiore') {
      stato.maggiore = true;
      if (stato.settima) stato.settima = '7';
    } else if (tipo === 'minore') stato.minore = true;
    else if (tipo === 'sospeso') stato.sospeso = primo || '4';
    else if (tipo === 'aggiunta') {
      if (primo === '6') stato.sesta = true;
      else stato.tensioni.add(({ 2: '9', 4: '11' })[primo] ?? primo);
    } else if (tipo === 'segnoDopo') {
      if (!altera(secondo, primo)) return null;
    } else if (tipo === 'segnoPrima') {
      if (!altera(primo, secondo)) return null;
    } else if (tipo === 'piu') {
      if (stato.settima && lingua !== 'en') stato.settima = '7';
      else stato.quinte.add('#5');
    } else if (primo === '6') stato.sesta = true;
    else if (primo !== '7' && (stato.settima || stato.sesta)) stato.tensioni.add(primo);
    else {
      stato.settima = stato.maggiore ? '7' : 'b7';
      if (primo !== '7') stato.estensione = Number(primo);
    }
  }
  return stato;
}

function gradiDelloStato(stato) {
  const esito = { obbligatori: ['1'], facoltativi: [], tollerati: [], gruppi: [] };
  const { obbligatori, facoltativi, tollerati } = esito;

  if (stato.diminuito) {
    obbligatori.push('b3', 'bb7');
    facoltativi.push('b5');
    return esito;
  }
  if (stato.alterato) {
    obbligatori.push('3', 'b7');
    esito.gruppi.push(['b9', '#9'], ['b5', '#5']);
    return esito;
  }

  const alterate = [...stato.tensioni];
  const haNona = alterate.some((grado) => grado.endsWith('9'));
  const haUndicesima = alterate.some((grado) => grado.endsWith('11'));
  const haTredicesima = alterate.some((grado) => grado.endsWith('13'));
  const undicesimaDominante = stato.estensione === 11 && stato.settima === 'b7' && !stato.minore;

  if (stato.sospeso) obbligatori.push(stato.sospeso);
  else if (!undicesimaDominante) obbligatori.push(stato.minore ? 'b3' : '3');

  if (stato.quinte.size) obbligatori.push(...stato.quinte);
  else if (stato.settima || (stato.sesta && (haNona || !stato.minore))) facoltativi.push('5');
  else obbligatori.push('5');

  if (stato.sesta) obbligatori.push('6');
  if (stato.settima) obbligatori.push(stato.settima);

  if (stato.estensione >= 9 && !haNona) {
    (stato.estensione === 9 ? obbligatori : facoltativi).push('9');
  }
  if (stato.estensione === 11 && !haUndicesima && stato.sospeso !== '4') obbligatori.push('11');
  if (stato.estensione === 13) {
    if (stato.minore && !haUndicesima) facoltativi.push('11');
    if (!haTredicesima) obbligatori.push('13');
  }
  obbligatori.push(...alterate);

  const semidiminuito = stato.minore && stato.quinte.has('b5');
  if ((stato.settima || stato.sesta) && stato.estensione < 9 && !haNona
    && stato.sospeso !== '2' && !semidiminuito) tollerati.push('9');
  if (stato.sesta && haNona && !stato.minore) tollerati.push('7');
  return esito;
}

function scriviSuffisso(stato) {
  if (stato.diminuito) return 'dim7';
  if (stato.alterato) return '7alt';

  const numero = stato.estensione || (stato.settima ? 7 : '');
  const alterazioni = [...stato.quinte, ...stato.tensioni]
    .filter((grado) => ORDINE_ALTERAZIONI.includes(grado))
    .sort((a, b) => ORDINE_ALTERAZIONI.indexOf(a) - ORDINE_ALTERAZIONI.indexOf(b));
  const aggiunte = [...stato.tensioni].filter((grado) => !ORDINE_ALTERAZIONI.includes(grado));
  const triade = !stato.settima && !stato.sesta;

  let testo = stato.minore ? 'min' : '';
  if (stato.settima === '7') testo += stato.minore ? `(maj${numero})` : `maj${numero}`;
  else testo += numero;
  if (stato.sesta) {
    testo += '6';
    if (aggiunte.includes('9')) {
      testo += '/9';
      aggiunte.splice(aggiunte.indexOf('9'), 1);
    }
  }
  if (triade && !stato.minore && alterazioni[0] === '#5') {
    testo += 'aug';
    alterazioni.shift();
  }
  if (alterazioni.length) testo += triade ? `(${alterazioni.join('')})` : alterazioni.join('');
  if (stato.sospeso) testo += `sus${stato.sospeso}`;
  return testo + aggiunte.map((grado) => `add${grado}`).join('');
}

function componi(radice, stato, basso) {
  const incompatibili = stato.quinte.size || stato.tensioni.size || stato.settima
    || stato.sesta || stato.sospeso || stato.maggiore;
  if ((stato.diminuito || stato.alterato) && incompatibili) return null;
  return { radice, basso, suffisso: scriviSuffisso(stato), ...gradiDelloStato(stato) };
}

function leggiIntero(testo, { lingua, radice }) {
  const conRadice = () => {
    for (const { nota, coda, sistema } of radiciPossibili(testo, lingua)) {
      const stato = leggiSuffisso(coda, lingua);
      const accordo = stato && componi(nota, stato, null);
      if (accordo) return { ...accordo, sistema };
    }
    return null;
  };
  const senzaRadice = () => {
    const stato = radice && leggiSuffisso(testo, lingua);
    return stato ? componi(radice, stato, null) : null;
  };
  return lingua === 'en' && /^dom/i.test(testo)
    ? senzaRadice() ?? conRadice()
    : conRadice() ?? senzaRadice();
}

export function leggiAccordo(scritto, { lingua = 'it', radice = null } = {}) {
  const testo = pulisci(scritto ?? '');
  if (!testo) return null;

  const barra = testo.lastIndexOf('/');
  if (barra > 0) {
    const basso = radiciPossibili(testo.slice(barra + 1), lingua).find(({ coda }) => !coda);
    const accordo = basso && leggiIntero(testo.slice(0, barra).replace(/\//g, ''), { lingua, radice });
    if (accordo) {
      const stessaNota = altezza(basso.nota) === altezza(accordo.radice);
      return { ...accordo, basso: stessaNota ? null : basso.nota };
    }
  }
  return leggiIntero(testo.replace(/\//g, ''), { lingua, radice });
}

export function nomeAccordo(accordo, sistema) {
  const stacco = sistema === 'sillabe' && accordo.suffisso ? ' ' : '';
  const basso = accordo.basso ? `/${nomeNota(accordo.basso, sistema)}` : '';
  return nomeNota(accordo.radice, sistema) + stacco + conSimboli(accordo.suffisso) + basso;
}

export function scriviAccordo(accordo, sistema) {
  return nomeAccordo(accordo, sistema).replace(/♭/g, 'b').replace(/♯/g, '#');
}

const puntoDelTasto = ({ fila, colonna }) => [colonna + INCLINAZIONE * fila, PASSO_FILE * fila];

function apertura(tasti) {
  const punti = tasti.map(puntoDelTasto);
  let massima = 0;
  for (let i = 0; i < punti.length; i += 1) {
    for (let j = i + 1; j < punti.length; j += 1) {
      massima = Math.max(massima, Math.hypot(punti[i][0] - punti[j][0], punti[i][1] - punti[j][1]));
    }
  }
  return massima;
}

function colonnePer(altezzaCercata, fila, { prima, ultima }) {
  const colonne = [];
  const scarto = fila === 0 ? 4 : 0;
  for (let colonna = prima; colonna <= ultima; colonna += 1) {
    if (altezzaDaQuinta(colonna) === resto(altezzaCercata - scarto, 12)) colonne.push({ fila, colonna });
  }
  return colonne;
}

function sottoinsiemi(elementi, massimo) {
  const esiti = [[]];
  for (const elemento of elementi) {
    for (const esito of [...esiti]) {
      if (esito.length < massimo) esiti.push([...esito, elemento]);
    }
  }
  return esiti;
}

function prodotto(liste) {
  return liste.reduce(
    (esiti, lista) => esiti.flatMap((esito) => lista.map((voce) => [...esito, voce])),
    [[]]
  );
}

const ABITUALI = {
  13: [['1', 4], ['13', 3]],
  '7b13': [['1', 4], ['b7', 4]],
  '9b13': [['1', 4], ['b7', 4]]
};
const TASTI_AGGIUNTI = 3;
const APERTURA_MASSIMA = 6;
const SCARTO_MASSIMO = 2.5;
const PESI = {
  tasto: 0.9, mancante: 0.8, inPiu: 3, bassoAggiunto: 4.5, controbasso: 1,
  enarmonico: 0.5, lontano: 1, settimaPropria: -0.4
};

export function trovaPosizioni(accordo, { bassi = 120, quante = 4, scarto = SCARTO_MASSIMO } = {}) {
  const bottoniera = BOTTONIERE[bassi];
  const altezzaGrado = (grado) => altezza(notaDelGrado(accordo.radice, grado));
  const notaBasso = accordo.basso ?? accordo.radice;
  const suonoBasso = altezza(notaBasso);

  const obbligatori = accordo.obbligatori.map(altezzaGrado);
  const facoltativi = accordo.facoltativi.map(altezzaGrado);
  const tollerati = accordo.tollerati.map(altezzaGrado);
  const gruppi = accordo.gruppi.map((gruppo) => gruppo.map(altezzaGrado));
  const ammessi = new Set([...obbligatori, ...facoltativi, ...gruppi.flat()]);
  const consentiti = new Set([...ammessi, ...tollerati]);

  const dominante = ['3', 'b7'].every((grado) => accordo.obbligatori.includes(grado));

  const pezzi = [];
  for (let suono = 0; suono < 12; suono += 1) {
    for (let fila = 2; fila < bottoniera.file; fila += 1) {
      const suoni = FILE[fila].intervalli.map((intervallo) => (suono + intervallo) % 12);
      if (suoni.every((nota) => consentiti.has(nota))) {
        const propria = dominante && fila === 4 && suono === altezza(accordo.radice);
        const posti = colonnePer(suono, fila, bottoniera);
        pezzi.push({ suono, fila, suoni, posti, bassoAggiunto: false, propria });
      }
    }
  }
  for (const suono of ammessi) {
    if (suono === suonoBasso) continue;
    pezzi.push({
      suoni: [suono],
      posti: [...colonnePer(suono, 1, bottoniera), ...colonnePer(suono, 0, bottoniera)],
      bassoAggiunto: true
    });
  }

  const abituali = ABITUALI[accordo.suffisso];
  const abituale = (scelta) => abituali?.length === scelta.length && abituali.every(
    ([grado, fila]) => scelta.some((pezzo) => pezzo.fila === fila && pezzo.suono === altezzaGrado(grado))
  );

  const colonnaScritta = quintaDi(notaBasso);
  const posizioni = [];

  for (const scelta of sottoinsiemi(pezzi, TASTI_AGGIUNTI)) {
    const suona = (parti) => new Set([suonoBasso, ...parti.flatMap((pezzo) => pezzo.suoni)]);
    const suoni = suona(scelta);
    if (!obbligatori.every((nota) => suoni.has(nota))) continue;
    if (!gruppi.every((gruppo) => gruppo.some((nota) => suoni.has(nota)))) continue;
    const superfluo = scelta.some(
      (pezzo) => suona(scelta.filter((altro) => altro !== pezzo)).size === suoni.size
    );
    if (superfluo) continue;

    const costoSuoni = PESI.tasto * (scelta.length + 1)
      + PESI.mancante * facoltativi.filter((nota) => !suoni.has(nota)).length
      + PESI.inPiu * tollerati.filter((nota) => suoni.has(nota)).length
      + PESI.bassoAggiunto * scelta.filter((pezzo) => pezzo.bassoAggiunto).length
      + (scelta.some((pezzo) => pezzo.propria) ? PESI.settimaPropria : 0);

    for (const fila of [1, 0]) {
      let migliore = null;
      const postiBasso = colonnePer(suonoBasso, fila, bottoniera);
      for (const tasti of prodotto([postiBasso, ...scelta.map((p) => p.posti)])) {
        const larghezza = apertura(tasti);
        if (larghezza > APERTURA_MASSIMA) continue;
        const fondamentale = tasti[0].colonna + (fila === 0 ? 4 : 0);
        const lontani = tasti.filter(
          (tasto) => tasto.fila > 1 && Math.abs(tasto.colonna - fondamentale) > 6
        ).length;
        const costo = costoSuoni + larghezza
          + (fila === 0 ? PESI.controbasso : 0)
          + (fondamentale === colonnaScritta ? 0 : PESI.enarmonico)
          + PESI.lontano * lontani;
        if (!migliore || costo < migliore.costo) migliore = { tasti, costo };
      }
      if (migliore) posizioni.push({ ...migliore, suoni, scelta });
    }
  }

  posizioni.sort((a, b) => a.costo - b.costo);
  const soglia = posizioni[0]?.costo + scarto;
  const preferita = posizioni.findIndex(({ scelta }) => abituale(scelta));
  if (preferita > 0) posizioni.unshift(...posizioni.splice(preferita, 1));
  const completa = ({ tasti, suoni, scelta }) => {
    if (scelta.length >= TASTI_AGGIUNTI) return null;
    const accordi = scelta.filter((pezzo) => !pezzo.bassoAggiunto);
    if (!accordi.length) return null;
    const coperte = new Set(accordi.flatMap((pezzo) => pezzo.suoni));
    const scoperte = [...obbligatori, ...facoltativi].filter((nota) => !coperte.has(nota));
    const proposte = pezzi
      .filter((pezzo) => !pezzo.bassoAggiunto && !scelta.includes(pezzo))
      .filter((pezzo) => pezzo.suoni.every((nota) => ammessi.has(nota)))
      .map((pezzo) => ({ pezzo, utili: scoperte.filter((nota) => pezzo.suoni.includes(nota)) }))
      .filter(({ utili }) => utili.length
        && (utili.length === scoperte.length || utili.some((nota) => !suoni.has(nota))))
      .flatMap(({ pezzo, utili }) => pezzo.posti.map((tasto) => ({
        tasto, utili, larghezza: apertura([...tasti, tasto])
      })))
      .filter(({ larghezza }) => larghezza <= APERTURA_MASSIMA)
      .sort((a, b) => b.utili.length - a.utili.length || a.larghezza - b.larghezza);
    return proposte[0] ?? null;
  };

  const impronta = (tasti) => tasti.map(({ fila, colonna }) => `${fila}/${colonna}`).sort().join();
  const scelte = [];
  const completate = new Set();
  for (const posizione of posizioni) {
    if (scelte.length === quante || (scelte.length && posizione.costo > soglia)) break;
    if (!completate.has(impronta(posizione.tasti))) {
      const completamento = completa(posizione);
      if (completamento) completate.add(impronta([...posizione.tasti, completamento.tasto]));
      scelte.push(posizione);
    }
  }
  const esatta = ({ suoni }) => tollerati.every((nota) => !suoni.has(nota));
  if (scelte.length && !scelte.some(esatta)) {
    const migliore = posizioni.find(esatta);
    if (migliore) scelte.splice(quante - 1, 1, migliore);
  }
  const inOrdineDiMano = (basso) => {
    const fondamentale = basso.colonna + (basso.fila === 0 ? 4 : 0);
    const distanza = ({ colonna }) => Math.abs(colonna - fondamentale);
    const settima = ({ fila }) => dominante && fila === 4;
    return (a, b) => (a.fila > 1) - (b.fila > 1)
      || (a.fila > 1 && (distanza(a) - distanza(b) || settima(b) - settima(a)))
      || a.fila - b.fila || a.colonna - b.colonna;
  };
  return scelte.map((posizione) => {
    const { tasti: [basso, ...altri], costo, suoni } = posizione;
    return {
      tasti: [basso, ...altri.sort(inOrdineDiMano(basso))],
      costo,
      ...descriviSuoni(accordo, suoni, completa(posizione))
    };
  });
}

function descriviSuoni(accordo, suoni, completamento) {
  const voce = (grado) => ({ grado, nota: notaDelGrado(accordo.radice, grado) });
  const presente = ({ nota }) => suoni.has(altezza(nota));
  const numero = ({ grado }) => Number(grado.replace(/\D/g, ''));
  const semitoni = ({ grado }) => GRADI[grado][1];
  const perGrado = (a, b) => numero(a) - numero(b) || semitoni(a) - semitoni(b);
  const previsti = [...accordo.obbligatori, ...accordo.facoltativi, ...accordo.gruppi.flat()].map(voce);
  const utili = completamento?.utili ?? [];
  const portata = ({ nota }) => utili.includes(altezza(nota));
  return {
    facoltativo: completamento && {
      tasto: completamento.tasto,
      aggiunge: accordo.facoltativi.map(voce).filter((v) => portata(v) && !presente(v)),
      ripete: previsti.filter((v) => portata(v) && presente(v))
    },
    note: previsti.filter(presente).sort(perGrado),
    mancanti: accordo.facoltativi.map(voce).filter((v) => !presente(v) && !portata(v)),
    inPiu: accordo.tollerati.map(voce).filter(presente)
  };
}
