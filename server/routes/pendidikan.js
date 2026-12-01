const express = require('express');
const router = express.Router();
const path = require('path');
const fs = require('fs');

// In-Memory Database for Kode Pendidikan
let isLoaded = false;
let rawData = null;
let sections = [];
let allItems = [];
let itemMap = new Map();

const HIGH_CONFIDENCE_THRESHOLD = 500;

// Non-blocking in-memory search telemetry buffer for Pendidikan search history
let pendingSearchLogs = [];
let searchLogFlushTimer = null;

function queueSearchLog(entry) {
    pendingSearchLogs.push(entry);
    if (pendingSearchLogs.length > 2000) {
        pendingSearchLogs = pendingSearchLogs.slice(pendingSearchLogs.length - 2000);
    }
    flushSearchLogsToDisk();
    if (searchLogFlushTimer) {
        clearTimeout(searchLogFlushTimer);
        searchLogFlushTimer = null;
    }
}

function flushSearchLogsToDisk() {
    if (pendingSearchLogs.length === 0) return;
    try {
        const dataDir = path.join(__dirname, '../pendidikan_data');
        if (!fs.existsSync(dataDir)) {
            fs.mkdirSync(dataDir, { recursive: true });
        }
        const searchLogPath = path.join(dataDir, 'pendidikan_search_queries_dataset.json');
        let existingLogs = [];
        if (fs.existsSync(searchLogPath)) {
            try {
                existingLogs = JSON.parse(fs.readFileSync(searchLogPath, 'utf8'));
                if (!Array.isArray(existingLogs)) existingLogs = [];
            } catch (_) { existingLogs = []; }
        }
        const merged = existingLogs.concat(pendingSearchLogs).slice(-2000);
        pendingSearchLogs = [];
        fs.writeFile(searchLogPath, JSON.stringify(merged, null, 2), 'utf8', () => {});
    } catch (_) {}
}

function getSearchRecordingStats() {
    const dataDir = path.join(__dirname, '../pendidikan_data');
    let diskQueries = 0;
    try {
        const searchLogPath = path.join(dataDir, 'pendidikan_search_queries_dataset.json');
        if (fs.existsSync(searchLogPath)) {
            const parsed = JSON.parse(fs.readFileSync(searchLogPath, 'utf8'));
            if (Array.isArray(parsed)) diskQueries = parsed.length;
        }
    } catch (_) {}

    let totalSelections = 0;
    let highConfidenceSelections = 0;
    try {
        const feedbackPath = path.join(dataDir, 'search_feedback_dataset.json');
        if (fs.existsSync(feedbackPath)) {
            const logs = JSON.parse(fs.readFileSync(feedbackPath, 'utf8'));
            if (Array.isArray(logs)) {
                totalSelections = logs.length;
                highConfidenceSelections = logs.filter(
                    l => l.confidence_level === 'VERY_HIGH' || l.confidence_level === 'HIGH' || l.is_copied
                ).length;
            }
        }
    } catch (_) {}

    return {
        recorded_searches: diskQueries + pendingSearchLogs.length,
        recorded_selections: totalSelections,
        high_confidence_selections: highConfidenceSelections,
        threshold: HIGH_CONFIDENCE_THRESHOLD
    };
}

function normalizeText(str) {
    return String(str || '')
        .toLowerCase()
        .replace(/[^a-z0-9\s]/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();
}

function loadPendidikanData() {
    if (isLoaded) return;
    try {
        const dataPath = path.join(__dirname, '../pendidikan_data/kode_pendidikan.json');
        if (!fs.existsSync(dataPath)) {
            console.error('[Pendidikan] kode_pendidikan.json not found at', dataPath);
            isLoaded = true;
            return;
        }
        rawData = JSON.parse(fs.readFileSync(dataPath, 'utf8'));
        sections = Array.isArray(rawData?.sections) ? rawData.sections : [];
        allItems = [];
        itemMap = new Map();

        for (const sec of sections) {
            const kodeBagian = sec.kode_bagian;
            const namaBidangStudi = sec.nama_bidang_studi;
            const tipeTabel = sec.tipe_tabel;

            if (tipeTabel === 'flat' && Array.isArray(sec.items)) {
                for (const item of sec.items) {
                    const id = `${kodeBagian}:${item.kode}:${item.nama_prodi}`;
                    const record = {
                        id,
                        kode: String(item.kode),
                        kode_bagian: kodeBagian,
                        nama_bidang_studi: namaBidangStudi,
                        tipe_tabel: tipeTabel,
                        nama_rumpun: null,
                        nama_jurusan: item.nama_prodi,
                        judul: item.nama_prodi,
                        kompetensi_keahlian: [],
                        search_judul: normalizeText(item.nama_prodi),
                        search_kompetensi: '',
                        search_rumpun: '',
                        search_bidang: normalizeText(namaBidangStudi)
                    };
                    allItems.push(record);
                    itemMap.set(id, record);
                }
            } else if (tipeTabel === 'hierarki' && Array.isArray(sec.rumpun)) {
                for (const r of sec.rumpun) {
                    const namaRumpun = r.nama_rumpun;
                    for (const j of (r.jurusan || [])) {
                        const prodiList = Array.isArray(j.kompetensi_keahlian)
                            ? j.kompetensi_keahlian
                            : (Array.isArray(j.nama_prodi) ? j.nama_prodi : []);
                        const id = `${kodeBagian}:${j.kode}:${j.nama_jurusan}`;
                        const record = {
                            id,
                            kode: String(j.kode),
                            kode_bagian: kodeBagian,
                            nama_bidang_studi: namaBidangStudi,
                            tipe_tabel: tipeTabel,
                            nama_rumpun: namaRumpun,
                            nama_jurusan: j.nama_jurusan,
                            judul: j.nama_jurusan,
                            kompetensi_keahlian: prodiList,
                            search_judul: normalizeText(j.nama_jurusan),
                            search_kompetensi: normalizeText(prodiList.join(' ')),
                            search_rumpun: normalizeText(namaRumpun),
                            search_bidang: normalizeText(namaBidangStudi)
                        };
                        allItems.push(record);
                        itemMap.set(id, record);
                    }
                }
                for (const k of (sec.khusus || [])) {
                    const id = `${kodeBagian}:${k.kode}:${k.nama}`;
                    const record = {
                        id,
                        kode: String(k.kode),
                        kode_bagian: kodeBagian,
                        nama_bidang_studi: namaBidangStudi,
                        tipe_tabel: tipeTabel,
                        nama_rumpun: 'Khusus',
                        nama_jurusan: k.nama,
                        judul: k.nama,
                        kompetensi_keahlian: [],
                        search_judul: normalizeText(k.nama),
                        search_kompetensi: '',
                        search_rumpun: 'khusus',
                        search_bidang: normalizeText(namaBidangStudi)
                    };
                    allItems.push(record);
                    itemMap.set(id, record);
                }
            }
        }
        isLoaded = true;
    } catch (err) {
        console.error('[Pendidikan] Error loading data:', err.message);
        isLoaded = true;
    }
}

/**
 * GET /api/pendidikan/stats
 */
router.get('/stats', (req, res) => {
    loadPendidikanData();
    const totalRumpun = sections.reduce((acc, s) => acc + (Array.isArray(s.rumpun) ? s.rumpun.length : 0), 0);
    res.json({
        total_items: allItems.length,
        total_sections: sections.length,
        total_rumpun: totalRumpun,
        search_stats: getSearchRecordingStats()
    });
});

/**
 * GET /api/pendidikan/sections
 */
router.get('/sections', (req, res) => {
    loadPendidikanData();
    const summary = sections.map(sec => {
        const itemsInSec = allItems.filter(i => i.kode_bagian === sec.kode_bagian);
        return {
            kode_bagian: sec.kode_bagian,
            nama_bidang_studi: sec.nama_bidang_studi,
            tipe_tabel: sec.tipe_tabel,
            total_items: itemsInSec.length,
            total_rumpun: Array.isArray(sec.rumpun) ? sec.rumpun.length : 0
        };
    });
    res.json(summary);
});

/**
 * GET /api/pendidikan/search
 * KBJI 2026-style multi-signal search algorithm adapted for Kode Pendidikan
 */
router.get('/search', (req, res) => {
    const startTime = process.hrtime.bigint();
    loadPendidikanData();

    const q = (req.query.q || '').trim();
    const section = (req.query.section || 'ALL').trim();
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 30));

    let scoredAll = [];
    if (!q) {
        scoredAll = allItems.map(item => ({ item, score: 1, matched_in: [] }));
    } else {
        const qNorm = normalizeText(q);
        const tokens = qNorm.split(' ').filter(Boolean);
        const isNumeric = /^\d+$/.test(q);

        for (const item of allItems) {
            let score = 0;
            const matchedIn = [];

            // 1. Code Matching
            if (isNumeric) {
                if (item.kode === q) {
                    score += 180;
                    matchedIn.push('kode_exact');
                } else if (item.kode.startsWith(q)) {
                    score += 90;
                    matchedIn.push('kode_prefix');
                } else if (item.kode.includes(q)) {
                    score += 40;
                    matchedIn.push('kode_partial');
                }
            }

            // 2. Title / Jurusan / Prodi Matching
            if (item.search_judul === qNorm) {
                score += 140;
                matchedIn.push('judul_exact');
            } else if (qNorm.length >= 2 && item.search_judul.includes(qNorm)) {
                score += 75;
                matchedIn.push('judul_phrase');
            }

            // 3. Kompetensi Keahlian / Nama Prodi list Matching
            if (item.search_kompetensi && qNorm.length >= 2 && item.search_kompetensi.includes(qNorm)) {
                score += 55;
                matchedIn.push('prodi_phrase');
            }

            // 4. Token-level scoring (exact word, prefix word, substring, rumpun, bidang studi)
            if (tokens.length > 0) {
                let titleTokenHits = 0;
                let compTokenHits = 0;
                let rumpunTokenHits = 0;
                const judulWords = item.search_judul.split(' ');
                const compWords = item.search_kompetensi ? item.search_kompetensi.split(' ') : [];

                for (const tok of tokens) {
                    if (judulWords.some(w => w === tok)) {
                        score += 32;
                        titleTokenHits++;
                    } else if (judulWords.some(w => w.startsWith(tok))) {
                        score += 22;
                        titleTokenHits++;
                    } else if (item.search_judul.includes(tok)) {
                        score += 14;
                        titleTokenHits++;
                    }

                    if (compWords.some(w => w === tok)) {
                        score += 24;
                        compTokenHits++;
                    } else if (compWords.some(w => w.startsWith(tok)) || (item.search_kompetensi && item.search_kompetensi.includes(tok))) {
                        score += 16;
                        compTokenHits++;
                    }

                    if (item.search_rumpun && item.search_rumpun.includes(tok)) {
                        score += 10;
                        rumpunTokenHits++;
                    } else if (item.search_bidang && item.search_bidang.includes(tok)) {
                        score += 6;
                    }
                }

                if (titleTokenHits === tokens.length) {
                    score += 45;
                    matchedIn.push('all_tokens_judul');
                } else if ((titleTokenHits + compTokenHits) >= tokens.length) {
                    score += 25;
                    matchedIn.push('all_tokens_combined');
                } else if (rumpunTokenHits > 0 && score === 0) {
                    score += 8;
                    matchedIn.push('rumpun');
                }
            }

            if (score > 0) {
                scoredAll.push({ item, score, matched_in: matchedIn });
            }
        }

        scoredAll.sort((a, b) => b.score - a.score || a.item.kode.localeCompare(b.item.kode));
    }

    // Hitung saran bidang studi (kategori) dari SEMUA hasil yang cocok lintas A-F
    const sectionCounts = new Map();
    for (const s of scoredAll) {
        const key = s.item.kode_bagian;
        const prev = sectionCounts.get(key) || {
            kode_bagian: key,
            nama_bidang_studi: s.item.nama_bidang_studi,
            count: 0
        };
        prev.count += 1;
        sectionCounts.set(key, prev);
    }
    const suggestedSections = Array.from(sectionCounts.values())
        .sort((a, b) => b.count - a.count);

    // Baru filter berdasarkan section yang dipilih user
    const scored = (section && section !== 'ALL')
        ? scoredAll.filter(s => s.item.kode_bagian === section)
        : scoredAll;

    const total = scored.length;
    const totalPages = Math.max(1, Math.ceil(total / limit));
    const offset = (page - 1) * limit;
    const paged = scored.slice(offset, offset + limit).map(s => ({
        id: s.item.id,
        kode: s.item.kode,
        kode_bagian: s.item.kode_bagian,
        nama_bidang_studi: s.item.nama_bidang_studi,
        tipe_tabel: s.item.tipe_tabel,
        nama_rumpun: s.item.nama_rumpun,
        nama_jurusan: s.item.nama_jurusan,
        kompetensi_keahlian: s.item.kompetensi_keahlian,
        score: s.score,
        matched_in: s.matched_in
    }));

    const endTime = process.hrtime.bigint();
    const timeMs = Number(endTime - startTime) / 1e6;

    // Buffer query telemetry for Pendidikan search history (persis skema KBJI 2026)
    if (q && q.length >= 2 && page === 1) {
        queueSearchLog({
            query: q,
            section,
            total_results: total,
            top_code: paged[0]?.kode || null,
            top_title: paged[0]?.nama_jurusan || null,
            top_section: paged[0]?.kode_bagian || null,
            timestamp: new Date().toISOString()
        });
    }

    res.json({
        total,
        execution_time_ms: Number(timeMs.toFixed(2)),
        page,
        limit,
        totalPages,
        suggested_sections: suggestedSections,
        items: paged
    });
});

/**
 * POST /api/pendidikan/log-selection
 * Rekam pilihan hasil pencarian user (skema sama persis dengan KBJI 2026)
 */
router.post('/log-selection', (req, res) => {
    try {
        const {
            query,
            selected_kode,
            selected_judul,
            selected_section,
            dwell_time_ms,
            is_copied,
            confidence_level
        } = req.body || {};

        if (!selected_kode) {
            return res.status(400).json({ error: 'selected_kode wajib diisi' });
        }

        const dataDir = path.join(__dirname, '../pendidikan_data');
        if (!fs.existsSync(dataDir)) {
            fs.mkdirSync(dataDir, { recursive: true });
        }
        const feedbackPath = path.join(dataDir, 'search_feedback_dataset.json');
        let logs = [];
        if (fs.existsSync(feedbackPath)) {
            try {
                logs = JSON.parse(fs.readFileSync(feedbackPath, 'utf8'));
                if (!Array.isArray(logs)) logs = [];
            } catch (_) { logs = []; }
        }

        const newEntry = {
            query: String(query || '').trim(),
            selected_kode: String(selected_kode),
            selected_judul: String(selected_judul || ''),
            selected_section: String(selected_section || ''),
            dwell_time_ms: Number(dwell_time_ms) || 0,
            is_copied: Boolean(is_copied),
            confidence_level: confidence_level || (is_copied ? 'VERY_HIGH' : 'NORMAL'),
            timestamp: new Date().toISOString()
        };

        logs.push(newEntry);
        if (logs.length > 5000) logs = logs.slice(-5000);
        fs.writeFileSync(feedbackPath, JSON.stringify(logs, null, 2), 'utf8');

        res.json({ status: 'recorded', total_selections: logs.length });
    } catch (err) {
        res.status(500).json({ error: 'Gagal merekam pilihan pendidikan' });
    }
});

module.exports = router;
