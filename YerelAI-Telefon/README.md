# Yerel Asistan: Telefon sürümü

Telefonunuzda çalışan Türkçe yapay zeka asistanı. Model, **WebLLM** ile doğrudan telefonun GPU'sunda (WebGPU) çalışır. Bir sunucu yoktur, yazdıklarınız telefondan çıkmaz.

- Model ilk açılışta **bir kez** indirilir (Wi-Fi önerilir) ve tarayıcıda saklanır.
- Sonrasında **internetsiz** çalışır.
- Ana ekrana eklenince normal bir uygulama gibi açılır (PWA).

Aynı asistanın bilgisayar sürümü: [`../YerelAI-Bilgisayar`](../YerelAI-Bilgisayar). Arayüz, modlar ve sistem talimatları iki sürümde aynıdır.

## Gereksinimler
- **Android:** Güncel Chrome (WebGPU destekli). Telefonda en az 4 GB RAM, 6 GB+ önerilir.
- **iPhone:** iOS 26 veya üstü, Safari.

## Modeller

| Model | İndirme | Not |
|-------|---------|-----|
| Qwen 2.5 1.5B | ~1,6 GB | **Önerilen**, Türkçesi iyi |
| Qwen 3.5 2B | ~2,2 GB | Daha akıllı, güçlü telefonlar için |
| Gemma 3 1B | ~0,7 GB | Hafif |
| Llama 3.2 1B | ~0,9 GB | Hafif |
| Qwen 2.5 0.5B | ~0,9 GB | En hafif, en zayıf |

## Yayınlama (bir kez yapılır)
WebGPU yalnızca **HTTPS** sayfalarda çalışır. Bu yüzden uygulama GitHub Pages ile yayınlanır (ücretsiz):

1. GitHub'da depo sayfası → **Settings** → **Pages**
2. **Source** olarak **GitHub Actions** seçin.
3. Bu klasördeki değişiklikler `master` dalına geldiğinde `.github/workflows/telefon-pages.yml` uygulamayı otomatik yayınlar. **Actions** sekmesinden elle de çalıştırabilirsiniz.
4. Adres: `https://<kullanıcı-adınız>.github.io/OpenCv/`

## Telefona kurma
1. Telefonda yukarıdaki adresi açın.
2. Model indirilip "Hazır" yazısını görene kadar bekleyin.
3. **Android (Chrome):** ⋮ menü → *Ana ekrana ekle*.
   **iPhone (Safari):** Paylaş → *Ana Ekrana Ekle*.
4. Artık uçak modunda bile açılıp çalışır.

## Bilgisayarda deneme
```
cd YerelAI-Telefon
python -m http.server 8000
```
Ardından bilgisayarın tarayıcısında (Chrome/Edge) `http://localhost:8000` adresini açın. `localhost` güvenli sayıldığı için WebGPU çalışır.

## Dosyalar
- `index.html`: Sayfa ve WebLLM bağlantısı (modeller ve modlar burada)
- `app.js`, `style.css`: Ortak arayüz (bilgisayar sürümüyle aynı)
- `sw.js`: Uygulamanın internetsiz açılması için önbellek
- `manifest.json`, `icon.svg`: Ana ekrana ekleme bilgileri
