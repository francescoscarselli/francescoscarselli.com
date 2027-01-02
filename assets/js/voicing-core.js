import { altezza, notaDelGrado } from './stradella-core.js?v=e68483ce';

export const FAMIGLIE = ['drop2', 'rootless', 'quartali'];

export const TASTIERE = {
  do: { prima: 52, ultima: 97, file: 5, estensione: 20 },
  si: { prima: 52, ultima: 97, file: 5, estensione: 20 },
  piano: { prima: 53, ultima: 93, file: 0, estensione: 16 }
};

const DO = { lettera: 0, alterazione: 0 };
const CENTRO = 66;
const DISTANZA_FILE = .87;
const FILA_RIPETUTA = 1.5;
const NONA_MINORE = 13;

const resto = (valore, modulo) => ((valore % modulo) + modulo) % modulo;
const semitoni = (grado) => altezza(notaDelGrado(DO, grado));
const stessoSuono = (a) => (b) => semitoni(a) === semitoni(b);

export function filaContiene(tastiera, fila, midi) {
  return resto(midi, 3) === resto(tastiera === 'do' ? fila : 2 - fila, 3);
}

export function altezzaSulManico(tastiera, { fila, midi }) {
  return (midi + (tastiera === 'do' ? fila : -fila) / 2) / 3;
}

export function tastiDellaNota(tastiera, midi) {
  const { prima, ultima, file } = TASTIERE[tastiera];
  if (midi < prima || midi > ultima) return [];
  if (!file) return [{ fila: 0, midi }];
  return Array.from({ length: file }, (_, fila) => ({ fila, midi }))
    .filter(({ fila }) => filaContiene(tastiera, fila, midi));
}

function scegliTasti(tastiera, suoni) {
  const distanza = (a, b) => Math.hypot(
    DISTANZA_FILE * (a.fila - b.fila),
    altezzaSulManico(tastiera, a) - altezzaSulManico(tastiera, b)
  );
  const costo = (tasti) => distanza(tasti[0], tasti[tasti.length - 1])
    + tasti.slice(1).reduce((somma, tasto, numero) => somma + distanza(tasti[numero], tasto), 0)
    + FILA_RIPETUTA * tasti.filter(({ fila }) => fila > 2).length;
  const combinazioni = suoni.map((midi) => tastiDellaNota(tastiera, midi)).reduce(
    (esiti, scelte) => esiti.flatMap((esito) => scelte.map((tasto) => [...esito, tasto])), [[]]
  );
  return combinazioni.reduce((migliore, tasti) => (costo(tasti) < costo(migliore) ? tasti : migliore));
}

function analizza({ obbligatori, facoltativi, gruppi }) {
  const primo = (gradi) => gradi.find((grado) => obbligatori.includes(grado));
  const presenti = (gradi, dove = obbligatori) => gradi.filter((grado) => dove.includes(grado));
  const terza = primo(['3', 'b3', '4', '2']) ?? '11';
  return {
    terza,
    settima: primo(['7', 'b7', 'bb7', '6']),
    alterato: gruppi.length > 0,
    quinte: presenti(['b5', '#5'], [...obbligatori, ...facoltativi]),
    undicesime: presenti(['#11', '11']).filter((grado) => grado !== terza),
    tredicesime: presenti(['b13', '13']),
    none: presenti(['b9', '#9', '9'], [...obbligatori, ...facoltativi])
  };
}

const eAlterato = (grado) => /^[b#](5|9|11|13)$/.test(grado);

function voci(parti, { nona, quinta } = {}) {
  const { terza, settima, quinte, undicesime, tredicesime, none } = parti;
  const colori = [...quinte, ...undicesime, ...tredicesime];
  if (!settima) {
    return ['1', terza, quinte[0] ?? '5', ...undicesime, ...tredicesime, ...none].slice(0, 4);
  }
  let bassa = nona ?? none[0] ?? '1';
  let alta = quinta ?? colori[colori.length - 1] ?? '5';
  if (colori.length > 1 && !eAlterato(bassa)) [bassa] = colori;
  if (!colori.length && none.length > 1) [, alta] = none;
  return [bassa, terza, alta, settima];
}

function inOrdine(gradi, primo) {
  const partenza = semitoni(primo);
  const salita = (grado) => resto(semitoni(grado) - partenza, 12);
  return [...gradi].sort((a, b) => salita(a) - salita(b));
}

function drop2(parti) {
  const gradi = parti.alterato ? voci(parti, { nona: 'b9', quinta: '#5' }) : voci(parti);
  return gradi
    .map((grado) => {
      const stretto = inOrdine(gradi, grado);
      const [calata] = stretto.splice(-2, 1);
      return [calata, ...stretto];
    })
    .sort((a, b) => gradi.indexOf(a[0]) - gradi.indexOf(b[0]));
}

function rootless(parti) {
  const { terza, settima, quinte, undicesime, tredicesime, none, alterato } = parti;
  if (!settima || settima === 'bb7' || terza === '2') return [];
  const semidiminuito = terza === 'b3' && quinte.includes('b5');
  const alPostoDellaPrima = semidiminuito ? '11' : '9';
  const base = (scelte) => voci(parti, scelte).map((grado) => (grado === '1' ? alPostoDellaPrima : grado));
  const dominanteSemplice = terza === '3' && settima === 'b7' && !alterato
    && ![...quinte, ...undicesime, ...tredicesime].length && !none.some(eAlterato);

  let varianti = [base()];
  if (alterato) varianti = [base({ nona: '#9', quinta: '#5' }), base({ nona: 'b9', quinta: '#5' })];
  else if (dominanteSemplice) varianti.push(base({ quinta: '13' }));
  return varianti.flatMap((gradi) => [inOrdine(gradi, terza), inOrdine(gradi, settima)]);
}

function tavolozza(parti, accordo) {
  const { terza, settima, quinte, alterato } = parti;
  const scritti = [...accordo.obbligatori, ...accordo.gruppi.flat()];
  const soloUndicesima = scritti.filter(eAlterato).every((grado) => grado === '#11');
  const gradi = [...scritti];
  if (!alterato && !quinte.length) gradi.push('5');

  if (terza === '3' && settima === 'b7') {
    if (soloUndicesima) gradi.push('9', '13');
  } else if (terza === '3') {
    if (soloUndicesima) gradi.push('9', settima === '7' ? '13' : '6');
  } else if (terza === 'b3' && settima === 'b7') {
    gradi.push('11');
    if (!quinte.length) gradi.push('9');
  } else if (settima === '6' || settima === 'b7') gradi.push('9');
  return gradi.filter((grado, numero) => gradi.findIndex(stessoSuono(grado)) === numero);
}

function pilePerQuarte(gradi, quante) {
  const quarta = (sotto, sopra) => [5, 6].includes(resto(semitoni(sopra) - semitoni(sotto), 12));
  let pile = gradi.map((grado) => [grado]);
  for (let voce = 1; voce < quante; voce += 1) {
    pile = pile.flatMap((pila) => gradi
      .filter((grado) => !pila.includes(grado) && quarta(pila[pila.length - 1], grado))
      .map((grado) => [...pila, grado]));
  }
  return pile;
}

function quartali(parti, accordo) {
  const { terza, settima, quinte, alterato } = parti;
  if (settima === 'bb7') return [];
  const semidiminuito = terza === 'b3' && quinte.includes('b5');
  const necessari = [
    ...(semidiminuito ? [] : [terza]),
    ...(settima && settima !== '7' ? [settima] : []),
    ...accordo.obbligatori.filter(eAlterato)
  ];
  const adatta = (pila) => necessari.every((grado) => pila.includes(grado))
    && accordo.gruppi.every((gruppo) => gruppo.some((grado) => pila.includes(grado)));
  const gradi = tavolozza(parti, accordo);
  const [quattro, tre] = [4, 3].map((quante) => pilePerQuarte(gradi, quante).filter(adatta));
  const pile = quattro.length ? quattro : tre;

  const assenti = (pila) => [...accordo.obbligatori, settima ?? terza]
    .filter((grado) => grado !== '1' && !pila.some(stessoSuono(grado))).length;
  pile.sort((a, b) => assenti(a) - assenti(b));

  if (!alterato && !accordo.obbligatori.some(eAlterato)) {
    if (terza === 'b3' && settima === 'b7') pile.push(['1', '11', 'b7', 'b3', '5']);
    if (terza === '3' && settima === '7') pile.push(['3', '13', '9', '5', '7']);
  }
  return pile;
}

const COSTRUTTORI = { drop2, rootless, quartali };

function colloca(radice, gradi, { prima, ultima }) {
  const suoni = gradi.reduce((salita, grado) => {
    const suono = altezza(notaDelGrado(radice, grado));
    const sotto = salita[salita.length - 1];
    return [...salita, sotto === undefined ? suono : sotto + resto(suono - sotto, 12)];
  }, []);
  const media = suoni.reduce((somma, suono) => somma + suono, 0) / suoni.length;
  const ottave = Array.from({ length: 10 }, (_, ottava) => 12 * ottava)
    .filter((ottava) => suoni[0] + ottava >= prima && suoni[suoni.length - 1] + ottava <= ultima)
    .sort((a, b) => Math.abs(media + a - CENTRO) - Math.abs(media + b - CENTRO));
  return ottave.length ? suoni.map((suono) => suono + ottave[0]) : null;
}

export function trovaVoicing(accordo, { tastiera = 'do' } = {}) {
  const misure = TASTIERE[tastiera];
  const parti = analizza(accordo);
  const voce = (grado) => ({ grado, nota: notaDelGrado(accordo.radice, grado) });
  const previsti = [...accordo.obbligatori, ...accordo.facoltativi, ...accordo.gruppi.flat()];

  return FAMIGLIE.flatMap((famiglia) => COSTRUTTORI[famiglia](parti, accordo).flatMap((gradi) => {
    const suoni = colloca(accordo.radice, gradi, misure);
    if (!suoni || suoni[suoni.length - 1] - suoni[0] > misure.estensione) return [];

    const note = gradi.map((grado, numero) => ({ ...voce(grado), midi: suoni[numero] }));
    const tasti = scegliTasti(tastiera, suoni);
    return [{
      famiglia,
      gradi,
      note,
      tasti,
      doppi: suoni.flatMap((midi) => tastiDellaNota(tastiera, midi))
        .filter(({ fila, midi }) => !tasti.some((tasto) => tasto.fila === fila && tasto.midi === midi)),
      aggiunte: gradi.filter((grado) => !previsti.some(stessoSuono(grado))).map(voce),
      mancanti: accordo.obbligatori
        .filter((grado) => grado !== '1' && !gradi.some(stessoSuono(grado))).map(voce),
      aspre: note.flatMap((sotto) => note
        .filter(({ midi }) => midi - sotto.midi === NONA_MINORE).map((sopra) => [sotto, sopra]))
    }];
  }));
}

const REGISTRI_BASSO = [[28, .5], [40, .7]];
const FORZA = .55;
const PRIMA_NOTA = .5;
const NOTA_SEGUENTE = .22;

export function passiDelVoicing({ note, tasti }, basso) {
  const suono = altezza(basso);
  return [
    { dopo: 0, tasti: [], voci: REGISTRI_BASSO.map(([base, forza]) => ({ forza, midi: base + resto(suono - base, 12) })) },
    ...note.map(({ midi }, numero) => ({
      dopo: PRIMA_NOTA + NOTA_SEGUENTE * numero,
      tasti: [tasti[numero]],
      voci: [{ midi, forza: FORZA }]
    }))
  ];
}
