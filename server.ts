import express from "express";
import path from "path";
import { fileURLToPath } from "url";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI } from "@google/genai";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json());

  // Initialize Gemini API client on server-side
  const getGeminiClient = () => {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      throw new Error("GEMINI_API_KEY environment variable is missing.");
    }
    return new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          "User-Agent": "aistudio-build",
        },
      },
    });
  };

  // API Endpoint: Health check
  app.get("/api/health", (req, res) => {
    res.json({ status: "ok", app: "Jurnal Digital Kelas VI" });
  });

  // API Endpoint: AI Generate Catatan Refleksi Guru
  app.post("/api/ai/generate-catatan", async (req, res) => {
    const { mapel, bab, materi, tujuan, kegiatan, tidakHadirCount = 0, totalSiswa = 28, opsi } = req.body;

    const generateFallbackCatatan = () => {
      const hadir = totalSiswa - tidakHadirCount;
      const mName = mapel || "Mata Pelajaran";
      const matName = materi || "materi pembelajaran";
      const babName = bab ? ` (Bab: ${bab})` : "";
      const absentNote = tidakHadirCount > 0 
        ? `${tidakHadirCount} siswa tidak hadir dan akan diberikan pendampingan susulan` 
        : "seluruh siswa hadir lengkap dengan antusias";

      return `Pembelajaran ${mName} materi ${matName}${babName} terlaksana dengan lancar sesuai alokasi Kurikulum Merdeka. Sebanyak ${hadir} dari ${totalSiswa} siswa mengikuti kegiatan aktif. Catatan: ${absentNote}. Tindak lanjut: Memberikan pengayaan untuk siswa yang sudah paham serta bimbingan bagi yang memerlukan pemantapan konsep.`;
    };

    try {
      const apiKey = process.env.GEMINI_API_KEY;
      if (!apiKey) {
        // Smooth fallback without API key
        return res.json({ catatan: generateFallbackCatatan(), isFallback: true });
      }

      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: { headers: { "User-Agent": "aistudio-build" } },
      });

      const prompt = `Anda adalah Asisten Guru Sekolah Dasar (SD) Kelas 6 Kurikulum Merdeka di Indonesia.
Bantu buatkan catatan refleksi pembelajaran dan umpan balik harian guru yang profesional, jelas, dan konstruktif.

Data Pembelajaran:
- Mata Pelajaran: ${mapel || "-"}
- Bab: ${bab || "-"}
- Materi: ${materi || "-"}
- Tujuan Pembelajaran: ${tujuan || "-"}
- Kegiatan: ${kegiatan || "-"}
- Kehadiran Siswa: ${totalSiswa - (tidakHadirCount || 0)} hadir dari ${totalSiswa || 28} siswa. (${tidakHadirCount || 0} tidak hadir)
- Fokus Opsi Tambahan: ${opsi || "Umum"}

Tolong buatkan teks catatan/refleksi jurnal harian guru sekitar 2-4 kalimat yang mencakup:
1. Kesan umum ketercapaian tujuan pembelajaran hari ini.
2. Catatan keaktifan atau pemahaman siswa.
3. Saran singkat tindak lanjut / perbaikan / pengayaan untuk pertemuan berikutnya.

Gunakan bahasa Indonesia yang baku, ramah, profesional untuk jurnal resmi guru SD. Langsung berikan teks catatan tanpa awalan penjelasan lain.`;

      const response = await ai.models.generateContent({
        model: "gemini-3.6-flash",
        contents: prompt,
      });

      res.json({ catatan: response.text?.trim() || generateFallbackCatatan() });
    } catch (error: any) {
      console.warn("Using fallback AI catatan generation:", error?.message);
      res.json({ catatan: generateFallbackCatatan(), isFallback: true });
    }
  });

  // API Endpoint: AI Suggest Kegiatan & Diferensiasi
  app.post("/api/ai/generate-kegiatan", async (req, res) => {
    const { mapel, materi, tujuan } = req.body;

    const generateFallbackKegiatan = () => {
      const mName = mapel || "Mata Pelajaran";
      const matName = materi || "Materi Utama";
      const tujName = tujuan ? ` (${tujuan})` : "";

      return `1. Pendahuluan (~10 Menit):
• Salam pembuka, doa bersama, dan pengecekan kehadiran siswa.
• Apersepsi singkat mengaitkan ${matName} dengan kehidupan sehari-hari siswa.
• Penyampaian tujuan pembelajaran${tujName}.

2. Kegiatan Inti (~50 Menit):
• Eksplorasi: Guru memaparkan pemantik materi ${matName} (${mName}) menggunakan media visual/konkret.
• Kolaborasi (Diferensiasi Proses): Siswa dibagi dalam kelompok heterogen untuk mendiskusikan LKPD.
• Konfirmasi & Presentasi: Perwakilan kelompok mempresentasikan hasil karya/jawaban di depan kelas.

3. Penutup (~10 Menit):
• Guru dan siswa merangkum poin-poin penting materi ${matName}.
• Refleksi singkat dan kuis/umpan balik pembelajaran.
• Doa penutup dan salam.`;
    };

    try {
      const apiKey = process.env.GEMINI_API_KEY;
      if (!apiKey) {
        return res.json({ kegiatan: generateFallbackKegiatan(), isFallback: true });
      }

      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: { headers: { "User-Agent": "aistudio-build" } },
      });

      const prompt = `Anda adalah pakar Kurikulum Merdeka SD Fase C Kelas 6.
Bantu buatkan draf Kegiatan Pembelajaran yang menarik, interaktif, berpusat pada murid (Student-Centered), serta memuat Diferensiasi Pembelajaran.

Data:
- Mata Pelajaran: ${mapel}
- Materi: ${materi}
- Tujuan: ${tujuan}

Buatkan skenario ringkas 3 tahap:
1. Pendahuluan (apersepsi & motivasi, ~10 menit)
2. Kegiatan Inti (eksplorasi & diferensiasi proses/hasil, ~50 menit)
3. Penutup (refleksi & kuis/umpan balik, ~10 menit)

Tulis dalam format poin-poin ringkas dan mudah dipahami guru.`;

      const response = await ai.models.generateContent({
        model: "gemini-3.6-flash",
        contents: prompt,
      });

      res.json({ kegiatan: response.text?.trim() || generateFallbackKegiatan() });
    } catch (error: any) {
      console.warn("Using fallback AI kegiatan generation:", error?.message);
      res.json({ kegiatan: generateFallbackKegiatan(), isFallback: true });
    }
  });

  // Vite middleware for development vs static serve for production
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server Jurnal Digital running on http://localhost:${PORT}`);
  });
}

startServer();
