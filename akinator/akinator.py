# -*- coding: utf-8 -*-
"""
Akinator tarzı tahmin oyunu.

- Soru seçimi : Bilgi kazancı (Shannon entropisi)
- Puanlama    : Bayes güncellemesi (hiçbir obje listeden silinmez)
- Öğrenme     : bilgi_tabani.json dosyasına kalıcı kayıt

Yalnızca standart kütüphane kullanılır.
"""

import json
import math
import os

# --------------------------------------------------------------------------
# Ayarlar
# --------------------------------------------------------------------------
# Dosya, programın bulunduğu klasörde tutulur (nereden çalıştırılırsa çalıştırılsın)
DOSYA_YOLU = os.path.join(os.path.dirname(os.path.abspath(__file__)), "bilgi_tabani.json")

TAHMIN_ESIGI = 0.80      # Bir objenin olasılığı bunu aşarsa tahmin edilir
MAKS_SORU = 25           # Bir oyunda en fazla sorulacak soru
MAKS_TAHMIN = 3          # Pes etmeden önceki tahmin hakkı
YANLIS_CEZASI = 0.01     # Reddedilen tahminin puanı bu katsayıyla çarpılır

CEVAPLAR = ("evet", "kismen", "hayir")

# P(kullanıcının cevabı | objenin gerçek özelliği)
# Satırların toplamı 1'dir. Sıfır olasılık yoktur; böylece tek bir yanlış
# cevap doğru objeyi tamamen elemez.
OLABILIRLIK = {
    1.0: {"evet": 0.85, "kismen": 0.10, "hayir": 0.05},
    0.5: {"evet": 0.20, "kismen": 0.60, "hayir": 0.20},
    0.0: {"evet": 0.05, "kismen": 0.10, "hayir": 0.85},
}
# Objenin o soru için bilgisi yoksa her cevap eşit olasılıklıdır
BILINMIYOR = {"evet": 1 / 3, "kismen": 1 / 3, "hayir": 1 / 3}

# Cevabın, bilgi tabanında saklanacak sayısal karşılığı
CEVAP_DEGERI = {"evet": 1.0, "kismen": 0.5, "hayir": 0.0}


# --------------------------------------------------------------------------
# Bilgi tabanı işlemleri
# --------------------------------------------------------------------------
# Varsayılan veri her genişletildiğinde bu sayı artırılır
SURUM = 3

SORULAR = {
    "canli": "Canlı bir varlık mı?",
    "hayvan": "Bir hayvan mı?",
    "bitki": "Bitki mi ya da bitkiden mi yetişir?",
    "yenir": "Yenir veya içilir mi?",
    "tatli": "Tadı tatlı mı?",
    "evde": "Genellikle evin içinde bulunur mu?",
    "mutfak": "Mutfakta bulunur veya kullanılır mı?",
    "elde": "Tek elle kaldırılabilir mi?",
    "buyuk": "Yetişkin bir insandan daha büyük mü?",
    "giyilir": "Üstümüze giyilir veya takılır mı?",
    "ayak": "Ayakla ilgili mi? (ayağa giyilir veya ayakla kullanılır)",
    "bas": "Başa veya yüze takılır mı?",
    "elektrik": "Elektrikle veya pille çalışır mı?",
    "ekran": "Ekranı var mı?",
    "ulasim": "Ulaşım aracı olarak kullanılır mı?",
    "tekerlek": "Tekerleği var mı?",
    "ucar": "Uçabilir mi?",
    "su": "Suda yaşar veya suyla birlikte mi kullanılır?",
    "metal": "Büyük ölçüde metalden mi yapılır?",
    "eglence": "Oyun, spor veya eğlence için mi kullanılır?",
    "muzik": "Müzik veya ses çıkarmak için mi kullanılır?",
    "okul": "Okulda veya ofiste sık kullanılır mı?",
    "temizlik": "Temizlik veya kişisel bakım için mi kullanılır?",
    "oturulur": "Üzerine oturulur veya yatılır mı?",
    "isitir": "Isıtmak veya pişirmek için mi kullanılır?",
    "evcil": "Evcil ya da çiftlik hayvanı mı?",
    "etcil": "Et yiyen bir hayvan mı?",
    "kumas": "Kumaştan veya yumuşak dokumadan mı yapılır?",
    "disari": "Dışarı çıkarken giyilir veya yanımıza alınır mı?",
}

# Her objede yalnızca "evet" olan özellikler yazılır; başına ~ konanlar "kısmen",
# yazılmayanlar "hayır" sayılır.
OBJELER = {
    # Hayvanlar
    "Kedi": "canli hayvan evde evcil etcil ~elde",
    "Köpek": "canli hayvan ~evde evcil etcil",
    "Tavşan": "canli hayvan ~evde evcil elde",
    "Japon balığı": "canli hayvan evde su elde evcil",
    "Muhabbet kuşu": "canli hayvan evde ucar elde evcil ~muzik",
    "Tavuk": "canli hayvan evcil ~ucar ~elde",
    "İnek": "canli hayvan evcil buyuk",
    "Koyun": "canli hayvan evcil ~buyuk",
    "At": "canli hayvan evcil ulasim buyuk",
    "Aslan": "canli hayvan etcil buyuk",
    "Fil": "canli hayvan buyuk",
    "Zürafa": "canli hayvan buyuk ~ayak",
    "Maymun": "canli hayvan",
    "Ayı": "canli hayvan buyuk ~etcil",
    "Yılan": "canli hayvan etcil ~elde",
    "Kaplumbağa": "canli hayvan ~su ~evcil elde",
    "Kurbağa": "canli hayvan su elde etcil",
    "Kartal": "canli hayvan ucar etcil",
    "Penguen": "canli hayvan su etcil",
    "Köpek balığı": "canli hayvan su etcil buyuk",
    "Yunus": "canli hayvan su etcil buyuk eglence ~muzik",
    "Arı": "canli hayvan ucar elde ~evcil",
    "Kelebek": "canli hayvan ucar elde",
    "Sivrisinek": "canli hayvan ucar elde ~evde ~su ~muzik",
    "Örümcek": "canli hayvan elde ~evde etcil",
    # Bitkiler ve yiyecekler
    "Ağaç": "canli bitki buyuk",
    "Çiçek": "canli bitki elde ~evde",
    "Kaktüs": "canli bitki evde ~elde",
    "Elma": "bitki yenir tatli elde mutfak evde",
    "Muz": "bitki yenir tatli elde mutfak evde ~canli",
    "Karpuz": "bitki yenir tatli mutfak ~evde ~su ~elde",
    "Domates": "bitki yenir elde mutfak evde",
    "Havuç": "bitki yenir elde mutfak evde ~tatli",
    "Ekmek": "~bitki yenir elde mutfak evde",
    "Peynir": "yenir elde mutfak evde",
    "Yumurta": "yenir elde mutfak evde ~canli",
    "Pizza": "yenir elde ~mutfak ~evde ~eglence",
    "Çikolata": "yenir tatli elde ~bitki ~mutfak ~evde",
    "Dondurma": "yenir tatli elde ~mutfak ~eglence",
    "Süt": "yenir elde mutfak evde ~su ~tatli",
    "Su": "yenir su mutfak evde temizlik elde",
    "Çay": "yenir bitki mutfak evde su ~okul ~elde",
    # Giyim ve aksesuar
    "Ayakkabı": "giyilir ayak elde evde ~kumas disari",
    "Terlik": "giyilir ayak elde evde ~su ~temizlik ~kumas",
    "Çorap": "giyilir ayak elde evde ~temizlik kumas ~disari",
    "Bot": "giyilir ayak elde evde ~su ~isitir ~kumas disari",
    "Tişört": "giyilir elde evde kumas ~disari",
    "Pantolon": "giyilir elde evde ~ayak kumas ~disari",
    "Mont": "giyilir evde elde isitir ~kumas disari",
    "Eldiven": "giyilir elde evde isitir ~temizlik ~kumas ~disari",
    "Şapka": "giyilir bas elde evde ~kumas ~disari",
    "Atkı": "giyilir elde evde isitir ~bas kumas ~disari",
    "Gözlük": "giyilir bas elde evde okul ~metal disari",
    "Kol saati": "giyilir elde evde metal ~elektrik ~ekran ~okul disari",
    "Yüzük": "giyilir elde evde metal ~disari",
    "Küpe": "giyilir bas elde evde metal ~disari",
    "Kask": "giyilir bas elde ~eglence ~ulasim",
    "Çanta": "~giyilir elde evde okul ~kumas disari",
    "Şemsiye": "elde evde su ~metal ~bas disari",
    "Kulaklık": "giyilir bas elde evde elektrik muzik ~okul ~disari",
    # Elektronik
    "Telefon": "elektrik ekran elde evde ~muzik ~okul ~eglence ~metal disari",
    "Bilgisayar": "elektrik ekran evde okul ~eglence ~metal ~elde",
    "Tablet": "elektrik ekran elde evde ~okul eglence",
    "Televizyon": "elektrik ekran evde eglence ~muzik",
    "Oyun konsolu": "elektrik evde eglence ~elde",
    "Hoparlör": "elektrik muzik evde ~elde ~eglence",
    "Fotoğraf makinesi": "elektrik ekran elde ~evde ~eglence ~metal",
    "Kumanda": "elektrik elde evde ~eglence",
    "Lamba": "elektrik evde ~elde okul ~metal ~isitir",
    "Drone": "elektrik ucar eglence ~evde ~elde",
    "Robot süpürge": "elektrik evde temizlik tekerlek",
    # Beyaz eşya ve mutfak
    "Buzdolabı": "elektrik evde mutfak ~buyuk metal",
    "Çamaşır makinesi": "elektrik evde temizlik su metal ~ekran",
    "Bulaşık makinesi": "elektrik evde temizlik su metal mutfak",
    "Fırın": "elektrik evde mutfak isitir metal",
    "Mikrodalga": "elektrik evde mutfak isitir metal ekran",
    "Su ısıtıcısı": "elektrik evde mutfak isitir su elde ~metal",
    "Ütü": "elektrik evde isitir elde metal ~temizlik ~su",
    "Saç kurutma makinesi": "elektrik evde isitir elde temizlik",
    "Tencere": "evde mutfak metal isitir ~elde ~su",
    "Tava": "evde mutfak metal isitir elde",
    "Bardak": "evde mutfak elde su ~okul",
    "Tabak": "evde mutfak elde ~su",
    "Kaşık": "evde mutfak elde metal",
    "Bıçak": "evde mutfak elde metal ~etcil",
    # Ev, okul ve kişisel eşyalar
    "Sandalye": "evde oturulur okul ~elde ~mutfak",
    "Koltuk": "evde oturulur ~buyuk ~kumas",
    "Yatak": "evde oturulur buyuk ~kumas",
    "Masa": "evde okul mutfak ~buyuk",
    "Dolap": "evde buyuk ~mutfak ~okul",
    "Halı": "evde ayak ~oturulur ~buyuk kumas",
    "Yastık": "evde oturulur elde kumas",
    "Battaniye": "evde isitir elde ~oturulur ~giyilir kumas",
    "Ayna": "evde temizlik ~elde ~bas",
    "Anahtar": "elde metal evde ~okul disari",
    "Kitap": "evde elde okul ~eglence",
    "Defter": "evde elde okul",
    "Kalem": "evde elde okul ~metal",
    "Silgi": "evde elde okul temizlik",
    "Makas": "evde elde okul metal ~mutfak ~temizlik",
    "Diş fırçası": "evde elde temizlik su",
    "Sabun": "evde elde temizlik su ~mutfak",
    "Tarak": "evde elde temizlik bas",
    "Havlu": "evde elde temizlik su kumas",
    "Süpürge": "evde temizlik ~elde",
    # Oyun, spor ve müzik
    "Top": "eglence elde ayak ~evde ~okul",
    "Oyuncak bebek": "eglence elde evde ~kumas",
    "Uçurtma": "eglence ucar elde",
    "Balon": "eglence ucar elde ~evde",
    "Kaykay": "eglence tekerlek ayak ulasim ~elde",
    "Gitar": "muzik eglence evde ~elde",
    "Piyano": "muzik eglence evde ~buyuk",
    "Davul": "muzik eglence ~evde",
    "Flüt": "muzik eglence elde ~evde ~okul ~metal",
    # Taşıtlar
    "Araba": "ulasim tekerlek buyuk metal ~elektrik",
    "Otobüs": "ulasim tekerlek buyuk metal ~elektrik oturulur ~okul",
    "Kamyon": "ulasim tekerlek buyuk metal",
    "Tren": "ulasim tekerlek buyuk metal elektrik",
    "Motosiklet": "ulasim tekerlek metal oturulur ~buyuk ~elektrik",
    "Bisiklet": "ulasim tekerlek metal ayak eglence ~evde oturulur",
    "Uçak": "ulasim tekerlek ucar buyuk metal ~elektrik",
    "Helikopter": "ulasim ucar buyuk metal ~elektrik",
    "Gemi": "ulasim su buyuk metal ~elektrik",
}


def varsayilan_veri():
    """İlk çalıştırmada kullanılacak başlangıç veri setini üretir."""
    objeler = {}
    for ad, metin in OBJELER.items():
        ozellikler = dict.fromkeys(SORULAR, 0.0)
        for etiket in metin.split():
            ozellikler[etiket.lstrip("~")] = 0.5 if etiket.startswith("~") else 1.0
        objeler[ad] = ozellikler
    return {"surum": SURUM, "sorular": dict(SORULAR), "objeler": objeler}


def varsayilanlari_birlestir(veri):
    """Eski bilgi tabanına yeni soru ve objeleri ekler.
    Kullanıcının öğrettiği değerlerin üzerine yazılmaz."""
    yeni = varsayilan_veri()
    for soru_id, metin in yeni["sorular"].items():
        veri["sorular"].setdefault(soru_id, metin)
    for ad, ozellikler in yeni["objeler"].items():
        hedef = veri["objeler"].setdefault(obje_bul(veri, ad) or ad, {})
        for soru_id, deger in ozellikler.items():
            hedef.setdefault(soru_id, deger)
    veri["surum"] = SURUM


def veri_kaydet(veri, yol=DOSYA_YOLU):
    """Veriyi önce geçici dosyaya yazar, sonra asıl dosyanın yerine koyar.
    Böylece yazma sırasında program kapanırsa eski kayıt bozulmaz."""
    gecici = yol + ".tmp"
    with open(gecici, "w", encoding="utf-8") as dosya:
        json.dump(veri, dosya, ensure_ascii=False, indent=2)
    os.replace(gecici, yol)


def veri_yukle(yol=DOSYA_YOLU):
    """Bilgi tabanını okur; yoksa veya bozuksa varsayılanı oluşturur."""
    if os.path.exists(yol):
        try:
            with open(yol, "r", encoding="utf-8") as dosya:
                veri = json.load(dosya)
            if veri["sorular"] and veri["objeler"]:
                if veri.get("surum", 1) < SURUM:
                    varsayilanlari_birlestir(veri)
                    veri_kaydet(veri, yol)
                return veri
        except (ValueError, KeyError, TypeError):
            pass
        # Bozuk dosya silinmez, incelenebilmesi için yedeklenir
        os.replace(yol, yol + ".bozuk")
        print("Uyarı: Bilgi tabanı okunamadı, '.bozuk' uzantısıyla yedeklendi.")

    veri = varsayilan_veri()
    veri_kaydet(veri, yol)
    return veri


# --------------------------------------------------------------------------
# Matematik: Bayes güncellemesi ve bilgi kazancı
# --------------------------------------------------------------------------
def olabilirlik(veri, obje, soru_id):
    """Verilen obje ve soru için cevap olasılıklarını döndürür."""
    deger = veri["objeler"][obje].get(soru_id)
    if deger is None:
        return BILINMIYOR
    # Ara değerler en yakın tablo satırına yuvarlanır
    return OLABILIRLIK[min(OLABILIRLIK, key=lambda x: abs(x - deger))]


def normalize(puanlar):
    """Puanları toplamı 1 olacak şekilde ölçekler."""
    toplam = sum(puanlar.values())
    return {ad: puan / toplam for ad, puan in puanlar.items()}


def puanlari_guncelle(veri, puanlar, soru_id, cevap):
    """Bayes kuralı: yeni olasılık ∝ eski olasılık × P(cevap | obje)."""
    yeni = {
        ad: puan * olabilirlik(veri, ad, soru_id)[cevap]
        for ad, puan in puanlar.items()
    }
    return normalize(yeni)


def entropi(puanlar):
    """Shannon entropisi (bit). Belirsizlik ne kadar büyükse değer o kadar büyük."""
    return -sum(p * math.log2(p) for p in puanlar.values() if p > 0)


def bilgi_kazanci(veri, puanlar, soru_id):
    """Sorunun belirsizliği ortalama ne kadar azaltacağını hesaplar."""
    beklenen = 0.0
    for cevap in CEVAPLAR:
        # Bu cevabın gelme olasılığı
        cevap_olasiligi = sum(
            puan * olabilirlik(veri, ad, soru_id)[cevap]
            for ad, puan in puanlar.items()
        )
        sonraki = puanlari_guncelle(veri, puanlar, soru_id, cevap)
        beklenen += cevap_olasiligi * entropi(sonraki)
    return entropi(puanlar) - beklenen


def en_iyi_soru(veri, puanlar, sorulanlar):
    """Sorulmamış sorular arasından bilgi kazancı en yüksek olanı seçer.
    Adayları 50/50'ye en yakın bölen soru en yüksek kazancı verir."""
    adaylar = [s for s in veri["sorular"] if s not in sorulanlar]
    if not adaylar:
        return None
    kazanclar = {s: bilgi_kazanci(veri, puanlar, s) for s in adaylar}
    en_iyi = max(kazanclar, key=kazanclar.get)
    return en_iyi if kazanclar[en_iyi] > 1e-6 else None


# --------------------------------------------------------------------------
# Terminal arayüzü
# --------------------------------------------------------------------------
def kucuk_harf(metin):
    """Türkçe'ye uygun küçük harfe çevirme (I→ı, İ→i)."""
    return metin.replace("I", "ı").replace("İ", "i").lower().strip()


def cevap_al(soru):
    """Geçerli bir evet / hayır / kısmen cevabı alana kadar sorar."""
    secenekler = {
        "e": "evet", "evet": "evet", "1": "evet",
        "h": "hayir", "hayır": "hayir", "hayir": "hayir", "2": "hayir",
        "b": "kismen", "k": "kismen", "bilmiyorum": "kismen",
        "kısmen": "kismen", "kismen": "kismen", "3": "kismen",
    }
    while True:
        girdi = kucuk_harf(input(f"\n{soru}\n  [E]vet / [H]ayır / [B]ilmiyorum-Kısmen > "))
        if girdi in secenekler:
            return secenekler[girdi]
        print("  Lütfen E, H veya B yazın.")


def evet_mi(soru):
    """Yalnızca evet/hayır beklenen sorular için."""
    while True:
        girdi = kucuk_harf(input(f"\n{soru} [E/H] > "))
        if girdi in ("e", "evet"):
            return True
        if girdi in ("h", "hayır", "hayir"):
            return False
        print("  Lütfen E veya H yazın.")


def obje_bul(veri, ad):
    """Büyük/küçük harfe bakmadan kayıtlı objeyi arar."""
    aranan = kucuk_harf(ad)
    for kayitli in veri["objeler"]:
        if kucuk_harf(kayitli) == aranan:
            return kayitli
    return None


# --------------------------------------------------------------------------
# Öğrenme
# --------------------------------------------------------------------------
def soru_ekle(veri, metin):
    """Soruyu ekler; aynısı varsa mevcut kimliğini döndürür."""
    for soru_id, mevcut in veri["sorular"].items():
        if kucuk_harf(mevcut).rstrip("?") == kucuk_harf(metin).rstrip("?"):
            return soru_id
    numara = 1
    while f"ozel_{numara}" in veri["sorular"]:
        numara += 1
    soru_id = f"ozel_{numara}"
    veri["sorular"][soru_id] = metin.rstrip("?").strip() + "?"
    return soru_id


def ogren(veri, verilen_cevaplar, yanlis_tahmin):
    """Bilinemeyen objeyi ve ayırt edici sorusunu bilgi tabanına ekler."""
    print("\nPes ediyorum! Bana öğretir misin?")
    ad = input("Aklındaki neydi? (boş bırakırsan atlanır) > ").strip()
    if not ad:
        return

    mevcut = obje_bul(veri, ad)
    if mevcut:
        print(f"'{mevcut}' zaten listemde; cevaplarına göre bilgimi güncelliyorum.")
        ad = mevcut
    else:
        veri["objeler"][ad] = {}

    # Bu oyunda verilen cevaplar objenin özellikleri olur.
    # Mevcut kayıtta eski değerle ortalaması alınır (tek hata kaydı bozmasın).
    ozellikler = veri["objeler"][ad]
    for soru_id, cevap in verilen_cevaplar.items():
        yeni = CEVAP_DEGERI[cevap]
        eski = ozellikler.get(soru_id)
        ozellikler[soru_id] = yeni if eski is None else (eski + yeni) / 2

    if yanlis_tahmin == ad:
        yanlis_tahmin = None
    ornek = f"'{ad}' ile '{yanlis_tahmin}' arasındaki farkı" if yanlis_tahmin else f"'{ad}' objesini"
    metin = input(f"\n{ornek} ayırt eden bir evet/hayır sorusu yaz (boş = atla) > ").strip()
    if metin:
        soru_id = soru_ekle(veri, metin)
        ozellikler[soru_id] = CEVAP_DEGERI[cevap_al(f"'{ad}' için cevap: {veri['sorular'][soru_id]}")]
        if yanlis_tahmin:
            cevap = cevap_al(f"'{yanlis_tahmin}' için cevap: {veri['sorular'][soru_id]}")
            veri["objeler"][yanlis_tahmin][soru_id] = CEVAP_DEGERI[cevap]

    veri_kaydet(veri)
    print(f"\nTeşekkürler! '{ad}' artık hafızamda.")


# --------------------------------------------------------------------------
# Oyun döngüsü
# --------------------------------------------------------------------------
def oyun_oyna(veri):
    """Tek bir oyun turu."""
    # Başlangıçta her objenin olasılığı eşittir
    puanlar = normalize({ad: 1.0 for ad in veri["objeler"]})
    verilen_cevaplar = {}
    reddedilenler = []
    soru_sayisi = 0

    print(f"\nAklından bir şey tut! {len(puanlar)} obje biliyorum.")

    while len(reddedilenler) < MAKS_TAHMIN:
        kalanlar = {ad: p for ad, p in puanlar.items() if ad not in reddedilenler}
        if not kalanlar:
            break
        lider = max(kalanlar, key=kalanlar.get)

        soru_id = None
        if kalanlar[lider] < TAHMIN_ESIGI and soru_sayisi < MAKS_SORU:
            soru_id = en_iyi_soru(veri, puanlar, verilen_cevaplar)

        if soru_id:
            # Soru sorma aşaması
            soru_sayisi += 1
            cevap = cevap_al(f"Soru {soru_sayisi}: {veri['sorular'][soru_id]}")
            verilen_cevaplar[soru_id] = cevap
            puanlar = puanlari_guncelle(veri, puanlar, soru_id, cevap)
            continue

        # Tahmin aşaması (eşik aşıldı ya da sorulacak soru kalmadı)
        if evet_mi(f"Tahminim: {lider.upper()} (güven %{puanlar[lider] * 100:.0f}). Doğru mu?"):
            print(f"\nBildim! ({soru_sayisi} soruda)")
            # Objenin bilinmeyen özelliklerini bu oyundaki cevaplarla tamamla
            for sid, c in verilen_cevaplar.items():
                veri["objeler"][lider].setdefault(sid, CEVAP_DEGERI[c])
            veri_kaydet(veri)
            return

        reddedilenler.append(lider)
        puanlar[lider] *= YANLIS_CEZASI
        puanlar = normalize(puanlar)

    ogren(veri, verilen_cevaplar, reddedilenler[-1] if reddedilenler else None)


def main():
    print("=" * 52)
    print("        AKİL OKUYAN  -  Tahmin Oyunu")
    print("=" * 52)
    print("Çıkmak için istediğin an Ctrl+C.")
    try:
        veri = veri_yukle()
        while True:
            oyun_oyna(veri)
            if not evet_mi("Bir daha oynayalım mı?"):
                break
    except (KeyboardInterrupt, EOFError):
        print()
    print("Görüşmek üzere!")


if __name__ == "__main__":
    main()
