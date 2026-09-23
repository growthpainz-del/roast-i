// Show-night runbook data + the printable one-page PDF builder.
// Content mirrors the verified show-night flow (fan submit → ear-verify →
// roast pan → OPEN ROOM → co-listen → wrap-up).

import { jsPDF } from 'jspdf';

export const SHOW_NIGHT_SECTIONS = [
  {
    id: 'fans',
    title: 'BEFORE THE SHOW — FANS SUBMIT',
    items: [
      { id: 'fan-submit', text: "Fan goes to LiveSubmit — TikTok handle + track upload (+ lyrics if they have them)" },
      { id: 'fan-scan', text: "Their browser scans the song" },
      { id: 'fan-ear', text: "Fan completes the quick ear-verify check" },
      { id: 'fan-queue', text: "Track is now in the roast pan, waiting for the show" },
    ],
  },
  {
    id: 'show',
    title: 'DURING THE SHOW — YOU RUN IT',
    items: [
      { id: 'live', text: "Go live on TikTok with your Frenzy stream agent in the chat" },
      { id: 'pull', text: "Frenzy pulls the next ear-verified track from the queue" },
      { id: 'openroom', text: "Co-Listen → OPEN ROOM on that track (song, lyrics, lock map auto-loaded)" },
      { id: 'join', text: "Fan checks status on LiveSubmit → taps JOIN THE ROOM" },
      { id: 'play', text: "Press PLAY — spectrogram moves, room Frenzy comments every ~15-20s, everyone hears the same clips" },
      { id: 'end', text: "Song ends — she gives the wrap-up, and the roast link appears in the fan's status" },
    ],
  },
  {
    id: 'remember',
    title: 'REMEMBER — TWO FRENZYS',
    items: [
      { id: 'stream-frenzy', text: "Stream Frenzy = your ElevenLabs agent: live conversation, runs the queue" },
      { id: 'room-frenzy', text: "Room Frenzy = ROAST-I itself: reacts to the song as it plays, using the scan and lyrics" },
      { id: 'mute', text: "If both talk at once — mute FRENZY VOICE in the room" },
    ],
  },
  {
    id: 'own',
    title: 'YOUR OWN TRACKS — SKIP THE QUEUE',
    items: [
      { id: 'own-room', text: "Co-Listen → ROOM FOR MY OWN TRACK, link your intent" },
    ],
  },
  {
    id: 'preflight',
    title: 'PRE-FLIGHT — BEFORE THIS WORKS FOR REAL',
    items: [
      { id: 'publish', text: "Publish ROAST-I — today's changes are only in the preview" },
      { id: 'agent', text: "Update the ElevenLabs agent — roast tool sends submission_id + paste in the prompt rules" },
      { id: 'test', text: "Full test once: submit a track → OPEN ROOM → join from a second device → play it through" },
    ],
  },
];

// One-page printable PDF. checkedIds carries the in-app tick state so a
// printout mid-show matches what's already done on screen.
export function buildShowNightChecklistPdf(checkedIds = []) {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();
  const M = 48;
  const TEXT_X = M + 20;
  let y = M;

  doc.setFont('courier', 'bold');
  doc.setFontSize(15);
  doc.setTextColor(20, 20, 20);
  doc.text('ROAST-I — SHOW NIGHT CHECKLIST', M, y);
  y += 16;
  doc.setFont('courier', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(120, 120, 120);
  doc.text('Keep this open while streaming. savage-roast-now.base44.app', M, y);
  y += 22;

  SHOW_NIGHT_SECTIONS.forEach((section) => {
    if (y > pageH - 70) { doc.addPage(); y = M; }
    doc.setFont('courier', 'bold');
    doc.setFontSize(10.5);
    doc.setTextColor(0, 110, 0);
    doc.text(section.title, M, y);
    y += 15;
    doc.setFont('courier', 'normal');
    doc.setFontSize(9.5);
    section.items.forEach((item) => {
      const done = checkedIds.includes(item.id);
      const lines = doc.splitTextToSize(item.text, pageW - TEXT_X - M);
      if (y > pageH - 50) { doc.addPage(); y = M; }
      doc.setDrawColor(110, 110, 110);
      doc.setLineWidth(0.8);
      doc.rect(M, y - 8, 11, 11);
      if (done) {
        doc.setFillColor(0, 110, 0);
        doc.rect(M + 2.5, y - 5.5, 6, 6, 'F');
      }
      doc.setTextColor(done ? 160 : 35, done ? 160 : 35, done ? 160 : 35);
      doc.text(lines, TEXT_X, y);
      y += lines.length * 11 + 5;
    });
    y += 10;
  });

  return doc;
}