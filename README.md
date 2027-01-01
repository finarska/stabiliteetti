# Kerrostalon jäykistyslaskenta

Teräsbetonisen kerrostalon rungon stabiliteetti, jäykistävien seinien voimasuureet, välipohjien rengasraudoitus ja perustuskuormat. Yksi HTML-tiedosto ilman palvelinta.

- https://eraste.fi/stabiliteetti (ohjaus repossa `finarska/rakennelaskin`, `next.config.ts`)
- https://stabiliteetti.vercel.app (Vercel julkaisee `main`-haaran automaattisesti)

`index.html` on koottu tiedosto. Älä muokkaa sitä käsin, vaan muuta lähteitä kansiossa `lahde/`:

| Tiedosto | Sisältö |
|---|---|
| `kehys.js` | aukollisten ja kerroksittain vaihtuvien seinien kehälaskenta |
| `engine.js` | laskenta |
| `mitoitus.js` | anturat, seinien raudoitus ja onnettomuustilanteen siteet |
| `lisat.js` | raudoitus-, antura-, onnettomuus-, vertailu- ja raporttisivut |
| `page.html` | käyttöliittymä |
| `malli3d.js` | 3D-malli (WebGL ilman kirjastoja) |
| `tyyli.css` | ulkoasu, sama teema kuin eraste.fi:ssä |
| `sample.json` | esimerkkikohde |

```
node lahde/build.mjs          # kokoaa index.html:n
cd lahde && node test.js      # laskennan testit
```
