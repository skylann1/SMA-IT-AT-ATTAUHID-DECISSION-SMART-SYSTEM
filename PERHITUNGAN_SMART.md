# Dokumentasi Perhitungan Metode SMART (Simple Multi Attribute Rating Technique)

Dokumen ini menjelaskan bagaimana metode SMART diimplementasikan pada sistem penunjang keputusan (SPK) untuk penentuan ranking siswa di SMA Islam Terpadu Attauhid. 

File implementasi utama berada pada: `utils/smart.ts`.

## 1. Konsep Dasar

Sistem menggunakan **Skala Absolut (0-100)** untuk setiap nilai yang dimasukkan ke dalam kriteria. Artinya, rentang nilai aktual yang diperoleh siswa diasumsikan berada pada interval 0 hingga 100. Pendekatan ini dilakukan untuk mempermudah perhitungan dan melakukan *crosscheck* akurasi data.

Metode SMART membagi kriteria menjadi dua jenis (tipe):
- **Benefit (Keuntungan):** Kriteria dimana semakin tinggi nilainya, maka akan semakin baik (contoh: Nilai Akademik, Kehadiran).
- **Cost (Biaya):** Kriteria dimana semakin rendah nilainya, maka akan semakin baik (jika ada kriteria seperti pelanggaran/keterlambatan).

## 2. Tahapan Perhitungan

### Tahap 1: Normalisasi Bobot Kriteria

Pada tahap ini, sistem menghitung persentase bobot setiap kriteria terhadap total semua bobot kriteria. Tujuannya adalah agar total bobot keseluruhan menjadi 1 (atau 100%).

**Rumus:**
```text
Bobot Normalisasi = Bobot Kriteria / Total Bobot Seluruh Kriteria
```

**Implementasi Kode:**
```typescript
const totalWeight = criteria.reduce((sum, c) => sum + c.weight, 0);
const normalizedCriteria = criteria.map((c) => ({
  ...c,
  normalizedWeight: c.weight / totalWeight,
}));
```

### Tahap 2: Menghitung Nilai Utilitas (Utility)

Karena menggunakan skala absolut 0-100, sistem memetakan skala tersebut menjadi rentang utilitas `0.0` sampai `1.0`. Nilai utilitas ini yang akan digunakan pada tahap selanjutnya.

**Rumus (Kriteria Benefit):**
```text
Nilai Utilitas = Nilai Asli / 100
```

**Rumus (Kriteria Cost):**
```text
Nilai Utilitas = (100 - Nilai Asli) / 100
```

Untuk menjaga integritas perhitungan (misalnya jika ada kesalahan *input* nilai lebih dari 100 atau kurang dari 0), nilai utilitas dibatasi (*clamp*) agar selalu berada dalam interval `[0, 1]`.

**Implementasi Kode:**
```typescript
let u = 0;
if (c.type === "benefit") {
  u = rawScore / 100;
} else {
  u = (100 - rawScore) / 100;
}

// Membatasi nilai utility antara 0 dan 1
u = Math.max(0, Math.min(1, u));
```

### Tahap 3: Menghitung Nilai Akhir (Final Score)

Nilai akhir setiap siswa didapatkan dengan mengalikan nilai utilitas dari setiap kriteria dengan bobot normalisasi kriteria yang bersangkutan, kemudian menjumlahkan hasilnya.

**Rumus:**
```text
Nilai Akhir = Σ (Nilai Utilitas Kriteria ke-i × Bobot Normalisasi Kriteria ke-i)
```

**Implementasi Kode:**
```typescript
finalScore += u * c.normalizedWeight;
```

### Tahap 4: Perankingan

Setelah nilai akhir (*final score*) untuk semua siswa diperoleh, data siswa akan diurutkan secara *descending* (dari yang terbesar hingga terkecil). Siswa dengan nilai akhir tertinggi akan mendapatkan urutan peringkat pertama.

**Implementasi Kode:**
```typescript
const sorted = results.sort((a, b) => b.finalScore - a.finalScore);
return sorted.map((r, i) => ({ ...r, rank: i + 1 }));
```

## 3. Contoh Perhitungan Manual

Misalkan terdapat dua kriteria dengan tipe **Benefit**:
- **K1 (Nilai Akademik):** Bobot 40
- **K2 (Kehadiran):** Bobot 10
- Total Bobot = 50

Siswa **A** mendapatkan nilai:
- Nilai K1 = 80
- Nilai K2 = 90

**Langkah Perhitungan:**
1. **Normalisasi Bobot:**
   - K1 = 40 / 50 = `0.8`
   - K2 = 10 / 50 = `0.2`
2. **Nilai Utilitas:**
   - U_K1 = 80 / 100 = `0.8`
   - U_K2 = 90 / 100 = `0.9`
3. **Nilai Akhir:**
   - Final Score = (0.8 × 0.8) + (0.9 × 0.2)
   - Final Score = 0.64 + 0.18 = **0.82**

Maka siswa A memiliki *final score* sebesar `0.8200`.
