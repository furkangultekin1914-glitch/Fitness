# FitTrack

Mobil uyumlu fitness web uygulaması (PWA): antrenman, beslenme, su ve kilo takibi.
Veriler yalnızca cihazda (localStorage) tutulur.

Çalıştırma: `python3 -m http.server 8000` → `http://localhost:8000`
Telefonda "Ana ekrana ekle" ile uygulama gibi kurulur.

## Yemek hesaplama
Yazılan yemekler sırayla: 1) uygulamadaki yerel liste, 2) Open Food Facts (internet), 3) Claude tahmini (İlerleme → "Claude anahtarı" girilmişse).
Anahtar yalnızca cihazda (localStorage) saklanır ve sadece api.anthropic.com'a gönderilir.
