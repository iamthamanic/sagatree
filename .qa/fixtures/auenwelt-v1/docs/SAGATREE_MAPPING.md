# Auenwelt → SagaTree: Importvertrag und Prüfregeln

**Versionsbezug:** gelesenes SagaTree-`main` bei Commit `1490c7854b7d6ee45fdb3cccdaefe73f7d27574c`; eine erneute Branchabfrage am 27.11.2026 ergab denselben Commit. Maßgeblich für die spätere Integration sind die Verträge des tatsächlich verwendeten Checkouts. Dieses Dokument beschreibt die Zuordnung und erforderliche Prüfungen; es behauptet keinen ausgeführten SagaTree-Import.

## 1. Zweck der beiden Datenebenen

`data/world.json` enthält die eigenständige ursprüngliche Auenwelt-Beschreibung. Sie kann Meterkoordinaten, Geschosse, Raumbeziehungen, Türen mit Zuständen und Treppenverbindungen vollständig spezifizieren. Diese Angaben sind die Sollvorgaben des Testdatensatzes.

`data/unified-canvas/*.json` sind daraus abgeleitete Karten-Dokumente für den tatsächlich geprüften `UnifiedCanvasDoc`-Vertrag. Sie sind keine vollständigen Datenbankzeilen, keine HTTP-Upsert-Payloads und keine bereits importierten Karteninstanzen.

Der Importer ordnet Welt, Karten und semantische Objekte den vorhandenen SagaTree-Modellen zu. Er verwendet die bestehende Persistenz und führt einen Crosswalk von stabilen Datensatz-IDs zu ownerbezogenen Instanz-IDs. Nach dem Import bleibt `UnifiedCanvasDoc` die kanonische produktive Geometrie; die ursprünglichen Daten sind eine versionierte Importquelle, kein konkurrierender Livezustand.

## 2. Geprüfte Originalverträge

Alle Links zeigen auf den oben genannten Commit:

- [UnifiedCanvasDoc: Typen, Parser, Serializer](https://github.com/iamthamanic/sagatree/blob/1490c7854b7d6ee45fdb3cccdaefe73f7d27574c/src/domains/world/atlas/unified-canvas-doc.ts)
- [Kartenrahmen und Transformationen](https://github.com/iamthamanic/sagatree/blob/1490c7854b7d6ee45fdb3cccdaefe73f7d27574c/src/domains/world/atlas/map-frame.ts)
- [Kartenarten und Karten-ViewModel](https://github.com/iamthamanic/sagatree/blob/1490c7854b7d6ee45fdb3cccdaefe73f7d27574c/src/domains/world/atlas/world-atlas.types.ts)
- [Semantische Knotenarten](https://github.com/iamthamanic/sagatree/blob/1490c7854b7d6ee45fdb3cccdaefe73f7d27574c/src/domains/world/hierarchy/world-node.types.ts)
- [Strikte Parentmatrix](https://github.com/iamthamanic/sagatree/blob/1490c7854b7d6ee45fdb3cccdaefe73f7d27574c/src/domains/world/hierarchy/world-hierarchy.ts)
- [Bestehender Golden-Domain-Seed](https://github.com/iamthamanic/sagatree/blob/1490c7854b7d6ee45fdb3cccdaefe73f7d27574c/src/domains/world/atlas/dornhain-golden-hierarchy.ts)
- [Frontend-Persistenzadapter](https://github.com/iamthamanic/sagatree/blob/1490c7854b7d6ee45fdb3cccdaefe73f7d27574c/src/infrastructure/world/world-atlas-service.ts)
- [Kanonischer Atlasindex](https://github.com/iamthamanic/sagatree/blob/1490c7854b7d6ee45fdb3cccdaefe73f7d27574c/docs/architecture/atlas-v2-architecture.md)

## 3. Semantische Zuordnung

| Auenwelt-Inhalt | SagaTree-Ziel | Regel |
|---|---|---|
| Welt | WorldProfile | Die Weltwurzel ist kein world_places-Knoten. |
| Kontinent | continent | Unmittelbarer Parent ist die Weltwurzel. |
| Land | country | Unmittelbarer Parent ist continent. |
| Ort | place | Unmittelbarer Parent ist country. |
| Gebäude | building | Unmittelbarer Parent ist place. |
| Raum | room | Unmittelbarer Parent ist building. |
| Geschoss | Quellen-/Erfassungsstruktur, gegebenenfalls eigene scene-Karte | Keine zusätzliche WorldNode-Ebene erfinden. |
| Viertel/Region/Insel | Geografischer Ausschnitt beziehungsweise geeignete region-Karte | Kein neuer Knotentyp ohne Änderung des tatsächlichen Produktvertrags. |
| Türzustand/Treppe | Unabhängige Testvorgabe, bis ein unterstützender Vertrag nachgewiesen ist | Nicht als bereits funktionierendes Runtimefeld ausgeben. |

Die geprüften Kartenarten heißen `world`, `region`, `settlement`, `scene`, `legacy_tiles`. Ein Kartenkind ist nicht dasselbe wie ein WorldNodeKind.

Mehrere Geschosspläne desselben Hauses repräsentieren ein Gebäude. Ihre Zuordnung über Primär-/weitere Karten erfolgt nach dem tatsächlich vorhandenen Linkvertrag; keine frei erfundenen usage-Werte verwenden und nicht mehrere Primärkarten voraussetzen. Raumidentitäten enthalten eine eindeutige Ebenenzuordnung in der Quellidentität, bleiben semantisch aber dem Gebäude untergeordnet.

## 4. Vollständiger UnifiedCanvasDoc

Das Format muss exakt `sagatree-unified-atlas-v1` lauten. Ein vollständig exportiertes Dokument enthält:

- `layers`: die booleschen Werte `terrain`, `roads`, `region`, `city`, `interior`, `drawings`, `objects`, `grid`.
- `strokes`, `objects`, `rooms`, `walls`: Arrays; leere Arrays sind zulässig.
- `doors`: optional im Originalvertrag; im Export ausdrücklich als Array führen.
- `layerLocks`: optional.
- `heightfield`: optional; nur im tatsächlich unterstützten eigenen Vertrag.
- `demoSeed: false`: für den eigenen Referenzinhalt ausdrücklich setzen.

| Element | Erforderliche Felder | Optionale bekannte Felder |
|---|---|---|
| Rechteckraum | id, x, y, w, h, material | secret |
| Polygonraum | id, material, points; gültige Bounding Box im vollständigen Export | secret |
| Wand | id, x1, y1, x2, y2, width | — |
| Türöffnung | id, wallId, t, width | — |
| Linie | id, material, width, points | — |
| Objekt | id, type, x, y, size | angle, z, height, secret |

Materialwerte sind ausschließlich `gras`, `erde`, `sand`, `wasser`, `stein`, `holz`, `pflaster`.

Objekttypen sind ausschließlich `baum`, `tanne`, `fels`, `haus`, `turm`, `tisch`, `stuhl`, `fass`, `bett`, `kiste`, `lampe`, `teppich`.

Eine Türöffnung verweist mit `wallId` auf eine Wand im selben Dokument. `t` liegt zwischen 0 und 1 einschließlich; `width` ist positiv. Ihre Position folgt der parametrischen Wandposition und ist kein unabhängiges x/y-Feld. Die Öffnungsbreite muss in derselben Kartenmaßeinheit wie die Wand geführt werden.

## 5. Stiller Feldverlust: ausdrücklich prüfen

Der echte Parser/Serializer übernimmt bekannte Felder ausdrücklich. Zusätzliche JSON-Schlüssel sind daher keine Erweiterung des Produktvertrags.

| Eingabe/Risiko | Verhalten im geprüften Vertrag | Konsequenz für den Import |
|---|---|---|
| room.floor oder room.z | Nicht im Room-Vertrag; wird nicht als native Raumeigenschaft übernommen | Geschoss-/Höhenvorgaben in den Originaldaten erhalten; native Unterstützung gesondert prüfen |
| door.state, open, locked, targetRoom | Nicht im Door-Vertrag | Türzustand und Verbindungsgraf nicht als importierte Funktion ausgeben |
| wall.floor oder wall.height | Nicht im Wall-Vertrag | Keine belegte vertikale Wand-/Geschosslogik |
| object.type = stairs oder bridge | Ungültiger Typ kann den Dokumentparser scheitern lassen | Nur erlaubte Typen exportieren; symbolische Ersatzdarstellung ausdrücklich benennen |
| Beliebige room.name, room.use oder object.buildingId | Kein bekanntes Geometriefeld | Semantische Angaben über bestehende semantische Modelle/Crosswalk erfassen |
| Fehlende layers-Werte | Parser ergänzt Standardwerte | Alle gewünschten Werte ausdrücklich exportieren |
| Fehlendes demoSeed | Parser behandelt nur false als false, ansonsten true | demoSeed:false setzen |
| Polygon plus abweichende x/y/w/h | Parser leitet Bounding Box aus Punkten ab | Polygon und Bounding Box schon beim Export konsistent erzeugen |
| Ungültiges heightfield | Kann verworfen werden, während das übrige Dokument gültig bleibt | Vorhandensein und Inhalt nach Parser/Serializer gezielt vergleichen |
| Nichtpositive/ungültige optionale Objekthöhe | Kann nicht übernommen werden | Geplante Höhen nach Roundtrip prüfen, nicht nur parse != null |
| Waisentür nach Wandlöschung | Pruning-/Bearbeitungspfad kann sie entfernen | Türen und Wandzuordnungen nach Persistenz-/Editroundtrip prüfen |
| Ungültiger Doc und Laufzeit-Fallback | Parser liefert null; ein Aufrufer kann daraus einen leeren/anderen Zustand machen | Explizit prüfen, dass die eigene Szene geparst wurde und kein Fallback die Anzeige erklärt |

Ein erfolgreiches JSON.parse ist kein Schematest. Ein nicht-null-Dokument ist kein Nachweis, dass alle erwarteten Inhalte erhalten blieben.

## 6. Prüfregeln vor einer Integrationsbehauptung

### A. Strukturkompatibilität

1. Jedes exportierte Dokument mit dem **echten** `parseUnifiedCanvasDoc` des Zielcheckouts lesen; `null` ist ein Fehler.
2. Danach `serializeUnifiedCanvasDoc` verwenden und die bekannten Sollfelder kontrollieren.
3. IDs, Arraylängen, Wand-/Türreferenzen, Material-/Objekttypen und geometrische Werte gegen die erwartete Exportprojektion vergleichen.
4. Keine unbekannten Schlüssel im Runtimeexport stehen lassen, die der Agent für fachlich wirksam hält.
5. Dateigröße am serialisierten Dokument prüfen. Der gelesene Clientvertrag hat `UNIFIED_CANVAS_MAX_BYTES = 1_000_000`; tatsächliche Hostlimits zusätzlich prüfen.
6. Vom Parser erlaubte, fachlich aber sinnlose Werte separat ablehnen: nichtpositive Raummaße/Wandbreiten, Null-Längen, doppelte IDs, selbstschneidende Polygone, Öffnungen außerhalb ihres Wandsegments und widersprüchliche Referenzen. Die fachliche Prüfung nicht mit den schwächeren Parserbedingungen gleichsetzen.

### B. Kontrollierter Informationsverlust

Der Exportbericht listet je Datenart:

- In UnifiedCanvasDoc übertragen.
- Über semantische Modelle/Crosswalk erhalten.
- Nur in der eigenständigen Quelle enthalten, weil native Capability fehlt.
- Wegen Datenfehler abgewiesen.

Für erwartete Nichtübernahme, beispielsweise eine Treppenverbindung, muss dieser Status ausdrücklich vorliegen. Der Bericht darf weder vollständigen verlustfreien Import behaupten noch fehlende Informationen durch 0/default ersetzen.

### C. Echte Produktintegration

1. Eigenes optionales Auenweltprofil; Dornhain-Golden-Daten unverändert lassen.
2. Instanz-IDs über den bestehenden ownerbezogenen Import-/Seedpfad erzeugen.
3. Karten über die tatsächlichen World-Atlas-Modelle und Writer persistieren; `expectedRevision` und Ownership erhalten.
4. Gespeicherte Daten erneut lesen und mit dem erwarteten canonical Doc vergleichen.
5. Im produktiven Editor Auswahl, Bearbeitung, Speichern, Reload sowie verfügbare 2D/3D-Ansichten prüfen.
6. Mehrgeschossige Funktion, Wegfindung und Türzustände nur dann als bestanden ausweisen, wenn der Zielcheckout dafür tatsächliche Daten- und Laufzeitpfade besitzt und diese geprüft wurden.

## 7. Meterkoordinaten und ParentSpatialAnchor

Auenwelt-Meterdaten sind eine ausdrückliche Konvention der Originalwelt. Der bestehende SagaTree-Standardrahmen 0..1000 ist dagegen abstrakt, bis er kalibriert wird. Die umgerechneten Runtimekoordinaten müssen in allen Geometrieklassen dieselbe Transformation verwenden.

Ein ParentSpatialAnchor besitzt:

`parentMapId, centerX, centerY, extentX, extentY, rotationRad, metersPerUnit`.

`extentX`/`extentY` sind Halb-Ausdehnungen in Parent-Karteneinheiten. Die Drehung ist in Radiant. `metersPerUnit` darf null sein; ein eingetragener Wert ist keine automatische Garantie einer korrekten Renderkonvertierung.

Kanonisch steht der Kartenstatus auf `generatorMeta.mapStatus`; `generatorMeta.mapFrame` enthält `parentAnchor`. Zugehörige Docgeometrie steht unter `generatorMeta.unifiedCanvas`.

Die bestehenden Funktionen `childLocalToParentPoint` und `parentPointToChildLocal` verwenden die tatsächlichen Child-Bounds. Nur den Default 0..1000 zu verwenden, obwohl die importierte Karte andere Bounds hat, verfälscht die Transformation.

Unabhängiges Kontrollbeispiel: Child-Bounds 0..12 × 0..8, Parentzentrum (1000,2000), Halb-Ausdehnungen (6,4), Rotation 0. Childpunkt (6,4) muss auf (1000,2000), Childpunkt (0,0) auf (994,1996) fallen. Ein Hin-/Rückroundtrip allein kann einen beidseitigen Maßstabsfehler verbergen und genügt nicht.

Falls die produktive Darstellung normalisierte Koordinaten benötigt, einen dokumentierten gleichförmigen Maßstab und gegebenenfalls Randflächen verwenden. Gebäude nicht durch unabhängige unkontrollierte X-/Y-Skalierung verformen. Welt-/Länder- und Innenraumkarten benötigen je passende Kalibrierung; ein Gebäudemaßstab legt keinen Weltmaßstab fest.

## 8. Capability-Grenzen und Ergebnisstatus

Am geprüften Stand sind **native Türzustände, native Raumgeschosse und Treppen-/Navigationsverbindungen nicht durch die untersuchten Verträge implementiert**. Objekt-z/height beweist keine vollständige mehrgeschossige Raumlogik.

Die Originalwelt darf diese Zusammenhänge dennoch vollständig definieren. Ein separater Geschossplan kann erfolgreich als scene-Dokument vorliegen, während gestapelte 3D-Geschosse, Treppen und Türzustände eine gesonderte fehlende Capability bleiben.

Der Abschlussbericht trennt deshalb:

1. Eigenständiger Auenwelt-Datensatz vollständig definiert und intern geprüft.
2. UnifiedCanvas-Export mit tatsächlichem Parser geprüft.
3. Karten tatsächlich gespeichert und im Produkt getestet.
4. Zusätzliche Verhaltensfähigkeiten getestet oder noch fehlend.

Keine dieser Stufen wird allein durch das Bestehen einer früheren Stufe behauptet. Diese Mappingdokumentation ist kein eigener Import- oder Produkt-Testnachweis.

