# FitTrack

Mobil uyumlu fitness web uygulaması (PWA): antrenman, beslenme, su ve kilo takibi.
Veriler yalnızca cihazda (localStorage) tutulur.

Çalıştırma: `python3 -m http.server 8000` → `http://localhost:8000`
Telefonda "Ana ekrana ekle" ile uygulama gibi kurulur.

## Yemek hesaplama
Yazılan yemekler sırayla: 1) uygulamadaki yerel liste, 2) Open Food Facts (internet), 3) Claude tahmini (İlerleme → "Claude anahtarı" girilmişse).
Anahtar yalnızca cihazda (localStorage) saklanır ve sadece api.anthropic.com'a gönderilir.

## Bulut hesabı (verileri her cihazda/linkte eşitleme) — Supabase kurulumu
iPhone'da Safari ile ana ekran uygulaması ayrı depolar kullanır; bu yüzden verilerin senkronu için ücretsiz bir Supabase projesi gerekir.

1. supabase.com → hesap aç → **New project** (ücretsiz plan yeterli).
2. Sol menü **SQL Editor** → aşağıdaki SQL'i yapıştırıp **Run**:
```sql
create table if not exists public.fittrack_data (
  user_id uuid primary key references auth.users(id) on delete cascade,
  data jsonb not null,
  updated_at timestamptz not null default now()
);
alter table public.fittrack_data enable row level security;
grant select, insert, update on public.fittrack_data to authenticated;
create policy "own select" on public.fittrack_data for select using (auth.uid() = user_id);
create policy "own insert" on public.fittrack_data for insert with check (auth.uid() = user_id);
create policy "own update" on public.fittrack_data for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
```
3. **Authentication → Sign In / Providers → Email**: **Confirm email** kapalı olsun.
4. **Project Settings → API**: **Project URL** ve **anon public** anahtarı al (`service_role` anahtarını kullanma/paylaşma).
5. Uygulamada İlerleme → ☁️ Bulut hesabı → adres ve anahtarı yapıştır → kullanıcı adı + şifreyle **Hesap oluştur**.
6. Hesabı oluşturduktan sonra **Authentication → Sign In / Providers → Allow new users to sign up** kapatılabilir (başkası hesap açamasın).
7. İstersen adres ve anahtarı `config.js` içine yaz; böylece her cihazda ayrıca girmen gerekmez.
