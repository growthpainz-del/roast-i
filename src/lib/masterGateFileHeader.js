// Master Gate — file-header parsing, pre-decode.
//
// Reads format, sample rate, bit depth and channel count from the file's OWN
// header (WAV fmt chunk, FLAC STREAMINFO, MP3 frame header) because
// decodeAudioData turns everything into 32-bit float and that information is
// lost after decoding. Unknown fields come back null; the caller fills them
// from the decoded buffer.

const LOSSY_FORMATS = new Set(['mp3', 'm4a', 'aac', 'ogg', 'oga', 'opus', 'wma']);

function tag(view, offset) {
  return String.fromCharCode(
    view.getUint8(offset),
    view.getUint8(offset + 1),
    view.getUint8(offset + 2),
    view.getUint8(offset + 3)
  );
}

function parseWav(view) {
  if (view.byteLength < 44) return null;
  // 'RIFF' .... 'WAVE'
  if (tag(view, 0) !== 'RIFF' || tag(view, 8) !== 'WAVE') return null;
  const out = { format: 'wav', lossy: false, sample_rate: null, bit_depth: null, channels: null, duration_sec: null };
  let o = 12;
  let guard = 0;
  while (o + 8 <= view.byteLength && guard++ < 128) {
    const id = tag(view, o);
    const size = view.getUint32(o + 4, true);
    if (id === 'fmt ') {
      out.channels = view.getUint16(o + 10, true);
      out.sample_rate = view.getUint32(o + 12, true);
      out.bit_depth = view.getUint16(o + 22, true);
    } else if (id === 'data') {
      if (out.sample_rate && out.channels && out.bit_depth) {
        out.duration_sec = size / (out.sample_rate * out.channels * (out.bit_depth / 8));
      }
    }
    o += 8 + size + (size % 2);
  }
  return out.sample_rate ? out : null;
}

function parseFlac(view) {
  if (view.byteLength < 42 || tag(view, 0) !== 'fLaC') return null;
  // First metadata block must be STREAMINFO (type 0).
  if ((view.getUint8(4) & 0x7f) !== 0) return null;
  const len = (view.getUint8(5) << 16) | (view.getUint8(6) << 8) | view.getUint8(7);
  if (len < 18) return null;
  const d = 8; // STREAMINFO data start
  // Packed 8 bytes at data offset +10: [20-bit sample rate][3-bit ch-1][5-bit bps-1][36-bit total samples]
  let acc = 0;
  for (let i = 0; i < 8; i++) acc = acc * 256 + view.getUint8(d + 10 + i);
  const sample_rate = Math.floor(acc / 2 ** 44);
  const channels = ((acc >> 41) & 7) + 1;
  const bit_depth = ((acc >> 36) & 31) + 1;
  const total_samples = acc % 2 ** 36;
  return {
    format: 'flac',
    lossy: false,
    sample_rate,
    bit_depth,
    channels,
    duration_sec: sample_rate ? total_samples / sample_rate : null,
  };
}

// MPEG version bits → sample-rate table rows. Key 3 = MPEG1, 2 = MPEG2, 0 = MPEG2.5.
const MP3_SR = { 3: [44100, 48000, 32000], 2: [22050, 24000, 16000], 0: [11025, 12000, 8000] };
const MP3_BR_V1_L3 = [0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320, 0];
const MP3_BR_V2_L3 = [0, 8, 16, 24, 32, 40, 48, 56, 64, 80, 96, 112, 128, 144, 160, 0];

function parseMp3(view) {
  const n = Math.min(view.byteLength, 65536);
  for (let i = 0; i + 4 <= n; i++) {
    if (view.getUint8(i) !== 0xff || (view.getUint8(i + 1) & 0xe0) !== 0xe0) continue;
    const b1 = view.getUint8(i + 1);
    const b2 = view.getUint8(i + 2);
    const verBits = (b1 >> 3) & 3;
    const layerBits = (b1 >> 1) & 3;
    const brIdx = (b2 >> 4) & 15;
    const srIdx = (b2 >> 2) & 3;
    // valid frame: version reserved / layer != III / invalid bitrate or samplerate index → keep searching
    if (verBits === 1 || layerBits !== 1 || brIdx === 0 || brIdx === 15 || srIdx === 3) continue;
    const sample_rate = MP3_SR[verBits][srIdx];
    const kbps = (verBits === 3 ? MP3_BR_V1_L3 : MP3_BR_V2_L3)[brIdx];
    const channels = ((b2 >> 6) & 3) === 3 ? 1 : 2;
    // CBR duration estimate from file size; refine with the decoded duration at the caller.
    const duration_sec = kbps ? (view.byteLength * 8) / (kbps * 1000) : null;
    return { format: 'mp3', lossy: true, sample_rate, bit_depth: null, channels, duration_sec };
  }
  return null;
}

function extOf(name) {
  const m = /\.([a-z0-9]+)$/i.exec(name || '');
  return m ? m[1].toLowerCase() : '';
}

export function parseAudioFileHeader(arrayBuffer, fileName) {
  const fallback = (format) => ({
    format, lossy: LOSSY_FORMATS.has(format), sample_rate: null, bit_depth: null, channels: null, duration_sec: null,
  });
  try {
    const view = new DataView(arrayBuffer);
    const parsed = parseWav(view) || parseFlac(view) || parseMp3(view);
    if (parsed) return parsed;
    if (view.byteLength > 12 && tag(view, 4) === 'ftyp') {
      const brand = tag(view, 8).trim().toLowerCase();
      if (brand.startsWith('m4') || brand.startsWith('mp4') || brand === 'm4a ') return fallback('m4a');
    }
    if (view.byteLength > 4 && tag(view, 0) === 'OggS') return fallback('ogg');
  } catch (_) {
    // fall through to the extension guess
  }
  const ext = extOf(fileName);
  if (['wav', 'flac', 'mp3', 'm4a', 'aac', 'ogg', 'oga', 'opus'].includes(ext)) return fallback(ext);
  return fallback('wav');
}