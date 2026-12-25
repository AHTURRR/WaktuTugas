import { Platform } from 'react-native';
import { WeeklyWrappedStats, WrappedThemeId } from '../planner/weeklyWrapped';

interface Palette {
  bg: string;
  accentShape: string;
  cardBg: string;
  ink: string;
  inkSub: string;
  badgeBg: string;
  badgeFg: string;
  statBg: string;
}

const PALETTES: Record<WrappedThemeId, Palette> = {
  cobalt: {
    bg: '#3B49FF',
    accentShape: '#FFD426',
    cardBg: '#131229',
    ink: '#FFFFFF',
    inkSub: 'rgba(255,255,255,0.82)',
    badgeBg: '#FFD426',
    badgeFg: '#131229',
    statBg: 'rgba(19,18,41,0.34)',
  },
  midnight: {
    bg: '#131229',
    accentShape: '#3B49FF',
    cardBg: '#222044',
    ink: '#FFFFFF',
    inkSub: 'rgba(255,255,255,0.78)',
    badgeBg: '#FFD426',
    badgeFg: '#131229',
    statBg: 'rgba(59,73,255,0.28)',
  },
  butter: {
    bg: '#FFD426',
    accentShape: '#3B49FF',
    cardBg: '#131229',
    ink: '#131229',
    inkSub: 'rgba(19,18,41,0.78)',
    badgeBg: '#131229',
    badgeFg: '#FFD426',
    statBg: 'rgba(255,255,255,0.68)',
  },
};

function drawRoundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function loadImageCrossOrigin(url: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    if (typeof Image === 'undefined') {
      resolve(null);
      return;
    }
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = url;
  });
}

function wrapLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number,
): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];
  const lines: string[] = [];
  let current = words[0];
  for (let i = 1; i < words.length; i++) {
    const candidate = `${current} ${words[i]}`;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      lines.push(current);
      current = words[i];
      if (lines.length === maxLines - 1) {
        const rest = words.slice(i).join(' ');
        current =
          ctx.measureText(rest).width <= maxWidth
            ? rest
            : `${rest.slice(0, 42).trimEnd()}…`;
        break;
      }
    }
  }
  lines.push(current);
  return lines.slice(0, maxLines);
}

async function renderWrappedCanvas(
  ctx: CanvasRenderingContext2D,
  options: {
    stats: WeeklyWrappedStats;
    theme: WrappedThemeId;
    photoUrls?: readonly string[];
  },
  includePhotos: boolean,
): Promise<void> {
  const W = 1080;
  const H = 1920;
  const p = PALETTES[options.theme];
  const { stats } = options;

  // Solid base background
  ctx.fillStyle = p.bg;
  ctx.fillRect(0, 0, W, H);

  // Clean geometric accent shapes (no strokes, no blur)
  ctx.fillStyle = p.accentShape;
  ctx.globalAlpha = 0.22;
  drawRoundRect(ctx, W - 360, -100, 460, 460, 140);
  ctx.fill();
  drawRoundRect(ctx, -140, H - 420, 440, 440, 140);
  ctx.fill();
  ctx.globalAlpha = 1;

  // Top Pill Badge
  ctx.fillStyle = p.badgeBg;
  drawRoundRect(ctx, 84, 140, 410, 68, 34);
  ctx.fill();
  ctx.fillStyle = p.badgeFg;
  ctx.font = '800 28px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText('WAKTUTUGAS WRAPPED', 120, 184);

  // Date range & user
  ctx.fillStyle = p.inkSub;
  ctx.font = '600 32px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText(`${stats.userName} · ${stats.rangeLabel}`, 84, 272, W - 168);

  // Main Hero Metric
  ctx.fillStyle = p.inkSub;
  ctx.font = '700 30px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText('TOTAL FOKUS MINGGU INI', 84, 410);

  ctx.fillStyle = p.ink;
  ctx.font = '800 132px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText(stats.focusDurationLabel, 84, 556, W - 168);

  // Persona Card
  ctx.fillStyle = p.cardBg;
  drawRoundRect(ctx, 84, 628, W - 168, 224, 40);
  ctx.fill();

  ctx.fillStyle = '#FFD426';
  ctx.font = '800 44px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText(stats.personaTitle, 132, 706, W - 264);

  ctx.fillStyle = 'rgba(255,255,255,0.86)';
  ctx.font = '500 30px "Plus Jakarta Sans", system-ui, sans-serif';
  const taglineLines = wrapLines(ctx, stats.personaTagline, W - 264, 2);
  taglineLines.forEach((line, i) => {
    ctx.fillText(line, 132, 764 + i * 40, W - 264);
  });

  // 3 KPI Tiles
  const tileW = (W - 168 - 40) / 3;
  const kpis = [
    { val: String(stats.completedSessions), label: 'Sesi selesai' },
    { val: `${stats.activeDays}/7`, label: 'Hari aktif' },
    { val: String(stats.completedTasks), label: 'Tugas tuntas' },
  ];

  kpis.forEach((k, idx) => {
    const tx = 84 + idx * (tileW + 20);
    ctx.fillStyle = p.statBg;
    drawRoundRect(ctx, tx, 900, tileW, 210, 34);
    ctx.fill();

    ctx.fillStyle = p.ink;
    ctx.font = '800 68px "IBM Plex Mono", monospace';
    ctx.fillText(k.val, tx + 34, 1002, tileW - 68);

    ctx.fillStyle = p.inkSub;
    ctx.font = '600 26px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillText(k.label, tx + 34, 1064, tileW - 68);
  });

  // Top Course pill if present
  if (stats.topCourse) {
    ctx.fillStyle = p.statBg;
    drawRoundRect(ctx, 84, 1152, W - 168, 108, 28);
    ctx.fill();
    ctx.fillStyle = p.inkSub;
    ctx.font = '600 24px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillText('MATA KULIAH UTAMA', 124, 1196);
    ctx.fillStyle = p.ink;
    ctx.font = '800 34px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillText(stats.topCourse, 124, 1238, W - 248);
  }

  // Optional mini documentation photo collage (up to 3 photos)
  if (includePhotos) {
    const urls = (options.photoUrls ?? []).filter(Boolean).slice(0, 3);
    if (urls.length > 0) {
      const loaded = (await Promise.all(urls.map(loadImageCrossOrigin))).filter(
        (img): img is HTMLImageElement => img !== null,
      );
      if (loaded.length > 0) {
        const thumbSize = 276;
        const gap = 24;
        const startY = stats.topCourse ? 1316 : 1196;
        loaded.forEach((img, i) => {
          const x = 84 + i * (thumbSize + gap);
          ctx.save();
          drawRoundRect(ctx, x, startY, thumbSize, thumbSize, 30);
          ctx.clip();
          const scale = Math.max(thumbSize / img.width, thumbSize / img.height);
          const dw = img.width * scale;
          const dh = img.height * scale;
          ctx.drawImage(
            img,
            x + (thumbSize - dw) / 2,
            startY + (thumbSize - dh) / 2,
            dw,
            dh,
          );
          ctx.restore();
        });
      }
    }
  }

  // Footer Watermark
  ctx.fillStyle = p.ink;
  ctx.font = '800 36px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText('WaktuTugas', 84, H - 120);

  ctx.fillStyle = p.inkSub;
  ctx.font = '600 28px "IBM Plex Mono", monospace';
  ctx.fillText('waktutugas.vercel.app', 84, H - 74);
}

/**
 * Generates and downloads a crisp 1080x1920 (9:16 IG Story / WA Status) PNG
 * directly in the browser without external libraries.
 */
export async function downloadWrappedStoryPngWeb(options: {
  stats: WeeklyWrappedStats;
  theme: WrappedThemeId;
  photoUrls?: readonly string[];
}): Promise<boolean> {
  if (Platform.OS !== 'web' || typeof document === 'undefined') {
    return false;
  }

  const W = 1080;
  const H = 1920;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return false;

  await renderWrappedCanvas(ctx, options, true);

  let dataUrl: string;
  try {
    dataUrl = canvas.toDataURL('image/png');
  } catch {
    // Cross-origin image tainted canvas — safely redraw without photos
    ctx.clearRect(0, 0, W, H);
    await renderWrappedCanvas(ctx, options, false);
    dataUrl = canvas.toDataURL('image/png');
  }

  const a = document.createElement('a');
  a.href = dataUrl;
  a.download = `waktutugas-wrapped-${new Date().toISOString().slice(0, 10)}.png`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  return true;
}
