import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BOTTONIERE, FILE, altezza, leggiAccordo, nomeAccordo, nomeNota,
  notaDelGrado, notaDelTasto, passiDellAscolto, scriviAccordo, suoniDelTasto, trovaPosizioni, vociDeiPassi
} from '../assets/js/stradella-core.js';

const SIGLE = { controbasso: 'cb', basso: '', maggiore: 'M', minore: 'm', settima: '7', diminuito: 'dim' };
const TIPI = [
  '', '6', '6/9', 'maj7', 'maj9', 'maj7#11', 'maj7#5', 'add9',
  'min', 'min6', 'min7', 'min9', 'min11', 'min7b5', 'min(maj7)',
  '7', '9', '13', '7b9', '7#9', '7b5', '7#5', '7#11', '13b9', '7b9b13', '7alt',
  'dim7', 'aug', 'sus2', 'sus4', '7sus4', '9sus4'
];
const RADICI = [
  'C', 'C#', 'Db', 'D', 'D#', 'Eb', 'E', 'F', 'F#', 'Gb', 'G', 'G#', 'Ab', 'A', 'A#', 'Bb', 'B', 'Cb'
];

const { prima: PRIMA_COLONNA, ultima: ULTIMA_COLONNA } = BOTTONIERE[120];

const leggi = (testo, lingua = 'it', radice = null) => leggiAccordo(testo, { lingua, radice });
const nome = (testo, lingua, radice) => {
  const accordo = leggi(testo, lingua, radice);
  return accordo && scriviAccordo(accordo, 'lettere');
};
const combinazione = ({ tasti }) => tasti
  .map((tasto) => nomeNota(notaDelTasto(tasto), 'lettere') + SIGLE[FILE[tasto.fila].id])
  .join(' ');
const combinazioni = (testo, opzioni) => trovaPosizioni(leggi(testo, 'en'), opzioni).map(combinazione);

test('la bottoniera ha venti colonne, dal Si doppio bemolle al La diesis', () => {
  assert.equal(ULTIMA_COLONNA - PRIMA_COLONNA + 1, 20);
  assert.equal(nomeNota(notaDelTasto({ fila: 1, colonna: PRIMA_COLONNA }), 'sillabe'), 'Si♭♭');
  assert.equal(nomeNota(notaDelTasto({ fila: 1, colonna: 0 }), 'sillabe'), 'Do');
  assert.equal(nomeNota(notaDelTasto({ fila: 1, colonna: ULTIMA_COLONNA }), 'sillabe'), 'La♯');
});

test('le 96 vanno dal Do bemolle al Sol diesis, le 80 sono uguali senza diminuite', () => {
  for (const bassi of [96, 80]) {
    const { prima, ultima } = BOTTONIERE[bassi];
    assert.equal(nomeNota(notaDelTasto({ fila: 1, colonna: prima }), 'sillabe'), 'Do♭');
    assert.equal(nomeNota(notaDelTasto({ fila: 1, colonna: ultima }), 'sillabe'), 'Sol♯');
  }
  for (const [bassi, { prima, ultima, file }] of Object.entries(BOTTONIERE)) {
    assert.equal((ultima - prima + 1) * file, Number(bassi));
  }
  assert.equal(FILE[BOTTONIERE[80].file - 1].id, 'settima');
});

test('le posizioni si adattano alla fisarmonica', () => {
  const prima = (testo, bassi) => combinazioni(testo, { bassi })[0];
  for (const bassi of [120, 96, 80]) assert.equal(prima('Cm7b5', bassi), 'C E♭m');
  assert.equal(prima('F#maj7', 120), 'F♯ A♯m');
  assert.equal(prima('F#maj7', 96), 'F♯ F♯M C♯M');
  assert.equal(prima('C7b9', 96), 'C C7 B♭dim');
  assert.ok(combinazioni('C7b9', { bassi: 80 }).every((voce) => !voce.includes('dim')));
});

test('il tasto facoltativo completa gli accordi a quattro voci', () => {
  const facoltativo = (testo, opzioni) => {
    const [posizione] = trovaPosizioni(leggi(testo, 'en'), opzioni);
    return posizione.facoltativo && combinazione({ tasti: [posizione.facoltativo.tasto] });
  };
  const attesi = {
    'Cm7b5': 'E♭dim', 'Cmaj7': 'CM', 'Cm7': 'Cm', 'C7': 'CM', 'Cdim7': 'E♭dim', 'C7b5': null,
    'C': null, 'Cm': null, 'C6': 'CM', 'C13': 'Gm', 'Cm6': null, 'Cm9': null, 'C9': null, 'Cmaj9': null, 'C7b9': null
  };
  for (const [accordo, atteso] of Object.entries(attesi)) assert.equal(facoltativo(accordo), atteso, accordo);
  assert.equal(facoltativo('Cm7b5', { bassi: 96 }), 'E♭dim');
  assert.equal(facoltativo('Cm7b5', { bassi: 80 }), null);
});

test('sesta e tredicesima si prendono allo stesso modo in tutte le tonalità', () => {
  for (const radice of RADICI) {
    for (const bassi of [120, 96, 80]) {
      const file = (tipo) => {
        const [{ tasti, facoltativo }] = trovaPosizioni(leggi(radice + tipo, 'en'), { bassi });
        return [tasti.slice(1).map(({ fila }) => fila).sort().join(), facoltativo?.tasto.fila];
      };
      assert.deepEqual(file('6'), ['3', 2], `${radice}6 su ${bassi}`);
      assert.deepEqual(file('13'), ['3,4', 3], `${radice}13 su ${bassi}`);
    }
  }
});

test('la tredicesima bemolle si prende con due settime in tutte le tonalità', () => {
  for (const testo of ['C7b13', 'C7(b13)', 'C9b13']) assert.equal(combinazioni(testo)[0], 'C C7 B♭7', testo);
  assert.ok(combinazioni('C7b13').includes('C CM B♭7'));
  for (const radice of RADICI) {
    for (const bassi of [120, 96, 80]) {
      const [{ tasti }] = trovaPosizioni(leggi(radice + '7b13', 'en'), { bassi });
      assert.deepEqual(tasti.slice(1).map(({ fila }) => fila), [4, 4], `${radice}7b13 su ${bassi}`);
    }
  }
});

test('una posizione non ripete un\'altra con il suo tasto facoltativo', () => {
  const impronta = (tasti) => tasti.map(({ fila, colonna }) => `${fila}/${colonna}`).sort().join();
  for (const bassi of [120, 96, 80]) {
    for (const tipo of ['7b9', 'maj7', 'min7', 'min7b5', '13b9', '7', 'dim7', '9sus4']) {
      const posizioni = trovaPosizioni(leggi(`Bb${tipo}`, 'en'), { bassi });
      const complete = posizioni.filter((p) => p.facoltativo)
        .map((p) => impronta([...p.tasti, p.facoltativo.tasto]));
      assert.ok(posizioni.every((p) => !complete.includes(impronta(p.tasti))), `${bassi} ${tipo}`);
    }
  }
});

test('riconosce se le note sono scritte in lettere o in sillabe', () => {
  const sistema = (testo) => leggiAccordo(testo, { lingua: 'it', radice: leggi('C', 'en').radice })?.sistema;
  for (const testo of ['Cm7b5', 'F#maj7', 'Faug', 'Fadd9', 'Dm7/G', 'Bb13']) assert.equal(sistema(testo), 'lettere', testo);
  for (const testo of ['Do m7b5', 'Dom7', 'Fa#maj7', 'Sib13', 'Re', 'mi7', 'Do/Mi']) assert.equal(sistema(testo), 'sillabe', testo);
  for (const testo of ['min7b5', 'maj7', 'dim7']) assert.equal(sistema(testo), undefined, testo);
});

test('l\'ascolto suona le note dei tasti, ognuna una volta sola', () => {
  for (const testo of ['Cm7b5', 'C7', 'F#maj7', 'Bb13b9', 'Ab']) {
    const [{ tasti, facoltativo }] = trovaPosizioni(leggi(testo, 'en'));
    const passi = [
      { dopo: 0, tasti: tasti.filter(({ fila }) => fila < 2) },
      { dopo: 1, tasti: tasti.filter(({ fila }) => fila > 1) },
      { dopo: 2, tasti: facoltativo ? [facoltativo.tasto] : [] }
    ];
    const suonati = vociDeiPassi(passi);
    const altezze = (voci) => [...new Set(voci.map(({ midi }) => midi % 12))].sort();
    const premuti = [...tasti, ...passi[2].tasti].flatMap(suoniDelTasto);
    assert.deepEqual(altezze(suonati.flatMap(({ voci }) => voci)), [...new Set(premuti)].sort(), testo);
    assert.ok(suonati[0].voci.every(({ midi }) => midi >= 28 && midi < 64), testo);
    assert.ok(suonati[1].voci.every(({ midi }) => midi >= 55 && midi < 79), testo);
    if (facoltativo) assert.ok(suonati[2].voci.length > 0, testo);
  }
  const doppio = vociDeiPassi([{ dopo: 0, tasti: [{ fila: 2, colonna: 0 }, { fila: 2, colonna: 0 }] }]);
  assert.equal(doppio[0].voci.length, 6);
});

test('gli accordi sono in ordine di mano: prima quello sul basso, poi i più lontani', () => {
  const attesi = {
    'C13': 'C C7 Am', 'C9': 'C C7 Gm', 'C7#9': 'C C7 Cm', 'C13b9': 'C C7 AM', 'C7b9': 'C C7 B♭dim',
    'Cm9': 'C Cm Gm', 'Cm11': 'C Cm B♭M', 'Cm6': 'C Cm Cdim', 'Cm(maj7)': 'C Cm GM', 'Cmaj9': 'C CM GM',
    'F13': 'F F7 Dm', 'Csus4': 'C F G'
  };
  for (const [accordo, atteso] of Object.entries(attesi)) assert.equal(combinazioni(accordo)[0], atteso, accordo);
  for (const bassi of [120, 96, 80]) {
    for (const radice of RADICI) {
      const [{ tasti }] = trovaPosizioni(leggi(radice + '13', 'en'), { bassi });
      assert.deepEqual(tasti.slice(1).map(({ fila }) => fila), [4, 3], `${radice}13 su ${bassi}`);
    }
  }
});

test('l\'ascolto fa entrare il basso, un accordo alla volta e infine il facoltativo', () => {
  const entrate = (testo) => {
    const [posizione] = trovaPosizioni(leggi(testo, 'en'));
    return passiDellAscolto(posizione).map(({ tasti, dopo }) => `${dopo.toFixed(2)} ${combinazione({ tasti })}`);
  };
  assert.deepEqual(entrate('C13'), ['0.00 C', '0.45 C7', '1.15 Am', '2.40 Gm']);
  assert.deepEqual(entrate('Cm7b5'), ['0.00 C', '0.45 E♭m', '1.70 E♭dim']);
  assert.deepEqual(entrate('C'), ['0.00 C', '0.45 CM']);
  assert.deepEqual(entrate('Csus4'), ['0.00 C F G']);
  for (const radice of RADICI) {
    for (const tipo of TIPI) {
      for (const posizione of trovaPosizioni(leggi(radice + tipo, 'en'))) {
        const passi = passiDellAscolto(posizione);
        assert.ok(vociDeiPassi(passi).every(({ voci }) => voci.length), radice + tipo);
        assert.equal(passi.flatMap(({ tasti }) => tasti).length, posizione.tasti.length + (posizione.facoltativo ? 1 : 0));
      }
    }
  }
});

test('il controbasso suona la terza maggiore del basso accanto', () => {
  assert.equal(nomeNota(notaDelTasto({ fila: 0, colonna: 0 }), 'sillabe'), 'Mi');
  assert.equal(nomeNota(notaDelTasto({ fila: 0, colonna: -4 }), 'sillabe'), 'Do');
  for (let colonna = PRIMA_COLONNA; colonna <= ULTIMA_COLONNA; colonna += 1) {
    const tasto = { fila: 0, colonna };
    assert.deepEqual(suoniDelTasto(tasto), [altezza(notaDelTasto(tasto))]);
  }
});

test('settima e diminuito suonano tre note, senza la quinta', () => {
  assert.deepEqual(suoniDelTasto({ fila: 4, colonna: 0 }), [0, 4, 10]);
  assert.deepEqual(suoniDelTasto({ fila: 5, colonna: 0 }), [0, 3, 9]);
});

test('il semidiminuito si riconosce comunque venga scritto', () => {
  const scritture = [
    'Cm7b5', 'Cmin7b5', 'C min7b5', 'c min7(b5)', 'C-7b5', 'C-7-5', 'Cm7♭5', 'Cø', 'Cø7', 'Chalfdim',
    'Dom7b5', 'Do min7b5', 'do minore 7 b5', 'Do semidiminuito', 'DO m7/5-'
  ];
  for (const scritto of scritture) assert.equal(nome(scritto), 'Cmin7b5', scritto);
});

test('senza nota iniziale vale la radice già scelta', () => {
  const sol = { lettera: 4, alterazione: 0 };
  assert.equal(nome('min7b5', 'it', sol), 'Gmin7b5');
  assert.equal(nome('maj7', 'it', sol), 'Gmaj7');
  assert.equal(nome('dim', 'it', sol), 'Gdim7');
  assert.equal(nome('add9', 'it', sol), 'Gadd9');
  assert.equal(nome('min7b5'), null);
});

test('nomi italiani e lettere non si confondono', () => {
  const attesi = {
    'Fa7': 'F7', 'Fadd9': 'Fadd9', 'Faug': 'Faug', 'Falt': 'F7alt', 'Sim7': 'Bmin7', 'Sib7': 'Bb7',
    'Si b5': 'B(b5)', 'Mi bemolle maj7': 'Ebmaj7', 'Solb': 'Gb', 'Fa diesis m7': 'F#min7',
    'Si b7': 'Bb7', 'Mi b9': 'Eb9', 'C(b9)': 'C(b9)', 'La minore': 'Amin', 'Mi7': 'E7', 'Re-7': 'Dmin7', 'Bbm7': 'Bbmin7', 'Dob': 'Cb', 'Ddim': 'Ddim7'
  };
  for (const [scritto, atteso] of Object.entries(attesi)) assert.equal(nome(scritto), atteso, scritto);
});

test('maiuscola e minuscola distinguono maj7 da min7', () => {
  assert.equal(nome('CM7'), 'Cmaj7');
  assert.equal(nome('Cm7'), 'Cmin7');
  assert.equal(nome('CΔ7'), 'Cmaj7');
  assert.equal(nome('CmM7'), 'Cmin(maj7)');
  assert.equal(nome('Do settima maggiore'), 'Cmaj7');
});

test('la stessa scrittura cambia senso con la lingua solo dove serve', () => {
  const fa = { lettera: 3, alterazione: 0 };
  assert.equal(nome('Dom7', 'it', fa), 'Cmin7');
  assert.equal(nome('dom7', 'en', fa), 'F7');
  assert.equal(nome('Do7', 'it'), 'C7');
  assert.equal(nome('Do7', 'en'), 'Ddim7');
  assert.equal(nome('C7+', 'it'), 'Cmaj7');
  assert.equal(nome('C7+', 'en'), 'C7#5');
});

test('alterazioni ed estensioni', () => {
  const attesi = {
    'C7/9': 'C7add9', 'C7/9-': 'C7b9', 'C7+5': 'C7#5', 'C7#5#9': 'C7#5#9', 'C7(b9,#11)': 'C7b9#11',
    'C13b9': 'C13b9', 'C6/9': 'C6/9', 'C69': 'C6/9', 'Csus': 'Csus4', 'C9sus4': 'C9sus4', 'C+': 'Caug',
    'Calt': 'C7alt', 'C7alt': 'C7alt', 'Cmaj9#11': 'Cmaj9#11'
  };
  for (const [scritto, atteso] of Object.entries(attesi)) assert.equal(nome(scritto), atteso, scritto);
});

test('accordi con il basso diverso', () => {
  assert.equal(nome('Dm7/G'), 'Dmin7/G');
  assert.equal(nome('Do/Mi'), 'C/E');
  assert.equal(nome('C/C'), 'C');
  assert.deepEqual(combinazioni('C/E')[0], 'Ecb CM');
  assert.ok(combinazioni('Dm7/G').every((voce) => /^G(cb)? /.test(voce)));
});

test('quello che non è un accordo viene rifiutato', () => {
  for (const scritto of ['', '   ', 'ciao', 'H7', 'C7xyz', 'Cm7b', 'Cdimmaj7', '/', null]) {
    assert.equal(leggi(scritto), null, String(scritto));
  }
});

test('ogni sigla prodotta si rilegge uguale', () => {
  for (const radice of RADICI) {
    for (const tipo of TIPI) {
      for (const lingua of ['it', 'en']) {
        const accordo = leggi(radice + tipo, lingua);
        assert.ok(accordo, radice + tipo);
        for (const sistema of ['lettere', 'sillabe']) {
          const riletto = leggi(scriviAccordo(accordo, sistema), sistema === 'sillabe' ? 'it' : lingua);
          assert.deepEqual(riletto, { ...accordo, sistema }, radice + tipo);
        }
      }
    }
  }
});

test('le note si scrivono con la lettera giusta', () => {
  const scrivi = (radice, grado) => nomeNota(notaDelGrado(leggi(radice).radice, grado), 'lettere');
  assert.equal(scrivi('C', 'b5'), 'G♭');
  assert.equal(scrivi('F#', '3'), 'A♯');
  assert.equal(scrivi('Db', 'b3'), 'F♭');
  assert.equal(scrivi('C', 'bb7'), 'B♭♭');
  assert.equal(scrivi('B', '#5'), 'F♯♯');
  assert.equal(nomeAccordo(leggi('Cm7b5'), 'sillabe'), 'Do min7♭5');
});

test('la prima posizione è quella che ci si aspetta', () => {
  const attese = {
    'C': 'C CM', 'Cm': 'C Cm', 'C7': 'C C7', 'Cdim7': 'C Cdim',
    'Cm7': 'C E♭M', 'Cm7b5': 'C E♭m', 'Cmaj7': 'C Em', 'Cmaj7#5': 'C EM',
    'Cm9': 'C Cm Gm', 'Cm11': 'C Cm B♭M', 'Cm6': 'C Cm Cdim', 'C6': 'C Am', 'C13': 'C C7 Am',
    'C9': 'C C7 Gm', 'C7b9': 'C C7 B♭dim', 'C7#9': 'C Cm C7', 'C13b9': 'C C7 AM',
    'C7#5#9': 'C C7 A♭M', 'Cmaj9': 'C CM GM', 'C9sus4': 'C B♭M', 'Csus4': 'C F G'
  };
  for (const [accordo, attesa] of Object.entries(attese)) {
    const [prima] = combinazioni(accordo);
    assert.equal(prima.split(' ').sort().join(' '), attesa.split(' ').sort().join(' '), accordo);
  }
});

test('si ritrovano le combinazioni pubblicate da Stephen Keen', () => {
  const pubblicate = {
    'C7': ['C Gdim', 'C C7'],
    'Cm7': ['C E♭M'],
    'Cmaj7': ['C Em'],
    'C9': ['C CM Gm', 'C C7 Gm', 'C Gm Gdim'],
    'C6': ['C CM Am'],
    'Cm9': ['C E♭M Gm', 'C Cm Gm'],
    'Cmaj9': ['C GM Em', 'C CM GM'],
    'Cm6': ['C Cdim Cm'],
    'Cm7b5': ['C E♭m'],
    'C6/9': ['C GM Am'],
    'Cdim7': ['Ccb G♭dim'],
    'Cm11': ['C Cm B♭M', 'C E♭M B♭M'],
    'C11': ['C B♭M'],
    'C13': ['C C7 Am', 'C Gm Am'],
    'C7#9': ['C C7 E♭M', 'C C7 Cm'],
    'C7b9': ['C C7 B♭dim', 'C CM B♭dim'],
    'C13b9': ['C C7 AM'],
    'Cmaj7#5': ['C EM'],
    'Cm(maj7)': ['C Cm GM']
  };
  const ordinata = (voce) => voce.split(' ').sort().join(' ');
  for (const [accordo, attese] of Object.entries(pubblicate)) {
    const trovate = trovaPosizioni(leggi(accordo), { quante: 40, scarto: 8 }).flatMap(({ tasti, facoltativo }) => [
      combinazione({ tasti }),
      ...(facoltativo ? [combinazione({ tasti: [...tasti, facoltativo.tasto] })] : [])
    ]).map(ordinata);
    for (const attesa of attese) assert.ok(trovate.includes(ordinata(attesa)), `${accordo}: ${attesa}`);
  }
});

test('su ogni fisarmonica ogni accordo suona le note giuste e nessuna estranea', () => {
  for (const [radice, bassi] of RADICI.flatMap((r) => Object.keys(BOTTONIERE).map((b) => [r, b]))) {
    const { prima, ultima, file } = BOTTONIERE[bassi];
    for (const tipo of TIPI) {
      const accordo = leggi(radice + tipo, 'en');
      const posizioni = trovaPosizioni(accordo, { bassi });
      assert.ok(posizioni.length, `${radice}${tipo} senza posizioni su ${bassi}`);
      const suono = (grado) => altezza(notaDelGrado(accordo.radice, grado));
      for (const { tasti, note, mancanti, inPiu, facoltativo } of posizioni) {
        const reali = new Set(tasti.flatMap(suoniDelTasto));
        const dichiarate = new Set([...note, ...inPiu].map(({ nota }) => altezza(nota)));
        assert.deepEqual([...reali].sort(), [...dichiarate].sort(), radice + tipo);
        assert.ok(accordo.obbligatori.every((grado) => reali.has(suono(grado))), radice + tipo);
        assert.ok(mancanti.every(({ nota }) => !reali.has(altezza(nota))), radice + tipo);
        if (facoltativo) {
          const ammesse = [...accordo.obbligatori, ...accordo.facoltativi, ...accordo.gruppi.flat()].map(suono);
          const suoi = suoniDelTasto(facoltativo.tasto);
          assert.ok(suoi.every((nota) => ammesse.includes(nota)), radice + tipo);
          assert.ok(facoltativo.aggiunge.every(({ nota }) => !reali.has(altezza(nota)) && suoi.includes(altezza(nota))));
          assert.ok(facoltativo.ripete.every(({ nota }) => reali.has(altezza(nota)) && suoi.includes(altezza(nota))));
          assert.ok(facoltativo.aggiunge.length + facoltativo.ripete.length > 0);
          assert.ok(!tasti.some((t) => t.fila === facoltativo.tasto.fila && t.colonna === facoltativo.tasto.colonna));
          assert.ok(facoltativo.tasto.fila > 1 && facoltativo.tasto.fila < file && tasti.length < 4);
        }
        assert.equal(suoniDelTasto(tasti[0])[0], altezza(accordo.radice), radice + tipo);
        assert.ok(tasti.length <= 4);
        assert.equal(new Set(tasti.map((t) => `${t.fila}/${t.colonna}`)).size, tasti.length);
        assert.ok(tasti.every((t) => t.colonna >= prima && t.colonna <= ultima && t.fila < file));
      }
    }
  }
});

test('se la prima posizione aggiunge una nota ne compare anche una esatta', () => {
  for (const tipo of TIPI) {
    const posizioni = trovaPosizioni(leggi(`C${tipo}`, 'en'));
    assert.ok(posizioni.some(({ inPiu }) => !inPiu.length), tipo);
  }
});
