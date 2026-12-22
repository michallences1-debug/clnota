# Člnota · Zo Šale do Čierneho mora

Trojica zo Šale ide po Váhu a Dunaji až do Čierneho mora. Slovenská 3D hra pre jedného hráča.

## Živá vývojová verzia

V priečinku s týmto súborom spustite `npm ci` a `npm run dev`. Otvorte [živý náhľad](http://127.0.0.1:8807) v prehliadači s WebGL 2. Rozrobené súbory ostanú v počítači, server počúva výhradne na lokálnej adrese. Pri uložení zmien sa náhľad sám obnoví a pokračuje na rieke. Node.js 22.12 alebo novší.

Vpravo hore vyberte etapu. Loď vedie autopilot, klávesami A a D alebo šípkami preberiete kormidlo. W zrýchli, S spomalí, C zmení kameru. 1 prepína na pádla, 2 na plachtu, ďalším stlačením ju skrátite. 3 naštartuje motor. P pozastaví hru. V tomto náhľade sa nemíňa palivo a čln sa nepotopí.

- `npm test` overí pravidlá hry a prejazd všetkých 13 etáp.
- `npm run glb` vyexportuje [model člna s posádkou](docs/model.md).
- 3D čln sa zostavuje priamo z [plánov tímu Člnota](https://github.com/michallences1-debug/clnota/tree/14188f3ae6c327e6b7065bb8bbad92dc81292db6/model). Údaje z plánu sú vypočítané a neodskúšané. Trasa, počasie, čas a správanie člna sú prispôsobené hre. Hra neslúži na navigáciu ani na posudzovanie bezpečnosti plavby.

Zdroje zemepisnej predlohy sú [mesto Šaľa](https://sala.sk/clanok/infrastruktura-cestovny-ruch), [mapa Dunajskej komisie](https://www.danubecommission.org/dc/en/danube-navigation/interactive-map-of-the-danube/) a [národný park Đerdap](https://npdjerdap.rs/en/cultural-heritage/). Približná herná kilometráž vychádza aj zo schémy výpravy SKIF 510.
