# Yerel Asistan: Bilgisayar sürümü

Tamamen bilgisayarınızda çalışan Türkçe yapay zeka asistanı. Model **Ollama** ile yerelde çalışır. Yazdıklarınız internete gönderilmez, kurulumdan sonra internet gerekmez.

Aynı asistanın telefon sürümü: [`../YerelAI-Telefon`](../YerelAI-Telefon)

## Özellikler
- Tarayıcıda açılan sohbet arayüzü (cevaplar yazılırken akar, "Durdur" düğmesi var)
- 4 mod: **Genel sohbet**, **Ders çalışma**, **Çeviri**, **Yazı düzeltme**
- Bilgisayarınızdaki Ollama modelleri arasında seçim
- Sohbet, tarayıcıda yerel olarak saklanır ("Yeni sohbet" ile temizlenir)
- İsterseniz terminalden sohbet (`--terminal`)
- Ek Python paketi gerekmez, yalnızca standart kütüphane kullanılır

## Kurulum (Windows)
1. **Ollama'yı kurun:** https://ollama.com/download
2. **Bir model indirin** (komut istemi / PowerShell):
   ```
   ollama pull gemma3:4b
   ```
   Bilgisayarınıza göre model seçimi:

   | RAM | Önerilen model | Komut |
   |-----|----------------|-------|
   | 8 GB | Gemma 3 1B / Qwen 2.5 1.5B | `ollama pull gemma3:1b` |
   | 16 GB | **Gemma 3 4B** (varsayılan) | `ollama pull gemma3:4b` |
   | 16 GB + iyi GPU | Qwen 2.5 7B | `ollama pull qwen2.5:7b` |
   | 32 GB+ | Gemma 3 12B | `ollama pull gemma3:12b` |

3. **Python 3.9+** kurulu olsun: https://www.python.org/downloads/ (kurarken "Add Python to PATH" seçeneğini işaretleyin)
4. `baslat.bat` dosyasına çift tıklayın ya da:
   ```
   python yerel_asistan.py
   ```
   Tarayıcıda `http://127.0.0.1:8765` kendiliğinden açılır.

macOS ve Linux'ta da aynı komutlarla çalışır.

## Kullanım
```
python yerel_asistan.py                     # web arayüzü
python yerel_asistan.py --terminal          # terminalde sohbet
python yerel_asistan.py --model qwen2.5:3b  # farklı varsayılan model
python yerel_asistan.py --port 9000         # farklı port
```
Terminal komutları: `/mod genel|ders|ceviri|yazi`, `/yeni`, `/cik`

## Nasıl çalışıyor?
```
Tarayıcı (web/)  ──►  yerel_asistan.py (127.0.0.1:8765)  ──►  Ollama (127.0.0.1:11434)  ──►  Model
```
- Sunucu yalnızca `127.0.0.1` adresini dinler, yani ağdaki başka cihazlar erişemez.
- Modlar, `yerel_asistan.py` içindeki `MODLAR` sözlüğünde tanımlı sistem talimatlarıdır. Kendi modunuzu buradan ekleyebilirsiniz.

## Sorun giderme
- **"Ollama'ya bağlanılamadı":** Ollama uygulamasını açın ya da `ollama serve` çalıştırın.
- **"modeli yüklü değil":** `ollama pull <model>` ile indirin.
- **Çok yavaş:** Daha küçük bir model deneyin (`gemma3:1b`).
