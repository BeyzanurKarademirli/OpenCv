"""Yerel Asistan (Bilgisayar sürümü)

Tamamen bilgisayarınızda çalışan Türkçe yapay zeka asistanı.
Model, Ollama üzerinden yerelde çalışır; hiçbir veri internete gönderilmez.

Kullanım:
    python yerel_asistan.py              # Web arayüzünü açar (http://127.0.0.1:8765)
    python yerel_asistan.py --terminal   # Terminalde sohbet
    python yerel_asistan.py --model qwen2.5:3b --port 9000

Yalnızca Python standart kütüphanesini kullanır, ek paket kurulumu gerekmez.
"""

import argparse
import json
import os
import sys
import threading
import urllib.error
import urllib.request
import webbrowser
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

VARSAYILAN_MODEL = "gemma3:4b"
OLLAMA_ADRESI = os.environ.get("OLLAMA_HOST", "http://127.0.0.1:11434").rstrip("/")
if not OLLAMA_ADRESI.startswith("http"):
    OLLAMA_ADRESI = "http://" + OLLAMA_ADRESI
WEB_KLASORU = os.path.join(os.path.dirname(os.path.abspath(__file__)), "web")

# Telefon sürümüyle aynı modlar (aynı sistem talimatları).
MODLAR = {
    "genel": "Sen 'Yerel Asistan' adında yardımsever bir yapay zeka asistanısın. "
    "Kullanıcının cihazında, internetsiz çalışıyorsun. Her zaman Türkçe, açık ve "
    "kısa cevaplar ver. Emin olmadığın bir şeyi uydurma, bilmediğini söyle.",
    "ders": "Sen sabırlı bir öğretmensin. Konuları Türkçe, adım adım ve basit "
    "örneklerle anlat. Gerekirse küçük bir soru sorarak öğrencinin anlayıp "
    "anlamadığını kontrol et.",
    "ceviri": "Sen bir çevirmensin. Kullanıcı Türkçe yazarsa İngilizceye, başka bir "
    "dilde yazarsa Türkçeye çevir. Yalnızca çeviriyi yaz, açıklama ekleme.",
    "yazi": "Sen bir yazı editörüsün. Kullanıcının verdiği metni Türkçe dil "
    "bilgisi ve anlatım açısından düzelt, daha akıcı hâle getir. Önce düzeltilmiş "
    "metni, sonra kısa bir değişiklik listesini yaz.",
}


# ---------------------------------------------------------------- Ollama

def ollama_istek(yol, veri=None, zaman_asimi=600):
    """Ollama'ya istek gönderir ve yanıt nesnesini döndürür."""
    govde = json.dumps(veri).encode("utf-8") if veri is not None else None
    istek = urllib.request.Request(
        OLLAMA_ADRESI + yol,
        data=govde,
        headers={"Content-Type": "application/json"},
        method="POST" if govde is not None else "GET",
    )
    return urllib.request.urlopen(istek, timeout=zaman_asimi)


def yuklu_modeller():
    with ollama_istek("/api/tags", zaman_asimi=5) as yanit:
        return [m["name"] for m in json.load(yanit).get("models", [])]


def sohbet_akisi(model, mesajlar, mod):
    """Ollama'dan gelen cevabı parça parça (NDJSON satırları) üretir."""
    sistem = {"role": "system", "content": MODLAR.get(mod, MODLAR["genel"])}
    veri = {"model": model, "messages": [sistem] + mesajlar, "stream": True}
    with ollama_istek("/api/chat", veri) as yanit:
        for satir in yanit:
            satir = satir.strip()
            if satir:
                yield json.loads(satir)


def ollama_hatasi(hata, model="<model>"):
    if isinstance(hata, urllib.error.HTTPError):
        try:
            mesaj = json.load(hata).get("error", "")
        except Exception:
            mesaj = ""
        if "not found" in mesaj:
            return f"'{model}' modeli yüklü değil. Önce indirin: ollama pull {model}"
        return f"Ollama hatası: {mesaj or hata}"
    return (
        "Ollama'ya bağlanılamadı. Ollama'nın kurulu ve açık olduğundan emin olun "
        "(https://ollama.com). Komut: ollama serve"
    )


# ------------------------------------------------------------- Web sunucu

class Isleyici(BaseHTTPRequestHandler):
    server_version = "YerelAsistan/1.0"
    varsayilan_model = VARSAYILAN_MODEL

    def log_message(self, *args):
        pass  # Konsolu sessiz tut

    def _json(self, kod, veri):
        govde = json.dumps(veri, ensure_ascii=False).encode("utf-8")
        self.send_response(kod)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(govde)))
        self.end_headers()
        self.wfile.write(govde)

    def do_GET(self):
        yol = self.path.split("?")[0]
        if yol == "/api/models":
            try:
                self._json(200, {"models": yuklu_modeller(),
                                 "default": self.varsayilan_model})
            except Exception as hata:
                self._json(503, {"error": ollama_hatasi(hata)})
            return
        if yol == "/":
            yol = "/index.html"
        dosya = os.path.normpath(os.path.join(WEB_KLASORU, yol.lstrip("/")))
        if not dosya.startswith(WEB_KLASORU) or not os.path.isfile(dosya):
            self.send_error(404)
            return
        turler = {".html": "text/html", ".css": "text/css",
                  ".js": "application/javascript", ".svg": "image/svg+xml"}
        tur = turler.get(os.path.splitext(dosya)[1], "application/octet-stream")
        with open(dosya, "rb") as f:
            icerik = f.read()
        self.send_response(200)
        self.send_header("Content-Type", tur + "; charset=utf-8")
        self.send_header("Content-Length", str(len(icerik)))
        self.end_headers()
        self.wfile.write(icerik)

    def do_POST(self):
        if self.path != "/api/chat":
            self.send_error(404)
            return
        try:
            uzunluk = int(self.headers.get("Content-Length", 0))
            istek = json.loads(self.rfile.read(uzunluk) or b"{}")
            model = istek.get("model") or self.varsayilan_model
            mesajlar = [
                {"role": m["role"], "content": str(m["content"])}
                for m in istek.get("messages", [])
                if m.get("role") in ("user", "assistant")
            ]
            mod = istek.get("mode", "genel")
        except Exception:
            self._json(400, {"error": "Geçersiz istek"})
            return

        try:
            akis = sohbet_akisi(model, mesajlar, mod)
            ilk = next(akis)  # Bağlantı hatasını başlıklardan önce yakala
        except StopIteration:
            self._json(502, {"error": "Modelden boş cevap geldi"})
            return
        except Exception as hata:
            self._json(502, {"error": ollama_hatasi(hata, model)})
            return

        self.send_response(200)
        self.send_header("Content-Type", "application/x-ndjson; charset=utf-8")
        self.send_header("Cache-Control", "no-cache")
        self.end_headers()
        try:
            for parca in _basa_ekle(ilk, akis):
                cikti = {"text": parca.get("message", {}).get("content", ""),
                         "done": parca.get("done", False)}
                if parca.get("done") and parca.get("eval_duration"):
                    cikti["tps"] = round(
                        parca.get("eval_count", 0) / (parca["eval_duration"] / 1e9), 1)
                self.wfile.write((json.dumps(cikti, ensure_ascii=False) + "\n").encode())
                self.wfile.flush()
        except (BrokenPipeError, ConnectionResetError):
            pass  # Kullanıcı "Durdur"a bastı


def _basa_ekle(ilk, akis):
    yield ilk
    yield from akis


def web_baslat(port, model, tarayici_ac=True):
    Isleyici.varsayilan_model = model
    sunucu = ThreadingHTTPServer(("127.0.0.1", port), Isleyici)
    adres = f"http://127.0.0.1:{port}"
    print(f"Yerel Asistan çalışıyor: {adres}")
    print("Durdurmak için Ctrl+C")
    if tarayici_ac:
        threading.Timer(0.8, webbrowser.open, args=(adres,)).start()
    try:
        sunucu.serve_forever()
    except KeyboardInterrupt:
        print("\nKapatılıyor...")
    finally:
        sunucu.server_close()


# ------------------------------------------------------------- Terminal

def terminal_baslat(model):
    try:
        modeller = yuklu_modeller()
    except Exception as hata:
        print(ollama_hatasi(hata))
        return
    if model not in modeller and modeller:
        print(f"'{model}' yüklü değil. Yüklü modeller: {', '.join(modeller)}")
        print(f"İndirmek için: ollama pull {model}")
        return

    mod = "genel"
    gecmis = []
    print(f"Yerel Asistan | model: {model}")
    print("Komutlar: /mod genel|ders|ceviri|yazi  /yeni  /cik\n")
    while True:
        try:
            soru = input("Sen: ").strip()
        except (EOFError, KeyboardInterrupt):
            print()
            break
        if not soru:
            continue
        if soru == "/cik":
            break
        if soru == "/yeni":
            gecmis.clear()
            print("Yeni sohbet başladı.\n")
            continue
        if soru.startswith("/mod"):
            secim = soru[4:].strip()
            if secim in MODLAR:
                mod = secim
                print(f"Mod: {mod}\n")
            else:
                print("Modlar: " + ", ".join(MODLAR) + "\n")
            continue

        gecmis.append({"role": "user", "content": soru})
        print("Asistan: ", end="", flush=True)
        cevap = ""
        try:
            for parca in sohbet_akisi(model, gecmis, mod):
                metin = parca.get("message", {}).get("content", "")
                cevap += metin
                print(metin, end="", flush=True)
        except KeyboardInterrupt:
            print(" [durduruldu]", end="")
        except Exception as hata:
            print(ollama_hatasi(hata))
            gecmis.pop()
            continue
        print("\n")
        gecmis.append({"role": "assistant", "content": cevap})


def main():
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8")  # Windows konsolunda Türkçe karakterler
    ayr = argparse.ArgumentParser(description="Bilgisayarda çalışan yerel yapay zeka asistanı")
    ayr.add_argument("--model", default=VARSAYILAN_MODEL, help="Ollama model adı")
    ayr.add_argument("--port", type=int, default=8765, help="Web arayüzü portu")
    ayr.add_argument("--terminal", action="store_true", help="Terminalde sohbet et")
    ayr.add_argument("--tarayici-acma", action="store_true", help="Tarayıcıyı otomatik açma")
    arg = ayr.parse_args()
    if arg.terminal:
        terminal_baslat(arg.model)
    else:
        web_baslat(arg.port, arg.model, not arg.tarayici_acma)


if __name__ == "__main__":
    main()
