# 3D model Člnoty

Súbor [modely/clnota.glb](../modely/clnota.glb) sa dá otvoriť priamo v prehliadači glTF alebo importovať do Blenderu. Obsahuje statickú pózu troch vodákov pri zábere. Šesť skupín združuje 19 objektov. Každý člen posádky, každé pádlo a každý z ôsmich kanistrov sa dá vybrať samostatne. Ďalšie objekty tvoria trup s výstrojom, vedro, motor, žrď a slovenská vlajka.

Farby sú uložené vo vrcholoch (`COLOR_0`) a v pribalenej textúre PNG s rozlíšením 1 024 × 512. Pri importe nechajte zapnuté oboje. Herné animácie, alternatívnu plachtu, strechu a vodnú hladinu export vynecháva.

## Mierka a orientácia

Model používa metre a rovnaké osi ako pôvodné OBJ. Bod X = 0 je na zrkadle, Y = 0 je úroveň najnižšieho bodu dna a Z = 0 je stred šírky. Prova smeruje k +X, hore je +Y, pravobok je +Z. Noha motora alebo ponorené pádlo môžu siahať pod úroveň dna.

Plánová dĺžka trupu je 4,70 m. Celá zostava s motorom, vlajkou a vysunutými pádlami zaberá približne 5,072 × 1,255 × 2,667 m v poradí X, Y, Z. Ide o herný model na vizualizáciu.

V hre je stred trupu v X = Z = 0, hladina v Y = 0 a prova smeruje k −Z. Prevod z lokálnych herných súradníc do plánu je `(2.28 − z, y + ponor, x)`. Plný ponor 0,153313 m pochádza z `model/cln-data.json`.

## Opätovný export

Po inštalácii závislostí projektu spustite z priečinka s package.json `node tools/export-boat.mjs`. Exportér použije lokálny Chrome alebo Chromium v izolovanom režime bez siete. Vlastnú cestu k prehliadaču možno zadať premennou `CHROME_PATH`. Voliteľná premenná `EXPORT_PREVIEW` určuje cestu k náhľadu PNG.

Pred zápisom exportér model znova načíta a overí rozmery, normály, atribúty vrcholov, textúru a počet objektov. Výsledok sa uloží do `dist/clnota.glb` ako jeden prenosný súbor GLB bez externých odkazov.
