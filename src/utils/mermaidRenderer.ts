import type { AppTheme } from '../types';
import { copyTextToClipboard } from './shareLink';

type MermaidThemeInput = AppTheme | 'light' | 'dark';

interface MermaidPalette {
  mermaidTheme: 'base' | 'dark' | 'default' | 'neutral';
  themeVariables: Record<string, string | boolean>;
}

const FONT_STACK = "'Vazirmatn', 'Plus Jakarta Sans', system-ui, -apple-system, sans-serif";

function getMermaidPalette(theme: MermaidThemeInput): MermaidPalette {
  switch (theme) {
    case 'dark':
      return {
        mermaidTheme: 'base',
        themeVariables: {
          darkMode: true,
          fontFamily: FONT_STACK,
          fontSize: '14px',
          background: '#18181b',
          primaryColor: '#27272a',
          primaryTextColor: '#f4f4f5',
          primaryBorderColor: '#f59e0b',
          lineColor: '#a1a1aa',
          secondaryColor: '#24242a',
          tertiaryColor: '#1f1f23',
          clusterBkg: '#1c1c20',
          clusterBorder: '#3f3f46',
          edgeLabelBackground: '#18181b',
          nodeTextColor: '#f4f4f5',
        },
      };
    case 'nord':
      return {
        mermaidTheme: 'base',
        themeVariables: {
          darkMode: true,
          fontFamily: FONT_STACK,
          fontSize: '14px',
          background: '#2e3440',
          primaryColor: '#3b4252',
          primaryTextColor: '#eceff4',
          primaryBorderColor: '#88c0d0',
          lineColor: '#d8dee9',
          secondaryColor: '#434c5e',
          tertiaryColor: '#2e3440',
          clusterBkg: '#272c37',
          clusterBorder: '#4c566a',
          edgeLabelBackground: '#2e3440',
          nodeTextColor: '#eceff4',
        },
      };
    case 'cyber':
      return {
        mermaidTheme: 'base',
        themeVariables: {
          darkMode: true,
          fontFamily: FONT_STACK,
          fontSize: '14px',
          background: '#101720',
          primaryColor: '#192433',
          primaryTextColor: '#e2f8f5',
          primaryBorderColor: '#00ffcc',
          lineColor: '#70b0d0',
          secondaryColor: '#15202e',
          tertiaryColor: '#0f1621',
          clusterBkg: '#0d131c',
          clusterBorder: '#243447',
          edgeLabelBackground: '#101720',
          nodeTextColor: '#e2f8f5',
        },
      };
    case 'sepia':
      return {
        mermaidTheme: 'base',
        themeVariables: {
          darkMode: false,
          fontFamily: FONT_STACK,
          fontSize: '14px',
          background: '#fbf6ec',
          primaryColor: '#f4ecdc',
          primaryTextColor: '#433422',
          primaryBorderColor: '#b45309',
          lineColor: '#785a3a',
          secondaryColor: '#ece1cc',
          tertiaryColor: '#f9f2e4',
          clusterBkg: '#f4ecdc',
          clusterBorder: '#c9b694',
          edgeLabelBackground: '#fbf6ec',
          nodeTextColor: '#433422',
        },
      };
    case 'editorial':
      return {
        mermaidTheme: 'base',
        themeVariables: {
          darkMode: false,
          fontFamily: FONT_STACK,
          fontSize: '14px',
          background: '#fffafc',
          primaryColor: '#fdf2f8',
          primaryTextColor: '#1f1418',
          primaryBorderColor: '#db2777',
          lineColor: '#9d174d',
          secondaryColor: '#fce7f3',
          tertiaryColor: '#ffffff',
          clusterBkg: '#fff5f9',
          clusterBorder: '#f472b6',
          edgeLabelBackground: '#fffafc',
          nodeTextColor: '#1f1418',
        },
      };
    case 'academic':
      return {
        mermaidTheme: 'base',
        themeVariables: {
          darkMode: false,
          fontFamily: FONT_STACK,
          fontSize: '14px',
          background: '#ffffff',
          primaryColor: '#e0f2fe',
          primaryTextColor: '#0f172a',
          primaryBorderColor: '#0284c7',
          lineColor: '#0369a1',
          secondaryColor: '#f0f9ff',
          tertiaryColor: '#f8fafc',
          clusterBkg: '#f8fbff',
          clusterBorder: '#7dd3fc',
          edgeLabelBackground: '#ffffff',
          nodeTextColor: '#0f172a',
        },
      };
    case 'light':
    default:
      return {
        mermaidTheme: 'base',
        themeVariables: {
          darkMode: false,
          fontFamily: FONT_STACK,
          fontSize: '14px',
          background: '#ffffff',
          primaryColor: '#fef3c7',
          primaryTextColor: '#0f172a',
          primaryBorderColor: '#d97706',
          lineColor: '#475569',
          secondaryColor: '#f1f5f9',
          tertiaryColor: '#f8fafc',
          clusterBkg: '#f8fafc',
          clusterBorder: '#cbd5e1',
          edgeLabelBackground: '#ffffff',
          nodeTextColor: '#0f172a',
        },
      };
  }
}

let mermaidModulePromise: Promise<typeof import('mermaid').default> | null = null;
let renderQueue: Promise<void> = Promise.resolve();
let renderSeq = 0;
let lastInitializedTheme: MermaidThemeInput | null = null;
const svgCache = new Map<string, string>();
const MAX_CACHE_SIZE = 80;

async function getMermaid() {
  if (!mermaidModulePromise) {
    mermaidModulePromise = import('mermaid').then((m) => m.default);
  }
  return mermaidModulePromise;
}

function cacheSvg(key: string, svg: string) {
  if (svgCache.size >= MAX_CACHE_SIZE) {
    const oldestKey = svgCache.keys().next().value;
    if (oldestKey) svgCache.delete(oldestKey);
  }
  svgCache.set(key, svg);
}

function cleanupOrphanedMermaidErrorNodes(id: string) {
  if (typeof document === 'undefined') return;
  const orphan = document.getElementById(`d${id}`) || document.getElementById(id);
  if (orphan && orphan.parentElement === document.body) {
    orphan.remove();
  }
}

const PERSIAN_ARABIC_RE = /[\u0600-\u06FF\u0750-\u077F\uFB50-\uFDFF\uFE70-\uFEFF]/;

async function waitForFontsReady(): Promise<void> {
  if (typeof document === 'undefined' || !document.fonts?.ready) return;
  try {
    await Promise.race([
      document.fonts.ready,
      new Promise((resolve) => setTimeout(resolve, 1200)),
    ]);
  } catch {
    // Proceed with fallback font metrics if FontFaceSet rejects
  }
}

function createEphemeralMeasureHost(): HTMLElement | undefined {
  if (typeof document === 'undefined' || !document.body) return undefined;
  const host = document.createElement('div');
  host.className = 'mermaid-measure-host';
  host.setAttribute('dir', 'ltr');
  host.setAttribute('aria-hidden', 'true');
  host.style.position = 'fixed';
  host.style.top = '0';
  host.style.left = '0';
  host.style.width = '1200px';
  host.style.maxWidth = '100vw';
  host.style.opacity = '0';
  host.style.pointerEvents = 'none';
  host.style.zIndex = '-1';
  host.style.overflow = 'hidden';
  host.style.direction = 'ltr';
  host.style.fontFamily = FONT_STACK;
  host.style.fontSize = '14px';
  host.style.lineHeight = '1.55';
  document.body.appendChild(host);
  return host;
}

function renderSingleMermaidQueued(source: string, theme: MermaidThemeInput): Promise<string> {
  const cacheKey = `v3::${theme}::${source}`;
  const cached = svgCache.get(cacheKey);
  if (cached) {
    return Promise.resolve(cached);
  }

  const job = renderQueue.then(async () => {
    await waitForFontsReady();
    const mermaid = await getMermaid();
    const palette = getMermaidPalette(theme);

    if (lastInitializedTheme !== theme) {
      mermaid.initialize({
        startOnLoad: false,
        securityLevel: 'strict',
        theme: palette.mermaidTheme,
        themeVariables: palette.themeVariables,
        fontFamily: FONT_STACK,
        flowchart: {
          useMaxWidth: true,
          htmlLabels: true,
          curve: 'basis',
          padding: 20,
          nodeSpacing: 46,
          rankSpacing: 54,
          wrappingWidth: 340,
        },
        sequence: {
          useMaxWidth: true,
        },
        gantt: {
          useMaxWidth: true,
        },
        suppressErrorRendering: true,
      });
      lastInitializedTheme = theme;
    }

    const id = `mermaid-svg-${++renderSeq}-${Date.now()}`;
    const measureHost = createEphemeralMeasureHost();
    try {
      const { svg } = await mermaid.render(id, source, measureHost);
      if (!svg || !svg.includes('<svg')) {
        throw new Error('خروجی SVG نمودار تولید نشد.');
      }
      cacheSvg(cacheKey, svg);
      return svg;
    } finally {
      cleanupOrphanedMermaidErrorNodes(id);
      if (measureHost && measureHost.parentNode) {
        measureHost.parentNode.removeChild(measureHost);
      }
    }
  });

  // Keep the queue alive even if one diagram has a syntax error
  renderQueue = job.then(
    () => undefined,
    () => undefined
  );

  return job;
}

function escapeErrorText(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function wireMermaidCardActions(card: HTMLElement, rawSource: string) {
  if (card.dataset.mermaidActionsBound === 'true') return;
  card.dataset.mermaidActionsBound = 'true';

  const copyBtn = card.querySelector<HTMLButtonElement>('button.mermaid-copy-btn');
  const toggleBtn = card.querySelector<HTMLButtonElement>('button.mermaid-toggle-code-btn');
  const downloadBtn = card.querySelector<HTMLButtonElement>('button.mermaid-download-svg-btn');
  const sourcePanel = card.querySelector<HTMLElement>('.mermaid-source-panel');
  const stagePanel = card.querySelector<HTMLElement>('.mermaid-diagram-stage');

  if (copyBtn) {
    copyBtn.addEventListener('click', async () => {
      const ok = await copyTextToClipboard(rawSource);
      if (!ok) return;
      const label = copyBtn.querySelector('span');
      if (label) {
        const prev = label.textContent;
        label.textContent = 'کپی شد!';
        setTimeout(() => {
          label.textContent = prev || 'کپی کد';
        }, 1800);
      }
    });
  }

  if (toggleBtn && sourcePanel && stagePanel) {
    toggleBtn.addEventListener('click', () => {
      const showingSource = !sourcePanel.classList.contains('hidden');
      sourcePanel.classList.toggle('hidden', showingSource);
      stagePanel.classList.toggle('hidden', !showingSource);
      const label = toggleBtn.querySelector('span');
      if (label) {
        label.textContent = showingSource ? 'کد' : 'نمودار';
      }
    });
  }

  if (downloadBtn && stagePanel) {
    downloadBtn.addEventListener('click', () => {
      const svgEl = stagePanel.querySelector('svg');
      if (!svgEl) return;
      const serializer = new XMLSerializer();
      let svgContent = serializer.serializeToString(svgEl);
      if (!svgContent.includes('xmlns="http://www.w3.org/2000/svg"')) {
        svgContent = svgContent.replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg"');
      }
      const blob = new Blob([svgContent], { type: 'image/svg+xml;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = 'mermaid-diagram.svg';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
    });
  }
}

export async function renderMermaidDiagramsInContainer(
  container: HTMLElement | null,
  theme: MermaidThemeInput = 'academic',
  isCancelled?: () => boolean
): Promise<void> {
  if (!container) return;

  const cards = Array.from(container.querySelectorAll<HTMLElement>('.mermaid-diagram-card'));
  if (cards.length === 0) return;

  for (const card of cards) {
    if (isCancelled?.()) return;

    const stage = card.querySelector<HTMLElement>('.mermaid-diagram-stage');
    if (!stage) continue;

    const encodedSource = stage.getAttribute('data-mermaid-source');
    if (!encodedSource) continue;

    let rawSource = '';
    try {
      rawSource = decodeURIComponent(encodedSource).trim();
    } catch {
      continue;
    }

    wireMermaidCardActions(card, rawSource);

    if (!rawSource) {
      stage.innerHTML =
        '<div class="mermaid-error-box">کد نمودار Mermaid خالی است.</div>';
      continue;
    }

    // Skip if already rendered for the exact same theme
    if (stage.dataset.renderedTheme === theme && stage.querySelector('svg')) {
      continue;
    }

    try {
      const svg = await renderSingleMermaidQueued(rawSource, theme);
      if (isCancelled?.() || !container.contains(stage)) return;

      stage.innerHTML = `<div class="mermaid-svg-output" dir="ltr">${svg}</div>`;
      stage.querySelectorAll<HTMLElement>('foreignObject p, foreignObject .nodeLabel, foreignObject .edgeLabel, foreignObject .cluster-label span').forEach((node) => {
        const text = node.textContent || '';
        const dir = PERSIAN_ARABIC_RE.test(text) ? 'rtl' : 'ltr';
        node.setAttribute('dir', dir);
        node.style.unicodeBidi = 'isolate';
      });
      const svgEl = stage.querySelector('svg');
      if (svgEl) {
        svgEl.querySelectorAll('foreignObject').forEach((fo) => {
          const inner = fo.firstElementChild as HTMLElement | null;
          if (!inner) return;
          const curW = parseFloat(fo.getAttribute('width') || '0');
          const curH = parseFloat(fo.getAttribute('height') || '0');
          const neededW = Math.ceil(inner.scrollWidth);
          const neededH = Math.ceil(inner.scrollHeight);
          if (curW > 0 && neededW > curW && neededW - curW <= 32) {
            fo.setAttribute('width', String(neededW + 2));
          }
          if (curH > 0 && neededH > curH && neededH - curH <= 32) {
            fo.setAttribute('height', String(neededH + 2));
          }
        });
      }
      stage.dataset.renderedTheme = theme;
      const downloadBtn = card.querySelector<HTMLButtonElement>('button.mermaid-download-svg-btn');
      if (downloadBtn) {
        downloadBtn.disabled = false;
        downloadBtn.classList.remove('opacity-40', 'pointer-events-none');
      }
    } catch (err: any) {
      if (isCancelled?.() || !container.contains(stage)) return;
      const errMsg = escapeErrorText(err?.message || 'خطا در تحلیل نحو Mermaid');
      stage.innerHTML = `
        <div class="mermaid-error-box" dir="rtl">
          <div class="font-bold text-xs text-rose-500 mb-1">خطا در رندر نمودار Mermaid</div>
          <div class="text-[11px] opacity-85 font-mono break-words" dir="ltr">${errMsg}</div>
        </div>
      `;
      stage.dataset.renderedTheme = '';
    }
  }
}
