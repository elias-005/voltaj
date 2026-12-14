// Expanded Stardew Valley-Scale Town Data (World coordinates 0..100 mapped to 2400x1700 px!)
const SPECIAL_LOCATIONS = [
  { id: 'shop',        name: 'Elektrikçi Dükkanın',   type: 'shop',        icon: '🏪', x: 50, y: 40 },
  { id: 'familyhome',  name: 'Evimiz (Elif & Kerem)', type: 'familyhome',  icon: '🏡', x: 50, y: 58 },
  { id: 'scrap',       name: 'Hurdacı Osman',         type: 'scrap',       icon: '♻️', x: 86, y: 84 },
  { id: 'blackmarket', name: 'Arka Sokak',            type: 'blackmarket', icon: '🕶️', x: 14, y: 86 },
  { id: 'santiye',     name: 'Demir Şantiyesi',       type: 'santiye',     icon: '🏗️', x: 12, y: 76 },
  { id: 'fabrika',     name: 'Yıldız Tekstil Fab.',   type: 'fabrika',     icon: '🏭', x: 89, y: 76 },
  // NPC Shops along the avenues!
  { id: 'npcshop_kahve',   name: 'Cemal\'in Kıraathanesi', type: 'npcshop', icon: '☕', x: 38, y: 40, owner: 'Kahveci Cemal',  blurb: 'Taze demlenmiş çay kokusu geliyor. Kasaba sakinleri sabahları burada toplanır.' },
  { id: 'npcshop_manav',   name: 'Yusuf\'un Manavı',       type: 'npcshop', icon: '🍅', x: 29, y: 40, owner: 'Manav Yusuf',    blurb: 'Taze köy domatesi, çilek ve sebzeler özenle dizilmiş.' },
  { id: 'npcshop_berber',  name: 'Berber Rıza',            type: 'npcshop', icon: '✂️', x: 61, y: 40, owner: 'Berber Rıza',    blurb: 'Klasik kasaba berberi. Rıza usta içeride makas şıkırdatıyor.' },
  { id: 'npcshop_firin',   name: 'Ahmet\'in Fırını',       type: 'npcshop', icon: '🥖', x: 70, y: 40, owner: 'Fırıncı Ahmet',  blurb: 'Sıcacık ekmek ve simit kokusu sokağa taşıyor!' },
  { id: 'npcshop_postane', name: 'Kasaba Postanesi',       type: 'npcshop', icon: '📮', x: 61, y: 58, owner: 'Postacı Emre',   blurb: 'Kasabanın fatura ve mektuplarının dağıtıldığı küçük postane.' }
];

// 18 detached houses and villas spread across the large scrollable village
const TOWN_HOUSES = [
  { id: 'h1',  name: 'Çamlı Ev',        kind: 'house', icon: '🏠', x: 14, y: 15, npc: 'Mehmet Amca',   avatar: '👴🏻', trait: 'saf',        traitLabel: 'Saf / Güvenen',      basePay: 220 },
  { id: 'h2',  name: 'Lale Konağı',     kind: 'villa', icon: '🏡', x: 30, y: 13, npc: 'Selin Hanım',   avatar: '👩🏻', trait: 'zengin',     traitLabel: 'Zengin Villa',       basePay: 360 },
  { id: 'h3',  name: 'Güneş Ev',        kind: 'house', icon: '🏠', x: 46, y: 14, npc: 'Hasan Bey',     avatar: '👨🏻', trait: 'dikkatli',   traitLabel: 'Dikkatli / Bilgili', basePay: 240 },
  { id: 'h4',  name: 'Papatya Villası', kind: 'villa', icon: '🏡', x: 64, y: 13, npc: 'Ayşe Hanım',    avatar: '👩🏼', trait: 'saf',        traitLabel: 'Saf / Güvenen',      basePay: 350 },
  { id: 'h5',  name: 'Zeytinli Villa',  kind: 'villa', icon: '🏡', x: 82, y: 15, npc: 'Murat Bey',     avatar: '🧔🏻', trait: 'zengin',     traitLabel: 'Zengin Villa',       basePay: 390 },

  { id: 'h6',  name: 'Mavi Müstakil',   kind: 'house', icon: '🏠', x: 12, y: 35, npc: 'Fatma Teyze',   avatar: '👵🏻', trait: 'saf',        traitLabel: 'Saf / Güvenen',      basePay: 210 },
  { id: 'h7',  name: 'Ihlamur Evi',     kind: 'house', icon: '🏠', x: 28, y: 33, npc: 'Emre',          avatar: '🧑🏻', trait: 'dikkatli',   traitLabel: 'Dikkatli / Bilgili', basePay: 250 },
  { id: 'h8',  name: 'Meşe Villası',    kind: 'villa', icon: '🏡', x: 72, y: 33, npc: 'Deniz Hanım',   avatar: '👩🏽', trait: 'zengin',     traitLabel: 'Zengin Villa',       basePay: 370 },
  { id: 'h9',  name: 'Kırlangıç Evi',   kind: 'house', icon: '🏠', x: 88, y: 35, npc: 'Kemal Usta',    avatar: '👨🏽', trait: 'dikkatli',   traitLabel: 'Dikkatli / Bilgili', basePay: 240 },

  { id: 'h10', name: 'Fıstık Çamı Evi', kind: 'house', icon: '🏠', x: 15, y: 54, npc: 'Zeynep Hanım',  avatar: '👩🏻', trait: 'pazarlikci', traitLabel: 'Pazarlıkçı',         basePay: 210 },
  { id: 'h11', name: 'Bademli Ev',      kind: 'house', icon: '🏠', x: 31, y: 53, npc: 'Ali Rıza Bey',  avatar: '👴🏽', trait: 'saf',        traitLabel: 'Saf / Güvenen',      basePay: 225 },
  { id: 'h12', name: 'Vadi Villası',    kind: 'villa', icon: '🏡', x: 69, y: 54, npc: 'Bora Bey',      avatar: '👨🏼', trait: 'zengin',     traitLabel: 'Zengin Villa',       basePay: 410 },
  { id: 'h13', name: 'Söğütlü Ev',      kind: 'house', icon: '🏠', x: 86, y: 55, npc: 'Nermin Hanım',  avatar: '👵🏽', trait: 'pazarlikci', traitLabel: 'Pazarlıkçı',         basePay: 215 },

  { id: 'h14', name: 'Kavak Müstakil',  kind: 'house', icon: '🏠', x: 30, y: 78, npc: 'Tarık',         avatar: '🧑🏽', trait: 'dikkatli',   traitLabel: 'Dikkatli / Bilgili', basePay: 245 },
  { id: 'h15', name: 'Gül Bahçesi Evi', kind: 'house', icon: '🏠', x: 45, y: 82, npc: 'Hatice Teyze',  avatar: '👵🏻', trait: 'saf',        traitLabel: 'Saf / Güvenen',      basePay: 220 },
  { id: 'h16', name: 'Kelebek Villası', kind: 'villa', icon: '🏡', x: 61, y: 80, npc: 'Ebru Hanım',    avatar: '👩🏼', trait: 'zengin',     traitLabel: 'Zengin Villa',       basePay: 380 },
  { id: 'h17', name: 'Yamaç Evi',       kind: 'house', icon: '🏠', x: 50, y: 28, npc: 'Okan Bey',      avatar: '👨🏻', trait: 'pazarlikci', traitLabel: 'Pazarlıkçı',         basePay: 230 },
  { id: 'h18', name: 'Palmiye Villası', kind: 'villa', icon: '🏡', x: 73, y: 86, npc: 'Serkan Bey',    avatar: '🧔🏽', trait: 'dikkatli',   traitLabel: 'Dikkatli / Bilgili', basePay: 360 }
];

// Wandering Town NPCs with Sidewalk-Only Routines, Individual Tempos & Park Visitors!
const TOWN_NPCS = [
  {
    id: 'npc_cemal', name: 'Kahveci Cemal', avatar: '👨🏻‍🦳', shirt: '#92400e', speed: 0.62, isKid: false,
    route: ['kahve', 'meydan', 'manav', 'kahve', 'park_giris'],
    greet: '"Selam usta! Kıraathanede çay taze, iş arasında bir bardak içmeye gel."',
    workTalk: '"Bakır fiyatları bu aralar oynak diyorlar, Hurdacı Osman\'a arada uğra. Bir de şantiye taraflarından garip teklifler geliyormuş, dikkat et!"',
    lifeTalk: '"Sabah dükkanı açtım, öğlen manavdan limon alıp parka uğrayacağım. Kasabanın düzeni güzel."'
  },
  {
    id: 'npc_nuran', name: 'Emekli Öğretmen Nuran', avatar: '👵🏻', shirt: '#7e22ce', speed: 0.48, isKid: false,
    route: ['park_ic', 'park_giris', 'meydan', 'firin', 'park_ic'],
    greet: '"Günaydın evladım! Senin oğlun Kerem lisede çok efendi çocuk, gurur duymalısın."',
    workTalk: '"Kasabadaki eski evlerin tesisatları hep yaşlandı. Dürüst çalışırsan bütün mahalle seni el üstünde tutar."',
    lifeTalk: '"Her gün parkta yürüyüş yapıp bankta kitap okuyorum, çocuklar oynarken izlemek huzur veriyor."'
  },
  {
    id: 'npc_yusuf', name: 'Manav Yusuf', avatar: '🧑🏽‍🌾', shirt: '#15803d', speed: 0.72, isKid: false,
    route: ['manav', 'kahve', 'meydan', 'manav'],
    greet: '"Hoş geldin elektrikçi usta! Manava taze domates, çilek geldi!"',
    workTalk: '"Geçen gün benim manavda sigorta attı, senin gibi işinin ehli adam bulmak zor vallahi."',
    lifeTalk: '"Elif hanım sabah manavdan çilek aldı, galiba sana kek yapacak!"'
  },
  {
    id: 'npc_postaci', name: 'Postacı Emre', avatar: '🧑🏻', shirt: '#1d4ed8', speed: 1.0, isKid: false,
    route: ['postane', 'meydan', 'kuzey_orta', 'kuzey_dogu', 'firin', 'postane'],
    greet: '"Kolay gelsin usta! Hızlı hızlı faturaları dağıtıyorum, durmak yok!"',
    workTalk: '"Şantiyedeki müteahhit yüksek elektrik faturasından söyleniyordu. Sana değişik bir teklifle gelirse şaşırma!"',
    lifeTalk: '"Bütün kasabanın kaldırımlarını arşınlıyorum, adım sayım rekor kırdı!"'
  },
  {
    id: 'npc_berber', name: 'Berber Rıza', avatar: '🧔🏻', shirt: '#b45309', speed: 0.68, isKid: false,
    route: ['berber', 'firin', 'meydan', 'kahve', 'berber'],
    greet: '"Ooo usta hoş geldin! Berber dükkanına beklerim, saç sakal zamanı gelmemiş mi?"',
    workTalk: '"Dükkanda 3\'lü priz lazım olduğunda hemen sana koşuyoruz. Sağlam işçilik her zaman kazandırır."',
    lifeTalk: '"Öğlen fırından simit alıp Cemal\'in orada çay içmek benim günlük rutinim."'
  },
  {
    id: 'npc_elif_walk', name: 'Eşim Elif', avatar: '👩🏻‍🍳', shirt: '#db2777', speed: 0.64, isKid: false,
    route: ['ev', 'park_giris', 'park_ic', 'manav', 'firin', 'ev'],
    greet: '"Canım! Manavdan ve fırından alışveriş yapıp biraz parkta hava alıyorum."',
    workTalk: '"Aman hayatım, yüksek voltajda çalışırken ana şalteri kapatmayı sakın unutma!"',
    lifeTalk: '"Akşam erkenden eve gel de Kerem\'le hep birlikte çay içelim ❤️"'
  },
  // Park-going Women & Children!
  {
    id: 'npc_meryem', name: 'Meryem Hanım', avatar: '👩🏻', shirt: '#0d9488', speed: 0.58, isKid: false,
    route: ['park_ic', 'park_bank', 'park_giris', 'firin', 'park_ic'],
    greet: '"Merhaba usta! Çocukları parka getirdim, hava çok güzel bugün."',
    workTalk: '"Komşular senin LED döşeme işini çok övdü, biz de yakında salonu yaptıracağız!"',
    lifeTalk: '"Parktaki çiçekler ve gölet kasabaya neşe katıyor, akşamüstü hep buradayız."'
  },
  {
    id: 'npc_cocuk_ali', name: 'Küçük Ali', avatar: '🧒🏻', shirt: '#f97316', speed: 1.12, isKid: true,
    route: ['park_oyun', 'park_ic', 'park_bank', 'park_oyun'],
    greet: '"Abi selam! Bak kaydıraktan ne kadar hızlı kayıyorum!"',
    workTalk: '"Abi sen elektrikçi misin? Ben de büyüyünce senin gibi robot ve LED yapacağım!"',
    lifeTalk: '"Parkta kedileri seviyoruz, Pamuk çok tatlı!"'
  },
  {
    id: 'npc_cocuk_zeynep', name: 'Minik Zeynep', avatar: '👧🏻', shirt: '#ec4899', speed: 1.02, isKid: true,
    route: ['park_bank', 'park_oyun', 'park_ic', 'park_giris', 'park_oyun'],
    greet: '"Merhaba elektrikçi amca! Parkta saklambaç oynuyoruz!"',
    workTalk: '"Bizim evin lambası bozulunca annem hemen seni arıyor!"',
    lifeTalk: '"Salıncakta sallanmak çok eğlenceli, sen de gel!"'
  }
];

// Max 3 Interactive Town Cats!
const TOWN_CATS = [
  { id: 'cat_pamuk',  name: 'Pamuk',  coat: '#f8fafc', ear: '#fda4af', homeX: 37, homeY: 63, mood: 'Parkta güneşleniyor' },
  { id: 'cat_tekir',  name: 'Tekir',  coat: '#94a3b8', ear: '#64748b', homeX: 43, homeY: 46, mood: 'Kıraathane önünde mırlıyor' },
  { id: 'cat_sarman', name: 'Sarman', coat: '#f59e0b', ear: '#d97706', homeX: 53, homeY: 60, mood: 'Evinizin önünde oyun istiyor' }
];

// Rare (every 2-3 days) High-Pay, High-Risk Illegal Meter Bypass Offers from Construction Site & Factory
const ILLEGAL_OFFERS = [
  {
    id: 'ill_santiye',
    locId: 'santiye',
    locName: 'Demir Şantiyesi',
    boss: 'Müteahhit Selim',
    avatar: '👷🏽',
    pay: 1650,
    keepSecretChance: 38, // Low chance to stay unnoticed (high risk!)
    fine: 1100,
    text: '"Usta kulağıma iyi iş yaptığın geldi. Şantiyedeki vinç ve beton mikseri çok elektrik yakıyor. Sayacın mührünü kırıp direkt köprü (kaçak hat) çekersen nakit ₺1.650 veririm. Ama denetim sıkı, yakalanma riski yüksek!"'
  },
  {
    id: 'ill_fabrika',
    locId: 'fabrika',
    locName: 'Yıldız Tekstil Fabrikası',
    boss: 'Fabrika Müdürü Haluk',
    avatar: '🤵🏻',
    pay: 2150,
    keepSecretChance: 32, // Even higher reward, even lower chance to stay hidden!
    fine: 1450,
    text: '"Elektrikçi, aramızda kalsın. Dokuma tezgahlarının faturası belimizi büktü. Ana panoda sayacı bypass edip kaçak hat bağlarsan anında ₺2.150 elden nakit! Yalnız TEDAŞ müfettişleri bu bölgeyi sık gezer, riski göze alıyorsan gel."'
  }
];

const CIRCUIT_TEMPLATES = [
  { label: 'Mutfak', amp: '20A' },
  { label: 'Salon', amp: '16A' },
  { label: 'Banyo', amp: '16A' },
  { label: 'Klima', amp: '25A' },
  { label: 'Bahçe', amp: '16A' },
  { label: 'Kombi', amp: '16A' }
];

const JOB_TYPES = {
  fuse: {
    id: 'fuse',
    badge: '⚡ Sigorta',
    name: 'Sigorta Arızası',
    payMult: 1.0,
    dialogues: [
      'Merhaba usta! Akşam fırınla su ısıtıcısını aynı anda açınca çıt diye ses geldi, o hattan beri elektrik yok.',
      'Hoş geldin! Sigorta kutusundan hafif yanık kokusu geldi, kablo ucu bile kararmış olabilir.',
      'Usta yetiş! Klima açıldığı gibi hat gitti. Sigortalardan biri yanmış olmalı, multimetreyle bir bakıver.',
      'İyi günler elektrikçi bey. Bahçe lambaları ve prizler bir anda söndü, kutuya dokunmaya korktum.'
    ]
  },
  rcd: {
    id: 'rcd',
    badge: '🛡️ Kaçak Akım',
    name: 'Kaçak Akım Rölesi',
    payMult: 1.45,
    dialogues: [
      'Usta, sigorta kutusundaki 30mA kaçak akım rölesi TEST tuşuna basınca bile atmıyor! Güvenlik için yenilemek lazım.',
      'Hoş geldin usta. Banyoda hafif kaçak oldu ama kaçak akım rölesi görevini yapmadı, kesin bozulmuş!',
      'Elektrikçi bey, kaçak akım rölesi sürekli takılı kalıyor ve ısınma yapıyor. Yenisiyle değiştirebilir misin?'
    ]
  },
  bulb: {
    id: 'bulb',
    badge: '💡 Ampul',
    name: 'Ampul Değişimi',
    payMult: 0.65,
    dialogues: [
      'Merhaba usta, salonun tavan ampulü patladı. Merdivene çıkmaya çekindim, elektrik çarpmasın diye seni çağırdım.',
      'İyi günler! Mutfak lambası pırpır edip tamamen söndü. Güvenli şekilde yeni LED ampul takabilir misin?',
      'Hoş geldin! Koridordaki ampul yanık kokusu çıkarıp gitti, anahtarı kapatıp yenisini takıver sana zahmet.'
    ]
  },
  led: {
    id: 'led',
    badge: '✨ Alçıpan LED',
    name: 'Alçıpan LED Döşeme',
    payMult: 1.75,
    dialogues: [
      'Merhaba usta! Salonumuzun alçıpan tavan gizli ışık kanalına sıcak beyaz LED şerit ve 12V trafo döşetmek istiyoruz.',
      'Hoş geldin! Alçıpan kartonpiyer içi boş kaldı, etrafına şık bir gizli LED şerit çekebilir misin?',
      'Usta, villanın oturma odasına alçıpan içi gizli LED aydınlatma yaptıracağız. Trafo bağlantısını temiz yapalım.'
    ]
  }
};

const SHOP_CATALOG = [
  { id: 'stdFuse1',  icon: '🔋', name: 'Orijinal Sigorta (1 Adet)',     desc: 'TSE belgeli, güvenilir otomatik sigorta.', price: 85,  qty: 1, itemKey: 'stdFuses' },
  { id: 'stdFuse5',  icon: '🔋', name: 'Orijinal Sigorta (5\'li Paket)', desc: 'Toptan alım indirimi! İş başına kârını artırır.', price: 380, qty: 5, itemKey: 'stdFuses' },
  { id: 'stdRcd1',   icon: '🛡️', name: 'Kaçak Akım Rölesi 30mA',        desc: 'İnsan hayatını koruyan 2 kutuplu kaçak akım rölesi.', price: 170, qty: 1, itemKey: 'rcdUnits' },
  { id: 'ledBulb2',  icon: '💡', name: 'LED Ampul 12W (2\'li Paket)',   desc: 'Uzun ömürlü, tasarruflu E27 LED ampuller.', price: 70,  qty: 2, itemKey: 'bulbs' },
  { id: 'ledStrip1', icon: '✨', name: 'Alçıpan LED Şerit + 12V Trafo', desc: '5 metre şerit LED ve 12V DC SMPS trafo seti.', price: 210, qty: 1, itemKey: 'ledKits' },
  { id: 'extKit1',   icon: '🔌', name: '3\'lü Priz + Fiş + Kablo Seti', desc: 'Dükkanda sıfırdan topraklı 3\'lü priz yapmak için.', price: 95,  qty: 1, itemKey: 'extKits' }
];

const BLACK_MARKET_CATALOG = [
  { id: 'blackFuse1', icon: '☠️', name: 'Karaborsa Sigorta (1 Adet)', desc: 'Dışı temizlenmiş çıkma sigorta. Ucuz ama riskli!', price: 30,  qty: 1, itemKey: 'blackFuses' },
  { id: 'blackFuse4', icon: '☠️', name: 'Karaborsa Sigorta (4\'lü)',  desc: 'Karanlık Kemal\'in özel paketi.', price: 105, qty: 4, itemKey: 'blackFuses' },
  { id: 'blackRcd1',  icon: '☠️', name: 'Karaborsa Kaçak Akım (1)',   desc: 'Etiketi sahte ucuz röle. Dikkatli müşteri anlar!', price: 65,  qty: 1, itemKey: 'blackRcds' }
];

const WIFE_VISITS = [
  { meal: 'Sıcacık Mercimek Çorbası & Cevizli Kek', text: '"Canım kolay gelsin! Aç kalma diye sıcacık mercimek çorbası ve fırından yeni çıkan cevizli kek getirdim. Biraz soluklan da ye!"' },
  { meal: 'Ev Yapımı Mantı & Portakallı Kek',       text: '"Kolay gelsin hayatım! Sana yoğurtlu mantı ile en sevdiğin portakallı kekten getirdim. Dikkatli çalış, elektriğe kapılma sakın!"' },
  { meal: 'Kıymalı Börek & Tarçınlı Havuçlu Kek',   text: '"Sürpriz! Çayını demle, sıcacık kıymalı börek ve havuçlu kek yaptım. Akşam sofrada görüşürüz canım, seni çok seviyorum."' }
];

const SON_VISITS = [
  { text: '"Baba selam! Lisede öğle arası oldu, bizim sınıftakilerle kantinde tost ve ayran alacağız. Biraz harçlık verebilir misin?"' },
  { text: '"Baba kolay gelsin! Öğle arasında uğradım, öğleden sonra fizik test kitabı fotokopisi ve yemek için biraz harçlık lazım oldu."' },
  { text: '"Selam baba! Okuldan koşarak geldim, öğle arası bitmeden döneceğim. Arkadaşlarla döner yiyeceğiz, harçlığım bitti de..."' }
];

const WALKIN_CUSTOMERS = [
  { name: 'Fırıncı Ahmet',       avatar: '👨🏻‍🍳', lengthM: 3, pay: 240, text: 'Selam usta! Tezgahın arkasına sağlam, topraklı 3 metre 3\'lü prizli uzatma kablosu yapabilir misin?' },
  { name: 'Terzi Meliha Hanım',  avatar: '👩🏻‍🦳', lengthM: 5, pay: 295, text: 'Kolay gelsin usta, ütü ve dikiş makinesi için ısınmayan 5 metrelik 3\'lü uzatma kablosu lazım!' },
  { name: 'Berber Rıza',         avatar: '🧔🏻',  lengthM: 4, pay: 265, text: 'Usta dükkandaki fön makineleri için sıfırdan kaliteli bir 3\'lü priz ve uzatma kablosu toplar mısın?' },
  { name: 'Bakkal Hüseyin',      avatar: '👨🏽',  lengthM: 3, pay: 250, text: 'Merhaba komşu! Dolap arkası için topraklı 3\'lü prizli uzatma kablosu yaptıracaktım.' }
];
