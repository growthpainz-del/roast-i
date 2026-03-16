import React, { useState } from 'react';
import { BookOpen } from 'lucide-react';
import { jsPDF } from 'jspdf';

export default function CreativeBibleExport({ state }) {
  const [loading, setLoading] = useState(false);

  const generate = () => {
    setLoading(true);
    try {
      const doc = new jsPDF({ unit: 'mm', format: 'a4' });
      const W = doc.internal.pageSize.getWidth();
      let y = 0;

      const newPage = () => { doc.addPage(); y = 20; };
      const checkY = (needed = 10) => { if (y + needed > 270) newPage(); };

      // ── HEADER BLOCK ──────────────────────────────────────────────
      doc.setFillColor(10, 10, 10);
      doc.rect(0, 0, W, 40, 'F');
      doc.setTextColor(0, 255, 0);
      doc.setFont('courier', 'bold');
      doc.setFontSize(18);
      doc.text('CREATIVE BIBLE', W / 2, 16, { align: 'center' });
      doc.setFontSize(10);
      doc.setTextColor(180, 180, 180);
      doc.text(state.project_name || 'Untitled Project', W / 2, 24, { align: 'center' });
      doc.setFontSize(8);
      doc.setTextColor(100, 100, 100);
      doc.text(`Generated: ${new Date().toLocaleDateString('en-CA')}  ·  BPM: ${state.bpm}  ·  ${state.sub_genre}`, W / 2, 31, { align: 'center' });

      // thin green rule
      doc.setDrawColor(0, 200, 0);
      doc.setLineWidth(0.3);
      doc.line(15, 37, W - 15, 37);

      y = 48;

      // ── SECTION HELPER ────────────────────────────────────────────
      const sectionHeader = (title) => {
        checkY(12);
        doc.setFillColor(20, 20, 20);
        doc.rect(15, y - 5, W - 30, 9, 'F');
        doc.setTextColor(0, 220, 0);
        doc.setFont('courier', 'bold');
        doc.setFontSize(9);
        doc.text(`[ ${title} ]`, 18, y);
        y += 8;
        doc.setDrawColor(0, 150, 0);
        doc.setLineWidth(0.2);
        doc.line(15, y - 2, W - 15, y - 2);
        y += 3;
      };

      const bodyText = (text, indent = 18, maxW = W - 36) => {
        doc.setFont('courier', 'normal');
        doc.setFontSize(8);
        doc.setTextColor(220, 220, 220);
        const lines = doc.splitTextToSize(text, maxW);
        lines.forEach(line => {
          checkY(5);
          doc.text(line, indent, y);
          y += 5;
        });
      };

      const label = (txt) => {
        doc.setFont('courier', 'bold');
        doc.setFontSize(7.5);
        doc.setTextColor(160, 160, 160);
        checkY(5);
        doc.text(txt, 18, y);
        y += 4.5;
      };

      // ── 1. GLOBAL SETTINGS ────────────────────────────────────────
      sectionHeader('I. GLOBAL SETTINGS');
      const settings = [
        ['Project', state.project_name],
        ['BPM', String(state.bpm)],
        ['Sub-Genre', state.sub_genre],
        ['Mood / Vibe', state.mood],
        ['Vocal Persona', state.vocal_persona],
      ];
      settings.forEach(([k, v]) => {
        checkY(6);
        doc.setFont('courier', 'bold');
        doc.setFontSize(7.5);
        doc.setTextColor(120, 200, 120);
        doc.text(`${k}:`, 18, y);
        doc.setFont('courier', 'normal');
        doc.setTextColor(220, 220, 220);
        const lines = doc.splitTextToSize(v || '—', W - 65);
        doc.text(lines[0], 52, y);
        y += 5.5;
        if (lines.length > 1) {
          lines.slice(1).forEach(l => { checkY(5); doc.text(l, 52, y); y += 5; });
        }
      });
      y += 4;

      // ── 2. PHONETIC DNA ───────────────────────────────────────────
      sectionHeader('II. PHONETIC DNA');

      label('BRAND TAG');
      bodyText(state.phonetic?.brand_tag || '—');
      y += 2;

      label('STACCATO LOCKS');
      (state.phonetic?.staccato_locks || []).forEach((lock, i) => {
        checkY(5);
        doc.setFont('courier', 'normal');
        doc.setFontSize(8);
        doc.setTextColor(200, 255, 100);
        doc.text(`• ${lock}`, 22, y);
        y += 5;
      });
      y += 2;

      label('VOWEL SPELL MAP');
      Object.entries(state.phonetic?.vowel_spells || {}).forEach(([std, spell]) => {
        checkY(5);
        doc.setFont('courier', 'normal');
        doc.setFontSize(8);
        doc.setTextColor(180, 180, 180);
        doc.text(std, 22, y);
        doc.setTextColor(100, 100, 100);
        doc.text('→', 70, y);
        doc.setTextColor(200, 255, 100);
        doc.setFont('courier', 'bold');
        doc.text(spell, 78, y);
        y += 5;
      });
      y += 2;

      label('HOOK EXTENSION');
      bodyText(`"${state.phonetic?.hook_extension || '—'}"`);
      y += 4;

      // ── 3. ARRANGEMENT ARCHITECTURE ──────────────────────────────
      sectionHeader('III. ARRANGEMENT ARCHITECTURE');
      (state.sections || []).forEach((s, i) => {
        checkY(20);
        doc.setFillColor(25, 35, 25);
        doc.rect(15, y - 4, W - 30, 18, 'F');

        doc.setFont('courier', 'bold');
        doc.setFontSize(8.5);
        doc.setTextColor(0, 220, 0);
        doc.text(`${i + 1}. ${s.label?.toUpperCase()} [${s.type?.toUpperCase()}]`, 18, y);
        y += 5;

        doc.setFont('courier', 'normal');
        doc.setFontSize(7.5);
        doc.setTextColor(180, 180, 180);
        doc.text(`Energy: ${s.energy}`, 22, y);
        y += 4.5;
        const vocalLines = doc.splitTextToSize(`Vocal: ${s.vocal_style}`, W - 44);
        vocalLines.forEach(l => { checkY(4.5); doc.text(l, 22, y); y += 4.5; });
        if ((s.production || []).length > 0) {
          const prodText = `Production: ${s.production.join(' · ')}`;
          const prodLines = doc.splitTextToSize(prodText, W - 44);
          doc.setTextColor(120, 120, 120);
          prodLines.forEach(l => { checkY(4.5); doc.text(l, 22, y); y += 4.5; });
        }
        y += 3;
      });

      // ── 4. LYRICS VAULT ───────────────────────────────────────────
      if (state.lyrics?.trim()) {
        sectionHeader('IV. LYRICS VAULT');
        const lyricLines = (state.lyrics || '').split('\n');
        lyricLines.forEach(line => {
          checkY(5.5);
          if (!line.trim()) { y += 2.5; return; }
          doc.setFont('courier', 'normal');
          doc.setFontSize(8.5);
          doc.setTextColor(240, 240, 240);
          const wrapped = doc.splitTextToSize(line, W - 36);
          wrapped.forEach(l => { checkY(5.5); doc.text(l, 18, y); y += 5.5; });
        });
        y += 4;
      }

      // ── FOOTER on every page ──────────────────────────────────────
      const totalPages = doc.internal.getNumberOfPages();
      for (let p = 1; p <= totalPages; p++) {
        doc.setPage(p);
        doc.setDrawColor(0, 100, 0);
        doc.setLineWidth(0.2);
        doc.line(15, 285, W - 15, 285);
        doc.setFont('courier', 'normal');
        doc.setFontSize(7);
        doc.setTextColor(60, 100, 60);
        doc.text(`R'kZ Collective — ${state.project_name} — CREATIVE BIBLE`, 15, 290);
        doc.text(`${p} / ${totalPages}`, W - 15, 290, { align: 'right' });
      }

      doc.save(`${(state.project_name || 'creative-bible').replace(/[^a-z0-9]/gi, '_')}_CreativeBible.pdf`);
    } finally {
      setLoading(false);
    }
  };

  return (
    <button
      onClick={generate}
      disabled={loading}
      className="w-full flex items-center justify-center gap-2 py-2.5 bg-transparent border border-[#00ff00]/30 text-[#00ff00]/70 font-mono text-xs rounded hover:bg-[#00ff00]/10 hover:text-[#00ff00] transition-all disabled:opacity-50"
    >
      <BookOpen className="w-3.5 h-3.5" />
      {loading ? 'GENERATING PDF…' : 'EXPORT CREATIVE BIBLE (PDF)'}
    </button>
  );
}