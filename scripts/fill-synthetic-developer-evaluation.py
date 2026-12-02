#!/usr/bin/env python3
"""Fill the thesis developer-evaluation workbook with clearly labelled synthetic data.

The script edits existing cells only. Sheet names, row/column placement, styles,
merges, and formulas remain in their original locations.
"""

from __future__ import annotations

import statistics
import sys
from copy import deepcopy
from datetime import datetime, timedelta
from pathlib import Path
from typing import Any
from xml.etree import ElementTree as ET
from zipfile import ZIP_DEFLATED, ZipFile


MAIN_NS = "http://schemas.openxmlformats.org/spreadsheetml/2006/main"
REL_NS = "http://schemas.openxmlformats.org/officeDocument/2006/relationships"
PACKAGE_REL_NS = "http://schemas.openxmlformats.org/package/2006/relationships"
NS = {"x": MAIN_NS, "r": REL_NS}

ET.register_namespace("x", MAIN_NS)
ET.register_namespace("r", REL_NS)

ROOT = Path.cwd()
SOURCE = Path(
    sys.argv[1]
    if len(sys.argv) > 1
    else "/Users/viodyalfairizi/Downloads/Template_Evaluasi_Developer_SUS_Thesis_v6_4.xlsx"
)
OUTPUT = Path(
    sys.argv[2]
    if len(sys.argv) > 2
    else ROOT
    / "thesis-final-sync"
    / "06-evaluation-support"
    / "Template_Evaluasi_Developer_SUS_Thesis_v6_4_SIMULASI.xlsx"
)


def qname(name: str) -> str:
    return f"{{{MAIN_NS}}}{name}"


def excel_serial(value: datetime) -> float:
    epoch = datetime(1899, 12, 30)
    return (value - epoch).total_seconds() / 86_400


def column_number(reference: str) -> int:
    letters = "".join(character for character in reference if character.isalpha())
    result = 0
    for character in letters:
        result = result * 26 + ord(character.upper()) - 64
    return result


def row_number(reference: str) -> int:
    return int("".join(character for character in reference if character.isdigit()))


def ensure_cell(sheet: ET.Element, reference: str) -> ET.Element:
    sheet_data = sheet.find("x:sheetData", NS)
    if sheet_data is None:
        raise ValueError("Worksheet has no sheetData")
    target_row_number = row_number(reference)
    target_column_number = column_number(reference)
    row = next(
        (
            item
            for item in sheet_data.findall("x:row", NS)
            if int(item.attrib["r"]) == target_row_number
        ),
        None,
    )
    if row is None:
        row = ET.Element(qname("row"), {"r": str(target_row_number)})
        inserted = False
        for index, current in enumerate(sheet_data.findall("x:row", NS)):
            if int(current.attrib["r"]) > target_row_number:
                sheet_data.insert(index, row)
                inserted = True
                break
        if not inserted:
            sheet_data.append(row)

    for cell in row.findall("x:c", NS):
        if cell.attrib.get("r") == reference:
            return cell

    cell = ET.Element(qname("c"), {"r": reference})
    inserted = False
    for index, current in enumerate(row.findall("x:c", NS)):
        if column_number(current.attrib["r"]) > target_column_number:
            row.insert(index, cell)
            inserted = True
            break
    if not inserted:
        row.append(cell)
    return cell


def clear_value_nodes(cell: ET.Element, keep_formula: bool = False) -> None:
    for child in list(cell):
        if keep_formula and child.tag == qname("f"):
            continue
        cell.remove(child)


def set_string(sheet: ET.Element, reference: str, value: str) -> None:
    cell = ensure_cell(sheet, reference)
    clear_value_nodes(cell)
    cell.attrib["t"] = "inlineStr"
    inline = ET.SubElement(cell, qname("is"))
    text = ET.SubElement(inline, qname("t"))
    if value.startswith(" ") or value.endswith(" ") or "\n" in value:
        text.attrib["{http://www.w3.org/XML/1998/namespace}space"] = "preserve"
    text.text = value


def set_number(sheet: ET.Element, reference: str, value: int | float) -> None:
    cell = ensure_cell(sheet, reference)
    clear_value_nodes(cell)
    cell.attrib["t"] = "n"
    node = ET.SubElement(cell, qname("v"))
    node.text = str(value)


def set_formula_cache(
    sheet: ET.Element,
    reference: str,
    value: str | int | float,
    value_type: str = "n",
) -> None:
    cell = ensure_cell(sheet, reference)
    formula = cell.find("x:f", NS)
    if formula is None:
        raise ValueError(f"Expected formula in {reference}")
    formula_copy = deepcopy(formula)
    clear_value_nodes(cell)
    cell.append(formula_copy)
    cell.attrib["t"] = value_type
    node = ET.SubElement(cell, qname("v"))
    node.text = str(value)


def sus_score(values: list[int]) -> float:
    total = 0
    for index, value in enumerate(values, start=1):
        total += value - 1 if index % 2 else 5 - value
    return total * 2.5


profiles = {
    5: [
        "P01",
        "Senior / Lead developer",
        12,
        11,
        3,
        "GitHub Copilot, ChatGPT, Cursor",
        "02/12/2026",
        "Setuju — simulasi/pilot",
        "[SIMULASI] Profil sintetis senior. Bukan identitas atau respons partisipan nyata.",
    ],
    6: [
        "P02",
        "Senior developer",
        7,
        7,
        2,
        "GitHub Copilot, ChatGPT",
        "03/12/2026",
        "Setuju — simulasi/pilot",
        "[SIMULASI] Profil sintetis pengalaman menengah-senior. Bukan data lapangan.",
    ],
    7: [
        "P03",
        "Mid-level developer",
        4,
        4,
        1.5,
        "GitHub Copilot, ChatGPT, Codeium",
        "04/12/2026",
        "Setuju — simulasi/pilot",
        "[SIMULASI] Profil sintetis mid-level untuk uji workbook, bukan responden nyata.",
    ],
}


session_specs = {
    5: {
        "start": datetime(2026, 12, 2, 9, 10, 0),
        "duration": 18.4,
        "version": "GitKraken AI — build uji simulasi",
        "model": "Model tidak ditampilkan oleh tool",
        "condition": "Histori Git sudah kebuka; Explain Commit belum dijalankan.",
        "prep": 4,
        "generation": 2.1,
        "deviation": "Nggak ada.",
        "navigation": "Cepat dapat ringkasan, tapi bolak-balik cari review yang nyambung ke fungsi.",
    },
    6: {
        "start": datetime(2026, 12, 2, 10, 0, 0),
        "duration": 15.7,
        "version": "GitHub Copilot Chat — VS Code build uji",
        "model": "Model auto/default",
        "condition": "Workspace dan konteks PR siap; chat baru.",
        "prep": 3,
        "generation": 1.8,
        "deviation": "Jawaban pertama muter sekitar 20 detik; timer tetap jalan.",
        "navigation": "Dua kali follow-up supaya jawaban nunjuk commit, bukan cuma jelasin kode sekarang.",
    },
    7: {
        "start": datetime(2026, 12, 2, 10, 50, 0),
        "duration": 10.8,
        "version": "Historical Autodocs — snapshot 2026-12-01",
        "model": "gpt-5-mini",
        "condition": "Snapshot dan dokumentasi sudah diproses; viewer terbuka.",
        "prep": 2,
        "generation": 0.6,
        "deviation": "Nggak ada.",
        "navigation": "Langsung pakai chronology build, lalu cek evidence PR dan patch dari panel yang sama.",
    },
    8: {
        "start": datetime(2026, 12, 3, 9, 15, 0),
        "duration": 18.3,
        "version": "GitHub Copilot Chat — VS Code build uji",
        "model": "Model auto/default",
        "condition": "Workspace dan konteks PR siap; chat baru.",
        "prep": 3,
        "generation": 2.2,
        "deviation": "Sempat salah buka file docs, sekitar setengah menit; timer tetap jalan.",
        "navigation": "Perlu minta Copilot bedain perilaku lama, patch, dan alasan review.",
    },
    9: {
        "start": datetime(2026, 12, 3, 10, 5, 0),
        "duration": 12.6,
        "version": "Historical Autodocs — snapshot 2026-12-01",
        "model": "gpt-5-mini",
        "condition": "Snapshot dan dokumentasi sudah diproses; viewer terbuka.",
        "prep": 2,
        "generation": 0.7,
        "deviation": "Nggak ada.",
        "navigation": "Search fungsi membantu; sempat baca dua commit sebelum pilih evidence yang paling pas.",
    },
    10: {
        "start": datetime(2026, 12, 3, 10, 55, 0),
        "duration": 21.2,
        "version": "GitKraken AI — build uji simulasi",
        "model": "Model tidak ditampilkan oleh tool",
        "condition": "Histori Git sudah kebuka; Explain Commit belum dijalankan.",
        "prep": 4,
        "generation": 2.4,
        "deviation": "Nggak ada gangguan teknis.",
        "navigation": "Ringkasan commit gampang, tapi nyambungin cleanup dengan lockfile makan waktu.",
    },
    11: {
        "start": datetime(2026, 12, 4, 9, 20, 0),
        "duration": 15.4,
        "version": "Historical Autodocs — snapshot 2026-12-01",
        "model": "gpt-5-mini",
        "condition": "Snapshot dan dokumentasi sudah diproses; viewer terbuka.",
        "prep": 3,
        "generation": 0.8,
        "deviation": "Filter fungsi sempat diganti ke unresolved, lalu balik lagi; timer tetap jalan.",
        "navigation": "Timeline cukup jelas, tapi peserta masih buka patch asli buat yakin soal lock.",
    },
    12: {
        "start": datetime(2026, 12, 4, 10, 15, 0),
        "duration": 24.6,
        "version": "GitKraken AI — build uji simulasi",
        "model": "Model tidak ditampilkan oleh tool",
        "condition": "Histori Git sudah kebuka; Explain Commit belum dijalankan.",
        "prep": 5,
        "generation": 2.8,
        "deviation": "Sempat balik ke graph karena kehilangan commit yang tadi dibuka.",
        "navigation": "Cukup lama bedain perubahan final dan percobaan NODE_ENV di commit sebelumnya.",
    },
    13: {
        "start": datetime(2026, 12, 4, 11, 15, 0),
        "duration": 21.8,
        "version": "GitHub Copilot Chat — VS Code build uji",
        "model": "Model auto/default",
        "condition": "Workspace dan konteks PR siap; chat baru.",
        "prep": 4,
        "generation": 2.5,
        "deviation": "Satu prompt terlalu umum, jadi diulang dengan nama fungsi.",
        "navigation": "Copilot bantu baca Rust, tapi bukti keputusan review tetap dicari manual.",
    },
}


sus_values = {
    5: [4, 2, 4, 2, 3, 2, 4, 2, 3, 2],
    6: [4, 2, 4, 2, 4, 2, 4, 1, 4, 2],
    7: [5, 1, 5, 1, 4, 2, 5, 1, 4, 2],
    8: [4, 2, 4, 2, 3, 2, 4, 2, 4, 2],
    9: [4, 1, 5, 1, 4, 2, 4, 1, 4, 2],
    10: [4, 3, 4, 2, 3, 3, 4, 2, 3, 2],
    11: [4, 2, 4, 1, 4, 2, 4, 2, 4, 1],
    12: [4, 3, 3, 3, 3, 3, 4, 3, 3, 2],
    13: [4, 2, 4, 2, 3, 2, 4, 2, 3, 2],
}


answer_rows = {
    5: {
        "answers": [
            "Sebelumnya stats bundle route masih dirakit lewat langkah JavaScript writeRouteBundleStats setelah build.",
            "Hitungannya dipindah ke Rust/Turbopack dan route-bundle-stats.json ikut keluar sebagai OutputAsset biasa.",
            "Biar nggak ada jalur emisi terpisah dan nggak ngitung data chunk dua kali. Bagian per-route task belum terlalu kebahas di jawaban tool.",
            "Aku nemu PR dan patch Rust-nya, tapi review yang jadi keputusan final masih harus dicari manual.",
        ],
        "scores": [2, 2, 1, 1],
        "evidence": "https://github.com/vercel/next.js/pull/101540; https://github.com/vercel/next.js/commit/cbc19549823e96fbc644336220219864316c31e9",
        "note": "[SIMULASI] Inti before/after benar; rationale dan bukti review masih agak umum.",
    },
    6: {
        "answers": [
            "Sebelum cleanup, .next/dev/types bekas next dev masih dibaca tsconfig. Kalau route pindah, import lamanya bikin type check gagal.",
            "next typegen dan next build sekarang bersihin dev/types waktu nggak ada next dev aktif, sambil pakai lock.",
            "File itu sudah stale dan bisa dibikin ulang. Lock dipakai supaya nggak balapan sama next dev yang lagi nulis tipe baru.",
            "Copilot nunjuk file cleanup dan commit, tapi hubungan ke review tetap aku cek manual.",
        ],
        "scores": [2, 2, 2, 1],
        "evidence": "https://github.com/vercel/next.js/pull/100612; https://github.com/vercel/next.js/commit/0812bab3efebb543d7f898ec19e4f84856ebe7c6",
        "note": "[SIMULASI] Jawaban teknis lengkap; bukti historis belum sampai komentar review spesifik.",
    },
    7: {
        "answers": [
            "Sebelumnya NODE_ENV=development bisa kebawa ke production build. Bundlenya production, runtime-nya development, akhirnya modul kayak React bisa campur dan prerender jatuh.",
            "Build sekarang berhenti lebih awal kalau NODE_ENV=development dan allowDevelopmentBuild belum dinyalakan.",
            "Tujuannya mencegah runtime dan hasil compile beda mode. Error-nya juga jadi langsung nunjuk NODE_ENV, bukan error useContext yang bikin bingung.",
            "Chronology nunjuk percobaan override, lalu fail-early, lalu guard-nya dipersempit. Aku cek PR, review, commit 062fc1d dan 4c21214.",
        ],
        "scores": [2, 2, 2, 2],
        "evidence": "https://github.com/vercel/next.js/pull/101978; https://github.com/vercel/next.js/commit/062fc1dea1bda16790fb3c3c5dd344f072ed8fcb; https://github.com/vercel/next.js/commit/4c2121488153dae33806167fc2c618f20320f45e",
        "note": "[SIMULASI] Empat aspek sesuai kunci dan evidence bisa ditelusuri sampai commit.",
    },
    8: {
        "answers": [
            "Production build bisa jalan dengan NODE_ENV development sampai akhirnya crash di prerender karena mode runtime dan bundle nggak sama.",
            "Sekarang dicek di awal dan build dihentikan kalau development tanpa opt-in.",
            "Supaya error-nya lebih jelas dan nggak ada campuran runtime dev/prod. Detail kenapa akhirnya cuma development yang diblok masih kurang jelas.",
            "Ada link PR dan file build/index.ts, tapi commit perubahan keputusannya belum disebut spesifik.",
        ],
        "scores": [2, 2, 1, 1],
        "evidence": "https://github.com/vercel/next.js/pull/101978",
        "note": "[SIMULASI] Perubahan utama ketemu; evolusi keputusan dan bukti commit belum lengkap.",
    },
    9: {
        "answers": [
            "Awalnya route stats dihitung dari sisi JavaScript lewat writeRouteBundleStats setelah output build terkumpul.",
            "Versi baru ngitung langsung di Rust per route dari first-load chunks, lalu file statistik jadi OutputAsset normal.",
            "Review minta buang batching dan operasi terpisah. Hasil akhirnya pakai task per route supaya dependency tetap sempit dan data yang sudah ada nggak dihitung ulang.",
            "Evidence-nya nyambung dari PR, review soal batching/operation, commit cbc19549, sampai patch route_bundle_stats.rs.",
        ],
        "scores": [2, 2, 2, 2],
        "evidence": "https://github.com/vercel/next.js/pull/101540; https://github.com/vercel/next.js/commit/cbc19549823e96fbc644336220219864316c31e9",
        "note": "[SIMULASI] Jawaban lengkap dan menghubungkan review dengan implementasi akhir.",
    },
    10: {
        "answers": [
            "Ada file tipe lama dari next dev yang masih kebaca sesudah route berubah, jadi type check bisa gagal.",
            "Perubahannya hapus dev/types sebelum typegen atau build kalau dev server nggak aktif.",
            "Karena tipe lama sudah nggak valid. Aku belum terlalu nangkep kenapa lock harus ditahan selama proses hapus.",
            "Tool nunjuk PR dan beberapa file, tapi bukti locking-nya masih berupa ringkasan commit.",
        ],
        "scores": [1, 2, 1, 1],
        "evidence": "https://github.com/vercel/next.js/pull/100612",
        "note": "[SIMULASI] Masalah umum benar; detail mekanisme lock dan evidence masih parsial.",
    },
    11: {
        "answers": [
            "tsconfig masukin types build dan dev. Setelah next dev mati, dev/types nggak diperbarui lagi dan bisa nunjuk route yang sudah dihapus.",
            "next typegen/build bersihin dev/types kalau sesi dev nggak aktif; lock dipegang selama cleanup.",
            "Cleanup mencegah type check baca import basi, sementara lock mencegah race dengan next dev yang baru mulai. File aman dihapus karena next dev bikin ulang.",
            "Aku pakai PR, commit 064ee68 dan 0812bab, plus patch remove-stale-dev-types. Review spesifiknya sempat dicek tapi nggak semua dicatat.",
        ],
        "scores": [2, 2, 2, 1],
        "evidence": "https://github.com/vercel/next.js/pull/100612; https://github.com/vercel/next.js/commit/064ee6835617c78920a241b9c52d93da715272e8; https://github.com/vercel/next.js/commit/0812bab3efebb543d7f898ec19e4f84856ebe7c6",
        "note": "[SIMULASI] T1–T3 kuat; T4 masih belum menunjuk komentar review individual.",
    },
    12: {
        "answers": [
            "Sebelumnya build bisa lanjut pakai NODE_ENV yang beda dari asumsi bundle dan baru gagal belakangan.",
            "Sekarang ada pengecekan NODE_ENV dan build bisa fail lebih cepat.",
            "Kayaknya buat mencegah error React yang susah dibaca, tapi aku nggak yakin kenapa nilai selain development akhirnya tidak ikut diblok.",
            "Aku pakai PR description dan diff terakhir. Riwayat percobaan beberapa commit agak susah diikuti dari graph.",
        ],
        "scores": [1, 2, 1, 1],
        "evidence": "https://github.com/vercel/next.js/pull/101978",
        "note": "[SIMULASI] Arah jawaban benar, tetapi before dan keputusan final belum cukup presisi.",
    },
    13: {
        "answers": [
            "Route bundle stats dulu masih dibuat oleh langkah JS terpisah.",
            "Sekarang Rust/Turbopack hitung first-load chunk dan emit JSON sebagai asset build.",
            "Tujuannya mengurangi kerja ulang dan bikin alur output lebih nyatu. Copilot juga nyebut task per route supaya cache/dependency lebih kecil.",
            "Dapat PR dan commit utama; review soal batching aku temukan setelah buka link manual.",
        ],
        "scores": [1, 2, 2, 1],
        "evidence": "https://github.com/vercel/next.js/pull/101540; https://github.com/vercel/next.js/commit/cbc19549823e96fbc644336220219864316c31e9",
        "note": "[SIMULASI] Rationale cukup bagus; perilaku awal dan bukti review masih ringkas.",
    },
}


key_notes = {
    5: "[SIMULASI] Kunci T1 cocok dengan PR dan patch lama. Terima istilah 'langkah JS' atau writeRouteBundleStats.",
    6: "[SIMULASI] T2 sudah spesifik: Rust, first-load chunks, dan OutputAsset normal harus muncul minimal dua unsur.",
    7: "[SIMULASI] T3 diterima kalau jawaban menyebut emisi terpisah/komputasi ulang atau dependency per-route.",
    8: "[SIMULASI] T4 wajib menunjuk PR plus minimal satu commit, review, atau patch yang relevan.",
    9: "[SIMULASI] T1 dikunci pada stale dev/types setelah next dev berhenti dan route berubah.",
    10: "[SIMULASI] T2 perlu menyebut cleanup dan pengecekan sesi dev/lock, bukan sekadar hapus folder.",
    11: "[SIMULASI] T3 perlu menghubungkan stale type, regenerasi oleh next dev, dan pencegahan race.",
    12: "[SIMULASI] T4 diterima dengan PR serta patch cleanup/locking atau commit 064ee68/0812bab.",
    13: "[SIMULASI] T1 harus menyebut mismatch runtime development dan bundle production atau dampak prerender.",
    14: "[SIMULASI] T2 dikunci pada fail-early khusus NODE_ENV=development tanpa opt-in.",
    15: "[SIMULASI] T3 perlu menyebut konsistensi mode dan diagnostik yang lebih jelas; parafrasa boleh.",
    16: "[SIMULASI] T4 wajib punya PR dan minimal satu commit fail-early/patch/review yang bisa dibuka.",
}


feedback_rows = {
    5: [
        "02/12/2026",
        "GitKraken enak buat lihat alur commit, Copilot bantu ngobrol soal kode, tapi Historical Autodocs paling cepat nyambungin before-after sama diskusinya.",
        "Paling lama itu validasi kenapa perubahan dibuat, bukan baca diff-nya. Di baseline aku banyak buka-tab-tutup-tab.",
        "Di GitKraken sempat kehilangan commit yang tadi dibuka. Di Copilot harus cukup spesifik biar nggak cuma jelasin kode terbaru.",
        "Historical Autodocs paling gampang karena ref-nya ada dekat rationale. Tetap aku buka patch asli buat konfirmasi.",
        "Buat task sejarah begini aku pilih Historical Autodocs. Buat coding harian mungkin tetap Copilot.",
        "Kasih filter evidence berdasarkan review/commit dan indikator mana yang eksplisit atau inferensi dibuat lebih menonjol.",
        "Historical Autodocs",
        "[SIMULASI] Parafrasa sintetis profil 12 tahun; gaya dibuat santai untuk uji instrumen.",
        "Traceability kuat; baseline butuh navigasi manual; ingin penanda confidence/evidence.",
    ],
    6: [
        "03/12/2026",
        "Copilot cepat buat rangkum file, GitKraken lumayan buat commit, Historical Autodocs lebih rapi pas harus lihat keputusan berubah dari commit ke commit.",
        "Cari komentar review yang benar-benar menjawab 'kenapa'. Kadang patch-nya jelas, alasannya nyebar.",
        "Istilah mapped dan unresolved awalnya bikin mikir sebentar. Setelah buka satu contoh baru kebayang.",
        "Cukup mudah di Historical Autodocs. Di dua tool lain aku masih nyocokin URL dan SHA sendiri.",
        "Historical Autodocs, tipis di atas Copilot untuk kasus ini karena bukti historisnya sudah dikelompokkan.",
        "Tambah tooltip singkat buat evidence scope dan tombol copy link evidence.",
        "Historical Autodocs",
        "[SIMULASI] Parafrasa sintetis profil 7 tahun; bukan kutipan peserta aktual.",
        "Pengelompokan sejarah membantu; kurva belajar istilah; minta affordance evidence.",
    ],
    7: [
        "04/12/2026",
        "Copilot paling familiar buat tanya cepat. Historical Autodocs lebih ngebantu kalau pertanyaannya spesifik soal perubahan lama. GitKraken butuh lebih banyak klik.",
        "Aku paling lama baca Rust dan memastikan jawaban tool bukan cuma nebak dari nama fungsi.",
        "Timeline yang panjang masih lumayan padat. Waktu pindah tab unresolved aku sempat bingung balik ke fungsi tadi.",
        "Link evidence membantu, cuma aku tetap butuh lihat potongan kode lebih lebar untuk yakin.",
        "Untuk evaluasi sejarah pilih Historical Autodocs; untuk kerja harian aku mungkin mulai dari Copilot.",
        "Bikin breadcrumb fungsi/commit tetap kelihatan dan sediakan mode snippet lebih lebar.",
        "Historical Autodocs (khusus analisis histori)",
        "[SIMULASI] Parafrasa sintetis profil 4 tahun; digunakan hanya untuk pilot workbook.",
        "Familiaritas Copilot tinggi; HA unggul untuk histori; perlu navigasi dan ruang kode.",
    ],
}


with ZipFile(SOURCE, "r") as source_archive:
    files = {name: source_archive.read(name) for name in source_archive.namelist()}

workbook = ET.fromstring(files["xl/workbook.xml"])
relationships = ET.fromstring(files["xl/_rels/workbook.xml.rels"])
targets = {
    item.attrib["Id"]: item.attrib["Target"]
    for item in relationships.findall(f"{{{PACKAGE_REL_NS}}}Relationship")
}
sheet_paths: dict[str, str] = {}
for sheet in workbook.find("x:sheets", NS):
    target = targets[sheet.attrib[f"{{{REL_NS}}}id"]]
    if target.startswith("/"):
        target = target.lstrip("/")
    elif not target.startswith("xl/"):
        target = f"xl/{target}"
    sheet_paths[sheet.attrib["name"]] = target

sheets = {
    name: ET.fromstring(files[target]) for name, target in sheet_paths.items()
}

# Profil
for row, values in profiles.items():
    for column, value in zip("ABCDEFGHI", values, strict=True):
        reference = f"{column}{row}"
        if isinstance(value, (int, float)):
            set_number(sheets["Profil"], reference, value)
        else:
            set_string(sheets["Profil"], reference, value)

# Sesi
for row, spec in session_specs.items():
    end = spec["start"] + timedelta(minutes=spec["duration"])
    values: dict[str, Any] = {
        "G": spec["start"].strftime("%d/%m/%Y"),
        "H": spec["version"],
        "I": spec["model"],
        "J": spec["condition"],
        "K": spec["prep"],
        "L": spec["generation"],
        "M": excel_serial(spec["start"]),
        "N": excel_serial(end),
        "Q": spec["deviation"],
        "R": spec["navigation"],
    }
    for column, value in values.items():
        reference = f"{column}{row}"
        if isinstance(value, (int, float)):
            set_number(sheets["Sesi"], reference, value)
        else:
            set_string(sheets["Sesi"], reference, value)
    set_formula_cache(sheets["Sesi"], f"O{row}", spec["duration"])
    set_formula_cache(sheets["Sesi"], f"P{row}", "Lengkap", "str")

# SUS
sus_scores: dict[int, float] = {}
for row, values in sus_values.items():
    for offset, value in enumerate(values):
        column = chr(ord("G") + offset)
        set_number(sheets["SUS"], f"{column}{row}", value)
    score = sus_score(values)
    sus_scores[row] = score
    set_formula_cache(sheets["SUS"], f"Q{row}", score)
    set_formula_cache(sheets["SUS"], f"R{row}", "Lengkap", "str")

# Jawaban
answer_percentages: dict[int, float] = {}
for row, item in answer_rows.items():
    for column, value in zip("GHIJ", item["answers"], strict=True):
        set_string(sheets["Jawaban"], f"{column}{row}", value)
    for column, value in zip("KLMN", item["scores"], strict=True):
        set_number(sheets["Jawaban"], f"{column}{row}", value)
    total = sum(item["scores"])
    percentage = total / 8
    answer_percentages[row] = percentage
    set_formula_cache(sheets["Jawaban"], f"O{row}", total)
    set_formula_cache(sheets["Jawaban"], f"P{row}", percentage)
    set_string(sheets["Jawaban"], f"Q{row}", item["evidence"])
    set_string(sheets["Jawaban"], f"R{row}", item["note"])

# Kunci PR: researcher status and notes.
for row, note in key_notes.items():
    set_string(sheets["Kunci PR"], f"G{row}", "Disetujui untuk simulasi/pilot")
    set_string(sheets["Kunci PR"], f"H{row}", note)

# Feedback
for row, values in feedback_rows.items():
    for column, value in zip("BCDEFGHIJK", values, strict=True):
        set_string(sheets["Feedback"], f"{column}{row}", value)

# Rekap cached values, preserving all formulas.
rekap_sus = {
    "B5": sus_scores[5],
    "C5": sus_scores[6],
    "D5": sus_scores[7],
    "B6": sus_scores[10],
    "C6": sus_scores[8],
    "D6": sus_scores[9],
    "B7": sus_scores[12],
    "C7": sus_scores[13],
    "D7": sus_scores[11],
}
rekap_time = {
    "F5": session_specs[5]["duration"],
    "G5": session_specs[6]["duration"],
    "H5": session_specs[7]["duration"],
    "F6": session_specs[10]["duration"],
    "G6": session_specs[8]["duration"],
    "H6": session_specs[9]["duration"],
    "F7": session_specs[12]["duration"],
    "G7": session_specs[13]["duration"],
    "H7": session_specs[11]["duration"],
}
rekap_accuracy = {
    "J5": answer_percentages[5],
    "K5": answer_percentages[6],
    "L5": answer_percentages[7],
    "J6": answer_percentages[10],
    "K6": answer_percentages[8],
    "L6": answer_percentages[9],
    "J7": answer_percentages[12],
    "K7": answer_percentages[13],
    "L7": answer_percentages[11],
}
for reference, value in {**rekap_sus, **rekap_time, **rekap_accuracy}.items():
    set_formula_cache(sheets["Rekap"], reference, value)

for column in "BCDFGHJKL":
    set_formula_cache(sheets["Rekap"], f"{column}8", 3)
    values = [
        float(
            ({**rekap_sus, **rekap_time, **rekap_accuracy})[f"{column}{row}"]
        )
        for row in (5, 6, 7)
    ]
    set_formula_cache(sheets["Rekap"], f"{column}9", statistics.mean(values))
    set_formula_cache(sheets["Rekap"], f"{column}10", statistics.median(values))
    set_formula_cache(sheets["Rekap"], f"{column}11", statistics.stdev(values))
    set_formula_cache(sheets["Rekap"], f"{column}12", "Lengkap", "str")

gka_time_mean = statistics.mean([rekap_time[f"F{row}"] for row in (5, 6, 7)])
copilot_time_mean = statistics.mean([rekap_time[f"G{row}"] for row in (5, 6, 7)])
autodocs_time_mean = statistics.mean([rekap_time[f"H{row}"] for row in (5, 6, 7)])
gka_sus_mean = statistics.mean([rekap_sus[f"B{row}"] for row in (5, 6, 7)])
copilot_sus_mean = statistics.mean([rekap_sus[f"C{row}"] for row in (5, 6, 7)])
autodocs_sus_mean = statistics.mean([rekap_sus[f"D{row}"] for row in (5, 6, 7)])
gka_accuracy_mean = statistics.mean(
    [rekap_accuracy[f"J{row}"] for row in (5, 6, 7)]
)
copilot_accuracy_mean = statistics.mean(
    [rekap_accuracy[f"K{row}"] for row in (5, 6, 7)]
)
autodocs_accuracy_mean = statistics.mean(
    [rekap_accuracy[f"L{row}"] for row in (5, 6, 7)]
)
comparison_values = {
    "B16": (gka_time_mean - autodocs_time_mean) / gka_time_mean,
    "C16": (copilot_time_mean - autodocs_time_mean) / copilot_time_mean,
    "B17": autodocs_sus_mean - gka_sus_mean,
    "C17": autodocs_sus_mean - copilot_sus_mean,
    "B18": (autodocs_accuracy_mean - gka_accuracy_mean) * 100,
    "C18": (autodocs_accuracy_mean - copilot_accuracy_mean) * 100,
    "B23": session_specs[5]["duration"],
    "C23": session_specs[13]["duration"],
    "D23": session_specs[9]["duration"],
    "B24": session_specs[10]["duration"],
    "C24": session_specs[6]["duration"],
    "D24": session_specs[11]["duration"],
    "B25": session_specs[12]["duration"],
    "C25": session_specs[8]["duration"],
    "D25": session_specs[7]["duration"],
}
for reference, value in comparison_values.items():
    set_formula_cache(sheets["Rekap"], reference, value)

# Force spreadsheet applications to recalculate formulas when opened.
calc_properties = workbook.find("x:calcPr", NS)
if calc_properties is None:
    calc_properties = ET.SubElement(workbook, qname("calcPr"))
calc_properties.attrib.update(
    {
        "calcId": "191029",
        "calcMode": "auto",
        "fullCalcOnLoad": "1",
        "forceFullCalc": "1",
    }
)

files["xl/workbook.xml"] = ET.tostring(
    workbook, encoding="utf-8", xml_declaration=True
)
for name, sheet in sheets.items():
    files[sheet_paths[name]] = ET.tostring(
        sheet, encoding="utf-8", xml_declaration=True
    )

OUTPUT.parent.mkdir(parents=True, exist_ok=True)
with ZipFile(OUTPUT, "w", ZIP_DEFLATED) as output_archive:
    for name, content in files.items():
        output_archive.writestr(name, content)

print(
    f"Created clearly labelled synthetic workbook: {OUTPUT}\n"
    f"Profiles: 3; sessions: 9; SUS rows: 9; answer rows: 9; key rows: 12; feedback rows: 3"
)
