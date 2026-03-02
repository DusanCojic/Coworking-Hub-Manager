## 1. Modul: Administracija Sistema
[cite_start]Administrativni korisnik pristupa ovim endpointima preko posebne, javno nevidljive putanje[cite: 13, 88].

### 1.1. Upravljanje korisnicima i registracijama
* [cite_start]**GET `/api/admin/registrations`**: Dobavlja listu svih zahteva za registraciju koji čekaju na odobrenje[cite: 90].
* [cite_start]**PUT `/api/admin/registrations/{id}/approve`**: Menja status zahteva u "odobren", čime korisnik postaje aktivan[cite: 27, 28].
* [cite_start]**PUT `/api/admin/registrations/{id}/reject`**: Odbacuje zahtev za registraciju[cite: 28].
* [cite_start]**GET `/api/admin/users`**: Pregled svih registrovanih korisničkih naloga u sistemu[cite: 89].
* [cite_start]**PUT `/api/admin/users/{id}`**: Ažuriranje podataka bilo kog korisničkog naloga[cite: 89].
* [cite_start]**DELETE `/api/admin/users/{id}`**: Trajno brisanje korisničkog naloga iz baze[cite: 89].

### 1.2. Upravljanje sadržajem prostora
* [cite_start]**GET `/api/admin/spaces/pending`**: Dobavlja listu novokreiranih prostora koji čekaju na odobrenje administratora[cite: 91].
* [cite_start]**PUT `/api/admin/spaces/{id}/approve`**: Odobrava prostor, čineći ga vidljivim članovima i neregistrovanim korisnicima[cite: 91].

---

## 2. Modul: Izveštavanje i Statistika
[cite_start]Ovi endpointi podržavaju vizuelni prikaz podataka i generisanje dokumenata[cite: 86, 92].

### 2.1. Statistika (za Administratora)
[cite_start]Podaci namenjeni prikazivanju u formi grafikona (npr. `ng2-charts`)[cite: 92].
* [cite_start]**GET `/api/stats/popularity`**: Vraća podatke o popularnosti prostora na osnovu broja rezervacija i "sviđanja"[cite: 34, 92].
* [cite_start]**GET `/api/stats/revenue`**: Vraća podatke o prihodima ostvarenim po svakom pojedinačnom prostoru[cite: 92].

### 2.2. Izveštaji (za Menadžera prostora)
* [cite_start]**GET `/api/reports/monthly-pdf`**: Generiše mesečni PDF izveštaj o popunjenosti kapaciteta za tekući ili prošli mesec[cite: 86].
    * *Parametri*: `month`, `year`.
    * [cite_start]*Sadržaj*: Zbirni podaci o procentima popunjenosti[cite: 86].
