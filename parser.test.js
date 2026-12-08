// Run with:  node tests/parser.test.js
const assert = require("node:assert/strict");
const P = require("../parser.js");

let passed = 0;
function test(name, fn) {
  try { fn(); passed++; console.log("  ok  " + name); }
  catch (e) { console.error("  FAIL " + name + "\n       " + e.message); process.exitCode = 1; }
}

const receipt = `THE COPPER TAP
2 Big Rock Traditional Ale   16.50
Caesar Salad                 14.00
1 Classic Caesar             11.00
Glass of House Red           12.00
Chicken Wings                17.50
+ Extra Dip                   1.50
Margarita                    13.00
Coke                          3.50
Beer Battered Fish & Chips   21.00
Subtotal                    110.00
GST 5%                        5.50
Gratuity 18%                 19.80
TOTAL                       135.30
VISA ****1234               135.30`;

const r = P.parse(receipt);
const byName = (n) => r.items.find((i) => i.name === n);

test("finds every item line", () => assert.equal(r.items.length, 9));
test("reads quantities", () => assert.equal(byName("Big Rock Traditional Ale").qty, 2));
test("reads subtotal / total", () => { assert.equal(r.subtotal, 110); assert.equal(r.total, 135.3); });
test("detects tax rate", () => assert.equal(r.detectedTaxRate, 5));
test("detects tip rate from %", () => assert.equal(r.detectedTipRate, 18));
test("beer is alcohol", () => assert.ok(byName("Big Rock Traditional Ale").alcohol));
test("Caesar drink is alcohol", () => assert.ok(byName("Classic Caesar").alcohol));
test("Caesar salad is NOT alcohol", () => assert.ok(!byName("Caesar Salad").alcohol));
test("beer battered food is NOT alcohol", () => assert.ok(!byName("Beer Battered Fish & Chips").alcohol));
test("wine / margarita are alcohol", () => { assert.ok(byName("Glass of House Red").alcohol); assert.ok(byName("Margarita").alcohol); });
test("pop is NOT alcohol", () => assert.ok(!byName("Coke").alcohol));
test("modifier follows its parent", () => assert.ok(!byName("Extra Dip").alcohol));
test("payment line ignored", () => assert.ok(!r.items.some((i) => /visa/i.test(i.name))));

test("calculates alcohol tax + tip", () => {
  const c = P.calculate(r.items, { taxRate: 5, tipRate: 18, tipOnTax: false });
  assert.equal(c.selected.subtotal, 52.5);
  assert.equal(c.selected.tax, 2.63);
  assert.equal(c.selected.tip, 9.45);
  assert.equal(c.selected.total, 64.58);
});

test("tip on after-tax amount", () => {
  const c = P.calculate([{ amount: 100, alcohol: true }], { taxRate: 5, tipRate: 20, tipOnTax: true });
  assert.equal(c.selected.tip, 21);
});

test("price on next line + discounts", () => {
  const x = P.parse("Mojito\n12.00\nHappy hour discount  -2.00\nIPA Pint $8.25 T");
  assert.equal(x.items.length, 3);
  assert.equal(x.items[0].amount, 12);
  assert.equal(x.items[1].amount, -2);
  assert.equal(x.items[2].amount, 8.25);
  assert.ok(x.items[2].alcohol);
});

test("custom keywords", () => {
  assert.ok(P.isAlcohol("Flight of four", ["flight"]));
  assert.ok(!P.isAlcohol("Beer nuts", [], ["beer nuts"]));
});

test("fixes common OCR mistakes", () => {
  const t = P.normalizeOcrText("Margarita  13 .00\nIPA Pint  S8.25\nWings | 1O.50\nLager 7 50");
  assert.equal(t, "Margarita  13.00\nIPA Pint  $8.25\nWings   10.50\nLager 7.50");
});

test("quality: good receipt passes", () => {
  const q = P.assessQuality(r, { confidence: 92, fromImage: true });
  assert.equal(q.level, "ok");
});

test("quality: blurry picture is flagged", () => {
  assert.equal(P.assessQuality(r, { confidence: 60, fromImage: true }).level, "warn");
  assert.equal(P.assessQuality(r, { confidence: 30, fromImage: true }).level, "error");
});

test("quality: no prices is an error", () => {
  const q = P.assessQuality(P.parse("hello world\nthis is not a receipt"), {});
  assert.equal(q.level, "error");
});

test("quality: subtotal mismatch is a warning", () => {
  const q = P.assessQuality(P.parse("Beer 7.00\nWings 12.00\nSubtotal 25.00\nTotal 25.00"), {});
  assert.equal(q.level, "warn");
  assert.match(q.messages.join(" "), /subtotal/);
});

test("number-only line isn't glued to an invoice line", () => {
  const x = P.parse("INVOICE 1179\n276.15\nTOTAL\nGRATUITY 49.71\nBeer 7.00\nSubtotal 7.00");
  assert.equal(x.items.length, 1);
  assert.equal(x.tipSum, 49.71);
});

test("Borough-style receipt: wine sizes, Net Total, misread tax", () => {
  const x = P.parse(P.normalizeOcrText(`1 Mango Tango Wheat  $10.00 - |
2 Gaz Salentein Chard  $48.00
1 60z Borough Red  $9.00
1 Salmon Block  $55.00
1 Falafel  $24.00
Net Total:  $146.00
OT  $7.30
TOTAL:  $153.30`));
  assert.deepEqual(x.items.map((i) => i.alcohol), [true, true, true, false, false]);
  assert.equal(x.subtotal, 146);
  assert.equal(x.taxSum, 7.3);
  assert.equal(x.detectedTaxRate, 5);
});

test("claim math matches a hand calculation", () => {
  const items = [{ amount: 93, alcohol: true }, { amount: 170, alcohol: false }];
  const c = P.calculate(items, { taxRate: 5, tipRate: 18.9 });
  assert.equal(c.rest.total, 210.63);
});

const WORLD={
mexico:`TAQUERIA EL FAROLITO
Mesa 4   Mesero: Luis
2 Tacos al pastor        $90.00
1 Michelada              $75.00
1 Cerveza Artesanal      $85.00
1 Agua de jamaica        $35.00
1 Margarita              $120.00
Subtotal                 $405.00
IVA 16%                   $64.80
Propina 10%               $40.50
Total                    $510.30`,
poland:`PARAGON FISKALNY
Pierogi ruskie 1 x 28,00 28,00 C
Piwo Tyskie 0,5l 1 x 14,00 14,00 A
Żurek 1 x 19,00 19,00 C
Wódka Wyborowa 50ml 2 x 9,00 18,00 A
Kompot 1 x 8,00 8,00 C
SPRZEDAŻ OPODATKOWANA A 32,00
PTU A 23% 5,98
PTU C 8% 4,00
SUMA PLN 87,00
Karta 87,00`,
germany:`Gasthaus Zum Löwen
Tisch 12
1 Weißbier 0,5l        4,90
1 Schnitzel Wiener Art 16,50
1 Apfelschorle          3,80
2 Rotwein 0,2l         13,00
Summe EUR              38,20
MwSt 19% 6,10
Gegeben Bar 40,00`,
thailand:`ร้านอาหาร ทะเลสวย
ผัดไทย          120.00
ต้มยำกุ้ง        180.00
เบียร์สิงห์       90.00
น้ำมะพร้าว        60.00
Leo Beer Large   110.00
Subtotal         560.00
Service Charge 10%  56.00
VAT 7%            43.12
Total            659.12`,
japan:`居酒屋 さくら
生ビール         ¥600
枝豆             ¥400
焼き鳥盛り合わせ  ¥1,200
ハイボール       ¥500
ウーロン茶       ¥350
小計            ¥3,050
消費税10%        ¥305
合計            ¥3,355`,
india:`SPICE GARDEN
GSTIN 29ABCDE1234F1Z5
Butter Chicken      420.00
Garlic Naan         120.00
Kingfisher Pint     280.00
Old Monk Large Peg  350.00
Sweet Lassi         110.00
Sub Total         1,280.00
CGST 2.5%           16.25
SGST 2.5%           16.25
VAT on Liquor 20%  126.00
Service Charge 10% 128.00
Grand Total      1,566.50`,
jamaica:`SCOTCHIES MONTEGO BAY
Jerk Chicken 1/4    J$1,200.00
Festival            J$300.00
Red Stripe          J$450.00
Rum Punch           J$800.00
Ting                J$250.00
Subtotal            J$3,000.00
GCT 15%             J$450.00
Total               J$3,450.00`,
france:`Brasserie du Coin
1 Croque Monsieur       11,50
1 Pression Kronenbourg   6,00
1 Verre de vin rouge     7,00
1 Café                   2,50
TOTAL TTC               27,00
TVA 10%                  2,45`,
russia:`Ресторан
Борщ           450,00
Пиво Балтика   300,00
Водка 50мл     250,00
Чай            150,00
Итого         1150,00`,
};

const alc = (r) => r.items.map((i) => i.status === "alcohol");
test("Mexico: cerveza artesanal, michelada, IVA, propina", () => {
  const r = P.parse(WORLD.mexico);
  assert.deepEqual(alc(r), [false, true, true, false, true]);
  assert.equal(r.detectedTaxRate, 16); assert.equal(r.detectedTipRate, 10);
});
test("Poland: piwo, wódka, PTU already included", () => {
  const r = P.parse(WORLD.poland);
  assert.deepEqual(alc(r), [false, true, false, true, false]);
  assert.equal(r.items[3].qty, 2); assert.equal(r.taxIncluded, true); assert.equal(r.total, 87);
});
test("Germany: Weißbier, Rotwein, MwSt included, cash line ignored", () => {
  const r = P.parse(WORLD.germany);
  assert.deepEqual(alc(r), [true, false, false, true]); assert.equal(r.taxIncluded, true);
});
test("Thailand: Thai script beer, service charge, VAT 7%", () => {
  const r = P.parse(WORLD.thailand);
  assert.deepEqual(alc(r), [false, false, true, false, true]);
  assert.equal(r.detectedTaxRate, 7); assert.equal(r.detectedTipRate, 10);
});
test("Japan: yen without decimals, 生ビール, ハイボール", () => {
  const r = P.parse(WORLD.japan);
  assert.equal(r.items.length, 5); assert.equal(r.items[2].amount, 1200);
  assert.equal(r.items[0].status, "alcohol"); assert.equal(r.items[3].status, "alcohol"); assert.equal(r.items[4].status, "food");
});
test("India: lakh-style numbers, CGST+SGST, liquor-only VAT", () => {
  const r = P.parse(WORLD.india);
  assert.deepEqual(alc(r), [false, false, true, true, false]);
  assert.equal(r.subtotal, 1280); assert.equal(r.detectedTaxRate, 5); assert.equal(r.alcoholOnlyTax, 126);
  const c = P.calculate(r.items, { taxRate: 5, tipRate: 10, alcoholOnlyTax: 126 });
  assert.equal(c.selected.tax, 126); assert.equal(c.rest.tax, 32.5);
});
test("Jamaica: J$, Red Stripe, rum punch, GCT", () => {
  const r = P.parse(WORLD.jamaica);
  assert.deepEqual(alc(r), [false, false, true, true, false]); assert.equal(r.detectedTaxRate, 15);
});
test("France: pression, vin, TVA included, 'Monsieur' isn't EUR", () => {
  const r = P.parse(WORLD.france);
  assert.equal(r.items[0].name, "Croque Monsieur"); assert.deepEqual(alc(r), [false, true, true, false]);
  assert.equal(r.taxIncluded, true);
});
test("Russia: Cyrillic пиво, водка", () => {
  assert.deepEqual(alc(P.parse(WORLD.russia)), [false, true, true, false]);
});
test("prices: 1.234,56 and 1 234,56 and 1,23,456.00", () => {
  assert.equal(P.findPrice("Wein 1.234,56").amount, 1234.56);
  assert.equal(P.findPrice("Wein 1 234,56").amount, 1234.56);
  assert.equal(P.findPrice("Party 1,23,456.00").amount, 123456);
  assert.equal(P.findPrice("Wings 10 120.00").amount, 120);
});
test("no cross-language typo matches ('Special' isn't the beer 'Specjal')", () => {
  assert.equal(P.classifyItem("Mystery Special").status, "unknown");
  assert.equal(P.classifyItem("Mango Tango Wieat").status, "alcohol"); // English typo still caught
});

test("no whole-number 'items' from a card slip or junk", () => {
  const r = P.parse("TRANS REF 1179\nTABLE 41\nCHECK 133718\nINVOICE 1179\nTOTAL 276.15\nGRATUITY 49.71\nAPPROVED AMOUNT 325.86\nJunk text 4521");
  assert.equal(r.items.length, 0); assert.equal(r.tipSum, 49.71);
});

test("unknown names are reported as unknown, not food", () => {
  assert.equal(P.classifyItem("Wednesday Brass").status, "unknown");
});

console.log(`\n${passed} passed`);
