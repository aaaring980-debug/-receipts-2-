/*
 * drinks.js — the word lists used to recognise drinks and food on receipts, in many languages.
 *
 * Your team can add to any list: one word or phrase per entry, any language or script.
 * Matching ignores capital letters and accents ("biere" also matches "bière", "wodka" matches "wódka").
 *
 *   ALCOHOL            words/brands that mean an alcoholic drink
 *   NON_ALCOHOLIC      markers that always mean NO alcohol ("virgin", "0.0", "sin alcohol") — beat everything
 *   FOOD               food, including dishes with an alcohol word as an ingredient ("beer battered fish",
 *                      "pasta alla vodka", "Margarita pizza") — beats the ALCOHOL list
 *   SOFT_DRINKS        non-alcoholic drinks — but an ALCOHOL word on the same line still wins
 *                      ("Ron con Coca-Cola" is a drink)
 */
(function (root) {
  "use strict";

  const ALCOHOL = [
    // ---------- English (Canada, US, UK, Ireland, Australia) ----------
    "beer", "beers", "ipa", "neipa", "lager", "ale", "pale ale", "stout", "porter", "pilsner", "pils", "pint", "pints",
    "half pint", "pitcher", "jug of beer", "draft", "draught", "on tap", "tallboy", "sleeve", "schooner", "middy",
    "hefeweizen", "sour", "gose", "saison", "bitter", "cask", "real ale", "shandy", "snakebite", "radler", "kolsch",
    "wheat", "hazy", "blonde", "amber ale", "red ale", "brown ale", "dunkel", "bock", "tripel", "dubbel", "craft beer",
    "wine", "red wine", "white wine", "house red", "house white", "house wine", "glass of", "bottle of", "btl", "carafe",
    "sparkling wine", "cabernet", "cab sauv", "cab", "merlot", "pinot", "pinot noir", "pinot grigio", "chardonnay", "chard", "sauvignon",
    "sauv blanc", "riesling", "malbec", "shiraz", "syrah", "zinfandel", "moscato", "prosecco", "champagne",     "rose wine", "port", "sherry", "vermouth",
    "cocktail", "cocktails", "martini", "margarita", "margaritas", "mojito", "caesar", "caesars", "bloody mary",
    "negroni", "old fashioned", "manhattan", "mimosa", "mimosas", "bellini", "spritz", "daiquiri", "paloma", "cosmo",
    "cosmopolitan", "mule", "moscow mule", "highball", "long island", "g&t", "gin and tonic", "gin & tonic", "pimm's",
    "vodka", "gin", "rum", "tequila", "whisky", "whiskey", "bourbon", "scotch", "rye", "brandy", "cognac", "mezcal",
    "liqueur", "schnapps", "absinthe", "sake", "soju", "cider", "hard seltzer", "white claw", "truly",
    "shot", "shots", "double", "liquor", "alcohol", "bar tab", "oz liquor",
    "budweiser", "bud light", "coors", "coors light", "molson", "labatt", "kokanee", "big rock", "alley kat",
    "keith's", "sleeman", "michelob", "blue moon", "stella", "stella artois", "heineken", "guinness", "kilkenny",
    "smithwick's", "carling", "fosters", "strongbow", "magners", "bulmers", "baileys", "kahlua", "jager",
    "jagermeister", "fireball", "hennessy", "crown royal", "jameson", "jack daniels", "johnnie walker", "patron",
    "casamigos", "grey goose", "smirnoff", "bacardi", "captain morgan", "tanqueray", "bombay", "hendricks",
    "absolut", "aperol", "campari", "okami",

    // ---------- Spanish (Spain) ----------
    "cerveza", "cervezas", "cerveza artesanal", "cana", "canas", "tercio", "quinto", "doble de cerveza", "clara",
    "jarra de cerveza", "vino", "vinos", "vino tinto", "vino blanco", "vino rosado", "copa de vino", "copa de cava",
    "tinto de verano", "sangria", "cava", "vermut", "vermu", "rebujito", "orujo", "pacharan", "sidra", "licor",
    "chupito", "chupitos", "cubata", "cubatas", "copa", "gin tonic", "ron", "whisky", "mahou", "estrella damm",
    "estrella galicia", "alhambra", "san miguel", "cruzcampo", "ambar", "voll-damm", "rioja", "ribera", "albarino",
    "verdejo", "tempranillo", "garnacha", "fino", "manzanilla", "jerez",

    // ---------- Mexico & Latin America ----------
    "chela", "chelas", "cheve", "caguama", "caguamas", "ballena", "cubeta", "cubetazo", "michelada", "micheladas",
    "chelada", "cantarito", "pulque", "sotol", "raicilla", "charanda", "bacanora", "tequila", "mezcal", "trago",
    "tragos", "torito", "rompope", "xtabentun", "tecate", "indio", "bohemia", "victoria", "carta blanca", "xx lager",
    "dos equis", "modelo", "negra modelo", "modelo especial", "corona", "coronita", "pacifico", "sol", "montejo",
    "don julio", "jose cuervo", "cuervo", "herradura", "jimador", "casa dragones", "centenario", "400 conejos",
    "pisco", "pisco sour", "caipirinha", "cachaca", "aguardiente", "guaro", "chicha", "fernet", "quilmes", "aguila",
    "club colombia", "poker", "cusquena", "pilsen", "presidente", 
    // ---------- Polish ----------
    "piwo", "piwa", "piw", "piwko", "piwo z beczki", "beczkowe", "wino", "wina", "wino czerwone", "wino biale",
    "kieliszek wina", "wodka", "wodki", "nalewka", "nalewki", "likier", "drink", "drinki", "grzaniec", "grzane wino",
    "miod pitny", "zubrowka", "soplica", "wyborowa", "zoladkowa", "belvedere", "chopin", "zywiec", "tyskie", "lech",
    "okocim", "warka", "harnas", "perla", "ksiazece", "somersby", "redd's", "kasztelan", "specjal", "tatra", "lomza",
    "setka", "lufa", "shot wodki",

    // ---------- German / Austrian / Swiss ----------
    "bier", "biere", "pils", "weizen", "weissbier", "weizenbier", "hefeweizen", "helles", "dunkles", "export",
    "kolsch", "altbier", "mass", "masskrug", "halbe", "seidel", "krugel", "alster", "russ", "wein", "rotwein",
    "weisswein", "weinschorle", "schorle weiss", "spritzer", "sekt", "schnaps", "korn", "obstler", "williams",
    "gluhwein", "apfelwein", "appler", "jagermeister", "krombacher", "beck's", "becks", "paulaner", "erdinger",
    "warsteiner", "bitburger", "lowenbrau", "augustiner", "hofbrau", "franziskaner", "weihenstephaner", "radeberger",
    "veltins", "gosser", "stiegl", "ottakringer", "feldschlosschen", "grauburgunder", "gruner veltliner",

    // ---------- French / Belgian / Swiss ----------
    "biere", "bieres", "pression", "demi", "pinte", "panache", "vin", "vins", "vin rouge", "vin blanc", "verre de vin",
    "pichet", "carafe de vin", "aperitif", "apero", "digestif", "kir", "kir royal", "pastis", "ricard", "calvados",
    "armagnac", "cidre", "cremant", "kronenbourg", "leffe", "chimay", "duvel", "hoegaarden", "jupiler",
    "affligem", "grimbergen", "la chouffe", "westmalle", "rochefort", "orval", "bordeaux", "bourgogne", "beaujolais",
    "chablis", "sancerre", "cotes du rhone",

    // ---------- Italian ----------
    "birra", "birre", "birra alla spina", "spina", "vino rosso", "vino bianco", "calice", "calice di vino",
    "bottiglia di vino", "quartino", "spritz", "aperol spritz", "campari spritz", "hugo", "grappa", "limoncello",
    "amaro", "sambuca", "averna", "montenegro", "peroni", "nastro azzurro", "moretti", "menabrea", "ichnusa",
    "chianti", "barolo", "lambrusco", "montepulciano", "primitivo", "nero d'avola", "vermentino", "franciacorta",

    // ---------- Portuguese / Brazilian ----------
    "cerveja", "cervejas", "chopp", "chope", "fino", "caneca", "vinho", "vinho tinto", "vinho branco",
    "vinho verde", "taca de vinho", "porto", "ginjinha", "super bock", "sagres", "brahma", "skol", "antarctica",
    "bohemia", "caipiroska",

    // ---------- Dutch / Nordic / Baltic ----------
    "biertje", "fluitje", "vaasje", "wijn", "rode wijn", "witte wijn", "jenever", "borrel", "grolsch", "amstel",
    "hertog jan",     "fadol", "fatol", "olut", "vin", "rodvin", "hvidvin", "rodvin", "vitt vin", "viini", "snaps", "akvavit",
    "aquavit", "siideri", "lonkero", "glogg", "carlsberg", "tuborg", "koskenkorva", "lapin kulta", "karhu", "koff",
    "alus", "vynas", "vein", "vins", "svyturys", "saku", "a. le coq", "utenos", "aldaris",

    // ---------- Central & Eastern Europe (Latin script) ----------
    "pivo", "piva", "tocene", "vino", "slivovice", "becherovka", "pilsner urquell", "kozel", "budvar", "staropramen",
    "gambrinus", "zlaty bazant", "sor", "csapolt", "bor", "froccs", "palinka", "unicum", "dreher", "soproni",
    "bere", "tuica", "palinca", "ursus", "timisoreana", "rakija", "sljivovica", "ozujsko", "karlovacko", "lasko",
    "jelen", "pelinkovac", "bira", "sarap", "raki", "efes", "votka", "viski",

    // ---------- Greek ----------
    "μπυρα", "μπιρα", "κρασι", "ουζο", "τσιπουρο", "ρακι", "ρετσινα", "μεταξα", "mythos", "ouzo", "tsipouro",
    "retsina", "metaxa", "alfa beer", "fix hellas",

    // ---------- Cyrillic (Russian, Ukrainian, Bulgarian, Serbian, Macedonian) ----------
    "пиво", "пива", "вино", "вина", "водка", "горилка", "коньяк", "виски", "вiскi", "ром", "джин", "текила",
    "шампанское", "игристое", "сидр", "ракия", "ракија", "бира", "ликер", "лiкер", "настойка", "медовуха",
    "балтика", "оболонь", "загорка", "каменица", "шумско", "пиво разливное", "крушовица",

    // ---------- Caribbean / Jamaica ----------
    "red stripe", "dragon stout", "appleton", "wray & nephew", "wray and nephew", "overproof", "white rum",
    "rum punch", "rum & coke", "magnum tonic", "tonic wine", "smirnoff ice", "carib", "kalik",
    "mount gay", "sangster's", "devon house stout", "heineken", "presidente", "hennessy",

    // ---------- India ----------
    "kingfisher", "bira 91", "bira", "simba", "haywards", "hayward 5000", "godfather", "old monk", "mcdowell's",
    "mcdowells", "royal stag", "blenders pride", "imperial blue", "officer's choice", "8pm", "magic moments",
    "amrut", "paul john", "teacher's", "100 pipers", "antiquity", "rockford", "black dog",
    "sula", "fratelli", "grover", "peg", "large peg", "small peg", "breezer", "feni", "toddy", "arrack",
    "daru", "sharab", "beer pint", "pint beer", "draught beer",
    "बियर", "बीयर", "शराब", "वाइन", "व्हिस्की", "रम", "वोडका", "दारू",

    // ---------- Thailand ----------
    "เบียร์", "เบียร์สด", "ไวน์", "เหล้า", "วิสกี้", "ค็อกเทล", "สิงห์", "ลีโอ", "ไฮเนเก้น", "แสงโสม", "หงส์ทอง",
    "แม่โขง", "รีเจนซี่", "สาโท", "เบียร์ช้าง", "singha", "chang", "leo", "sangsom", "hong thong", "mekhong",
    "regency", "tiger", "federbrau", "archa", "cheers beer", "bucket",

    // ---------- Chinese ----------
    "啤酒", "生啤", "扎啤", "精酿", "葡萄酒", "红酒", "白葡萄酒", "白酒", "黄酒", "洋酒", "清酒", "威士忌", "伏特加",
    "朗姆", "龙舌兰", "鸡尾酒", "香槟", "青岛", "哈尔滨", "雪花", "燕京", "茅台", "五粮液", "二锅头", "绍兴酒", "高粱",
    "tsingtao", "harbin", "snow beer", "yanjing", "baijiu", "moutai", "erguotou", "kaoliang",

    // ---------- Japanese ----------
    "ビール", "生ビール", "瓶ビール", "地ビール", "クラフトビール", "生中", "中ジョッキ", "大ジョッキ", "ジョッキ",
    "ハイボール", "角ハイ", "サワー", "チューハイ", "酎ハイ", "レモンサワー", "焼酎", "日本酒", "冷酒", "熱燗", "純米",
    "吟醸", "大吟醸", "梅酒", "ワイン", "グラスワイン", "カクテル", "ウイスキー", "飲み放題", "アサヒ", "キリン",
    "サッポロ", "サントリー", "エビス", "プレモル", "スーパードライ", "kirin", "asahi", "sapporo", "suntory", "yebisu",
    "nomihodai", "chuhai", "shochu", "umeshu", "nihonshu", "ウーロンハイ", "緑茶ハイ", "茶割り", "水割り", "お湯割り",
    "ロック", "酒", "徳利", "熱燗",

    // ---------- Korean ----------
    "맥주", "생맥주", "소주", "막걸리", "와인", "칵테일", "양주", "위스키", "하이볼", "청하", "카스", "테라", "하이트",
    "참이슬", "처음처럼", "진로", "복분자", "soju", "makgeolli", "cass", "terra", "hite", "chamisul", "jinro",

    // ---------- Southeast Asia (other) ----------
    "bia", "bia hoi", "ruou", "san miguel", "red horse", "tanduay", "emperador", "bintang", "anker", "bir", "arak",
    "tuak", "saigon beer", "beerlao",
  ];

  const NON_ALCOHOLIC = [
    "non-alcoholic", "non alcoholic", "alcohol-free", "alcohol free", "n/a beer", "na beer", "mocktail", "mocktails",
    "virgin", "0.0", "0,0", "0%", "zero proof", "dealcoholized", "sin alcohol", "sin alcol", "cerveza sin",
    "sans alcool", "alkoholfrei", "bezalkoholowe", "bezalkoholowy", "analcolico", "analcolica", "sem alcool",
    "alcoholvrij", "alkoholfri", "безалкогольное", "безалкогольний", "ノンアルコール", "ノンアル", "无醇", "无酒精", "무알콜",
    "ไม่มีแอลกอฮอล์", "root beer", "ginger beer", "ginger ale", "birch beer",
  ];

  // Food: beats the ALCOHOL list ("beer battered fish", "Margarita pizza", "tiger prawns" are food).
  const FOOD = [
    "salad", "battered", "beer battered", "rum cake", "sauce", "glaze", "glazed", "braised", "marinated", "cheese",
    "bread", "soup", "fries", "sour cream", "sourdough", "bbq", "layer", "steak", "ribeye", "sirloin", "striploin",
    "tenderloin", "filet", "prime rib", "salmon", "patty", "burger", "chicken", "wings", "fish", "mussels", "risotto",
    "pasta", "whole wheat", "wheat bread", "wheat toast", "cake", "tiramisu", "coq au vin", "alla vodka",
    "al vino", "au vin", "bourguignon", "cerveza battered", "a la cerveza", "al tequila", "ensalada", "sopa",
    "salsa", "pollo", "pescado", "sałatka", "salatka", "zupa", "salade", "sauce au", "suppe", "salat", "insalata",
    "zuppa", "beer can chicken", "drunken noodles", "pad kee mao", "drunken", "borracho", "borrachos",
    "frijoles charros", "rum raisin", "rhum baba", "baba au rhum", "ice cream", "helado", "gelato", "sorbet",
    "prawns", "shrimp", "camarones", "gambas", "pizza", "festival", "croque monsieur", "croque", "枝豆", "焼き鳥",
    "刺身", "天ぷら", "冷奴", "ポテト", "唐揚げ", "焼きそば", "お通し", "サラダ", "ご飯", "味噌汁", "定食", "丼",
    "宫保鸡丁", "饭", "包子", "炒面", "锅", "삼겹살", "찌개", "전", "떡볶이", "치킨",
    "chicken", "pollo", "poulet", "hahnchen", "huhn", "kurczak", "frango", "курица", "ไก่", "鸡", "鶏", "치킨",
    "beef", "carne", "res", "boeuf", "rind", "wolowina", "pork", "cerdo", "porc", "schwein", "wieprzowina", "lamb",
    "fish", "pescado", "poisson", "fisch", "ryba", "pesce", "peixe", "shrimp", "camarones", "gambas", "prawns",
    "rice", "arroz", "riz", "reis", "ryz", "riso", "ข้าว", "饭", "ご飯", "밥", "चावल",
    "salad", "ensalada", "salade", "salat", "salatka", "insalata", "soup", "sopa", "soupe", "suppe", "zupa", "zuppa",
    "bread", "pan", "pain", "brot", "chleb", "pane", "pao", "fries", "papas", "frites", "pommes", "frytki",
    "pizza", "pasta", "spaghetti", "lasagna", "burger", "hamburguesa", "sandwich", "wrap", "taco", "tacos",
    "quesadilla", "burrito", "enchiladas", "nachos", "guacamole", "torta", "tamal", "tamales", "pozole", "elote",
    "churros", "chilaquiles", "mole", "tortilla", "tapas", "paella", "patatas", "croquetas", "jamon", "pierogi",
    "pierogies", "zurek", "bigos", "kotlet", "schabowy", "schnitzel", "wurst", "bratwurst", "currywurst",
    "croissant", "crepe", "quiche", "risotto", "tiramisu", "dessert", "postre", "cake", "pastel", "gateau", "kuchen",
    "ciasto", "ice cream", "helado", "glace", "eis", "lody", "gelato", "curry", "naan", "roti", "paratha", "biryani",
    "dal", "daal", "paneer", "tikka", "masala", "samosa", "dosa", "idli", "thali", "tandoori", "pakora", "raita",
    "jerk", "ackee", "saltfish", "bammy", "callaloo", "rice and peas", "oxtail", "curry goat",
    "pad thai", "tom yum", "som tam", "green curry", "massaman", "khao", "sushi", "sashimi", "ramen", "udon",
    "gyoza", "tempura", "yakitori", "karaage", "donburi", "kimchi", "bibimbap", "bulgogi", "tteokbokki", "dumpling",
    "dumplings", "dim sum", "noodles", "fried rice", "spring rolls", "steak", "wings", "appetizer", "entree",
    "side", "dessert", "veggie", "falafel", "hummus", "kebab", "gyro", "souvlaki", "moussaka",
    "борщ", "пельмени", "блины", "салат", "суп", "хлеб", "ラーメン", "寿司", "餃子", "唐揚げ", "面", "饺子", "炒饭",
    "김치", "비빔밥", "불고기", "라면", "ผัดไทย", "ต้มยำ", "ส้มตำ", "แกง", "दाल", "रोटी", "पनीर", "बिरयानी",
  ];

  // Soft drinks: mean "not alcohol" only when no ALCOHOL word is on the line ("Ron con Coca-Cola" is a drink).
  const SOFT_DRINKS = [
    "ting", "bigga", "kola champagne", "d&g", "apfelschorle", "schorle", "spezi", "apfelsaft", "mineralwasser",
    "sprudel", "orangina", "perrier", "san pellegrino", "chinotto", "inca kola", "jarritos", "sidral", "boing",
    "thums up", "limca", "frooti", "maaza", "sting", "yakult", "calpis", "ramune", "コーラ", "ラムネ",
    "coke", "coca cola", "coca-cola", "cola", "diet coke", "pepsi", "sprite", "fanta", "7up", "pop", "soda", "soft drink",
    "refresco", "agua", "agua mineral", "agua de jamaica", "horchata", "tamarindo", "limonada", "lemonade", "limonade",
    "water", "sparkling water", "still water", "wasser", "woda", "acqua", "agua con gas", "agua sin gas", "agua",
    "coffee", "cafe", "kaffee", "kawa", "caffe", "espresso", "cappuccino", "latte", "americano", "macchiato", "mocha",
    "tea", "herbata", "chai", "masala chai", "lassi", "juice", "jugo", "zumo", "jus", "saft",
    "sok", "succo", "suco", "smoothie", "milkshake", "batido", "malteada", "kompot", "ayran", "tonic water", "red bull",
    "monster", "energy drink", "iced tea", "hot chocolate", "chocolate caliente", "nimbu pani", "coconut water",
    "чай", "кофе", "кава", "вода", "сок", "компот", "морс", "ชา", "กาแฟ", "น้ำเปล่า", "น้ำส้ม", "น้ำมะพร้าว",
    "茶", "咖啡", "可乐", "果汁", "矿泉水", "お茶", "コーヒー", "ウーロン茶", "烏龍茶", "コーラ", "ジュース", "水",
    "커피", "콜라", "사이다", "주스", "생수", "चाय", "कॉफी", "पानी", "लस्सी",
  ];

  // Words that may also match with one wrong letter (to catch blurry-picture typos like "Wieat" for "wheat").
  // Only the English drink words and English dishes: in many languages, one letter turns one word into another.
  const FUZZY = ALCOHOL.slice(0, ALCOHOL.indexOf("cerveza")).concat(FOOD.slice(0, FOOD.indexOf("prawns")));

  const api = { ALCOHOL, NON_ALCOHOLIC, FOOD, SOFT_DRINKS, FUZZY };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.ReceiptDrinks = api;
})(typeof window !== "undefined" ? window : globalThis);
