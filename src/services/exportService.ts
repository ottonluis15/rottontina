import { getDatabase } from '../db/database';
import { listDiaryEntries } from './diaryService';
import { loadRoutineState } from './habitsService';
import { loadGoalsData } from './lifeService';
import type { ContentBlock, DayOfWeekKey, DiaryEntryEntity } from '../types';
import { getMonthLabelPt, getTodayIso } from '../utils/tableUtils';

export type ExportFileFormat = 'md' | 'pdf';

export type DiaryExportScope =
  | { kind: 'day'; date: string } // YYYY-MM-DD
  | { kind: 'month'; monthKey: string } // YYYY-MM
  | { kind: 'year'; year: string }; // YYYY

const DAY_COLUMNS: Array<{ key: DayOfWeekKey; label: string }> = [
  { key: 'seg', label: 'Segunda' },
  { key: 'ter', label: 'Terça' },
  { key: 'qua', label: 'Quarta' },
  { key: 'qui', label: 'Quinta' },
  { key: 'sex', label: 'Sexta' },
  { key: 'sab', label: 'Sábado' },
  { key: 'dom', label: 'Domingo' },
];

function escapeHtml(value: string): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function escapeMdCell(value: string): string {
  return String(value ?? '').replace(/\|/g, '\\|').replace(/\r?\n/g, ' ').trim();
}

function htmlToPlainText(html: string): string {
  if (!html) return '';
  if (typeof DOMParser !== 'undefined') {
    const doc = new DOMParser().parseFromString(html, 'text/html');
    return (doc.body.textContent || '').trim();
  }
  return html.replace(/<[^>]+>/g, '').trim();
}

function formatDateBr(iso: string): string {
  const [y, m, d] = iso.split('-');
  return y && m && d ? `${d}/${m}/${y}` : iso;
}

function formatMonthBr(monthKey: string): string {
  const [y, m] = monthKey.split('-').map(Number);
  if (!y || !m) return monthKey;
  return `${getMonthLabelPt(m - 1)} de ${y}`;
}

function downloadTextFile(content: string, fileName: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

function wrapPrintHtml(title: string, bodyHtml: string): string {
  return `<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8" />
  <title>${escapeHtml(title)}</title>
  <style>
    * { box-sizing: border-box; }
    body {
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      color: #191919;
      background: #ffffff;
      margin: 0;
      padding: 28px 34px;
      line-height: 1.55;
      font-size: 13px;
    }
    h1 { font-size: 22px; margin: 0 0 6px; border-bottom: 2px solid #7c6af7; padding-bottom: 8px; }
    h2 { font-size: 16px; margin: 22px 0 8px; color: #2d2654; }
    h3 { font-size: 14px; margin: 14px 0 6px; }
    .meta { color: #666; font-size: 11.5px; margin-bottom: 18px; }
    table { width: 100%; border-collapse: collapse; margin: 10px 0 18px; font-size: 11.5px; }
    th, td { border: 1px solid #d4d4d8; padding: 6px 8px; text-align: left; vertical-align: top; }
    th { background: #f4f4f5; font-weight: 700; }
    ul { margin: 6px 0 14px; padding-left: 20px; }
    li { margin: 4px 0; }
    .done { text-decoration: line-through; color: #6b7280; }
    blockquote { border-left: 3px solid #7c6af7; margin: 8px 0; padding: 4px 12px; color: #444; background: #fafafe; }
    .diary-entry { margin-bottom: 24px; padding-bottom: 16px; border-bottom: 1px solid #e5e7eb; page-break-inside: avoid; }
    .diary-badges { font-size: 11.5px; color: #555; margin-bottom: 8px; }
    .diary-img { max-width: 100%; max-height: 320px; border-radius: 6px; margin: 8px 0; display: block; }
    .pill { display: inline-block; padding: 2px 8px; border-radius: 99px; background: #f3f4f6; border: 1px solid #e5e7eb; font-size: 11px; margin-right: 6px; }
    @media print {
      body { padding: 14px 18px; }
      .diary-entry { page-break-inside: avoid; }
    }
  </style>
</head>
<body>
  ${bodyHtml}
</body>
</html>`;
}

/** Salva como PDF nativo no Electron ou abre o diálogo de impressão/PDF no navegador e Android */
async function deliverPdf(
  htmlDocument: string,
  defaultFileName: string
): Promise<{ ok: boolean; message: string }> {
  if (typeof window !== 'undefined' && window.rottontinaDesktop?.exportHtmlToPdf) {
    const res = await window.rottontinaDesktop.exportHtmlToPdf({
      html: htmlDocument,
      defaultFileName,
    });
    if (res.canceled) {
      return { ok: false, message: 'Exportação de PDF cancelada.' };
    }
    if (res.ok) {
      return { ok: true, message: `PDF salvo em ${res.filePath || defaultFileName}.` };
    }
    return { ok: false, message: res.message || 'Falha ao gerar PDF.' };
  }

  // Fallback offline via iframe oculto de impressão (funciona sem bloqueio de pop-up)
  const iframe = document.createElement('iframe');
  iframe.style.position = 'fixed';
  iframe.style.right = '0';
  iframe.style.bottom = '0';
  iframe.style.width = '0';
  iframe.style.height = '0';
  iframe.style.border = '0';
  document.body.appendChild(iframe);

  await new Promise<void>((resolve) => {
    iframe.onload = () => {
      window.setTimeout(() => {
        try {
          iframe.contentWindow?.focus();
          iframe.contentWindow?.print();
        } finally {
          window.setTimeout(() => iframe.remove(), 1500);
          resolve();
        }
      }, 250);
    };
    const doc = iframe.contentDocument;
    if (doc) {
      doc.open();
      doc.write(htmlDocument);
      doc.close();
    } else {
      iframe.remove();
      resolve();
    }
  });

  return {
    ok: true,
    message: 'Janela de impressão aberta — escolha "Salvar como PDF" para salvar o arquivo.',
  };
}

async function mediaIdToDataUrl(mediaId?: string): Promise<string | null> {
  if (!mediaId) return null;
  const db = await getDatabase();
  const record = await db.get('media', mediaId);
  if (!record?.blob) return null;
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : null);
    reader.onerror = () => resolve(null);
    reader.readAsDataURL(record.blob);
  });
}

import { Capacitor, registerPlugin } from '@capacitor/core';
const annualAndroid = registerPlugin<{
  markdown(options:{name:string;text:string}):Promise<void>;
  pdf(options:{name:string;text:string}):Promise<void>;
}>('AnnualExport');

/** Usa o mesmo relatório da tela para manter os totais e as fontes nos dois formatos. */
export async function exportAnnualReport(report:import('./retrospective').AnnualReport,format:ExportFileFormat){
  const title='Retrospectiva do Ano · '+report.year;
  const name='Rottontina-Retrospectiva-'+report.year;
  const md=(s:string)=>escapeMdCell(s).replace(/[<>&]/g,c=>({'<':'&lt;','>':'&gt;','&':'&amp;'}[c]!)).replace(/([\[\]*_`])/g,'\\$1');
  const markdown=['# '+title];
  const html=['<h1>'+escapeHtml(title)+'</h1>'];
  for(const section of report.sections){
    markdown.push('## '+section.title,...section.notes.map(md));
    html.push('<h2>'+escapeHtml(section.title)+'</h2>',...section.notes.map(n=>'<p>'+escapeHtml(n)+'</p>'));
    if(section.title==='Humor e energia' && report.ratings.length && format==='pdf'){
      const bars=report.ratings.map(r=>{
        const bar=(value:number|null,color:string)=>'<span style="display:inline-block;width:7px;background:'+color+';height:'+((value??0)*12)+'px"></span>';
        return '<td style="text-align:center;vertical-align:bottom">'+bar(r.mood,'#8355bb')+' '+bar(r.energy,'#168366')+'<br>'+r.month+'</td>';
      });
      html.push('<p>Violeta · Humor &nbsp; Verde · Energia</p><table><tr>'+bars.join('')+'</tr></table>');
    }
    if(section.rows.length){
      const table=[section.columns,section.columns.map(()=>'---'),...section.rows];
      markdown.push(table.map(row=>'| '+row.map(md).join(' | ')+' |').join('\n'));
      const rows=[section.columns,...section.rows].map((row,i)=>{
        const tag=i?'td':'th';
        return '<tr>'+row.map(v=>'<'+tag+'>'+escapeHtml(v)+'</'+tag+'>').join('')+'</tr>';
      });
      html.push('<table>'+rows.join('')+'</table>');
    }
    for(const m of section.memories??[]){
      const url=await mediaIdToDataUrl(m.mediaId);
      if(!url || !/^data:image\/(png|gif|jpe?g|webp|avif|bmp);base64,/i.test(url))continue;
      markdown.push('!['+md(m.label)+']('+url+')');
      html.push('<figure><img class="diary-img" src="'+url+'"><figcaption>'+escapeHtml(m.label)+'</figcaption></figure>');
    }
  }
  if(Capacitor.getPlatform()==='android'){
    if(format==='pdf'){
      await annualAndroid.pdf({name:name+'.pdf',text:wrapPrintHtml(title,html.join(''))});
      return {ok:true,message:'Escolha Salvar como PDF no serviço de impressão.'};
    }
    await annualAndroid.markdown({name:name+'.md',text:markdown.join('\n\n')});
    return {ok:true,message:'Retrospectiva salva em Markdown.'};
  }
  if(format==='pdf')return deliverPdf(wrapPrintHtml(title,html.join('')),name+'.pdf');
  downloadTextFile(markdown.join('\n\n'),name+'.md','text/markdown;charset=utf-8');
  return {ok:true,message:'Retrospectiva de '+report.year+' exportada em Markdown.'};
}

// ---------- 1. Exportar Rotina Diária ----------

export async function exportRoutineDocument(
  format: ExportFileFormat
): Promise<{ ok: boolean; message: string }> {
  const { tables, categories } = await loadRoutineState();
  const catMap = new Map(categories.map((c) => [c.id, c.name]));
  const today = getTodayIso();

  if (format === 'md') {
    const lines: string[] = [
      '# Rotina diária — Rottontina',
      '',
      `_Exportado em ${formatDateBr(today)}_`,
      '',
    ];

    for (const table of tables) {
      lines.push(`## ${table.name}`, '');
      lines.push(`| Hora | ${DAY_COLUMNS.map((d) => d.label).join(' | ')} |`);
      lines.push(`| --- | ${DAY_COLUMNS.map(() => '---').join(' | ')} |`);
      for (const row of table.rows) {
        const cols = DAY_COLUMNS.map((d) => {
          const cell = row.cells[d.key];
          const text = escapeMdCell(cell?.text || '');
          const catName = cell?.categoryId ? catMap.get(cell.categoryId) : '';
          if (text && catName && text.toLowerCase() !== catName.toLowerCase()) {
            return `${text} _(${escapeMdCell(catName)})_`;
          }
          return text || (catName ? `_(${escapeMdCell(catName)})_` : '—');
        });
        lines.push(`| **${escapeMdCell(row.timeLabel)}** | ${cols.join(' | ')} |`);
      }
      lines.push('');
    }

    const fileName = `Rottontina-Rotina-${today}.md`;
    downloadTextFile(lines.join('\n'), fileName, 'text/markdown;charset=utf-8');
    return { ok: true, message: `Rotina exportada em Markdown (${fileName}).` };
  }

  const sectionsHtml = tables
    .map((table) => {
      const headerCells = DAY_COLUMNS.map((d) => `<th>${escapeHtml(d.label)}</th>`).join('');
      const rowsHtml = table.rows
        .map((row) => {
          const tds = DAY_COLUMNS.map((d) => {
            const cell = row.cells[d.key];
            const text = cell?.text?.trim() || '';
            const catName = cell?.categoryId ? catMap.get(cell.categoryId) || '' : '';
            const content =
              text && catName && text.toLowerCase() !== catName.toLowerCase()
                ? `${escapeHtml(text)} <small style="color:#666">(${escapeHtml(catName)})</small>`
                : escapeHtml(text || catName || '—');
            return `<td>${content}</td>`;
          }).join('');
          return `<tr><th>${escapeHtml(row.timeLabel)}</th>${tds}</tr>`;
        })
        .join('');
      return `<h2>${escapeHtml(table.name)}</h2><table><thead><tr><th>Hora</th>${headerCells}</tr></thead><tbody>${rowsHtml}</tbody></table>`;
    })
    .join('');

  const html = wrapPrintHtml(
    'Rotina diária — Rottontina',
    `<h1>Rotina diária — Rottontina</h1><div class="meta">Exportado em ${formatDateBr(today)}</div>${sectionsHtml}`
  );
  return deliverPdf(html, `Rottontina-Rotina-${today}.pdf`);
}

// ---------- 2. Exportar Objetivos do Ano ----------

export async function exportYearGoalsDocument(
  format: ExportFileFormat
): Promise<{ ok: boolean; message: string }> {
  const { year, fields } = await loadGoalsData();
  const today = getTodayIso();

  let total = 0;
  let done = 0;
  for (const field of fields) {
    total += field.items.length;
    done += field.items.filter((i) => i.done).length;
  }
  const pct = total > 0 ? Math.round((done / total) * 100) : 0;

  if (format === 'md') {
    const lines: string[] = [
      `# Objetivos para ${year} — Rottontina`,
      '',
      `_Exportado em ${formatDateBr(today)} • Progresso geral: **${done}/${total} (${pct}%)**_`,
      '',
    ];

    for (const field of fields) {
      const fDone = field.items.filter((i) => i.done).length;
      lines.push(`## ${field.name} (${fDone}/${field.items.length})`, '');
      if (field.items.length === 0) {
        lines.push('_Nenhum objetivo cadastrado nesta área._', '');
      } else {
        for (const item of field.items) {
          lines.push(`- [${item.done ? 'x' : ' '}] ${item.text}`);
        }
        lines.push('');
      }
    }

    const fileName = `Rottontina-Objetivos-${year}.md`;
    downloadTextFile(lines.join('\n'), fileName, 'text/markdown;charset=utf-8');
    return { ok: true, message: `Objetivos de ${year} exportados em Markdown (${fileName}).` };
  }

  const areasHtml = fields
    .map((field) => {
      const fDone = field.items.filter((i) => i.done).length;
      const listHtml =
        field.items.length === 0
          ? '<p class="meta">Nenhum objetivo cadastrado nesta área.</p>'
          : `<ul>${field.items
              .map(
                (it) =>
                  `<li class="${it.done ? 'done' : ''}">${it.done ? '☑' : '☐'} ${escapeHtml(it.text)}</li>`
              )
              .join('')}</ul>`;
      return `<h2>${escapeHtml(field.name)} (${fDone}/${field.items.length})</h2>${listHtml}`;
    })
    .join('');

  const html = wrapPrintHtml(
    `Objetivos para ${year} — Rottontina`,
    `<h1>Objetivos para ${year} — Rottontina</h1><div class="meta">Exportado em ${formatDateBr(
      today
    )} • Progresso geral: <strong>${done}/${total} (${pct}%)</strong></div>${areasHtml}`
  );
  return deliverPdf(html, `Rottontina-Objetivos-${year}.pdf`);
}

// ---------- 3. Exportar Diário (um dia, um mês ou um ano) ----------

function blockToMarkdown(block: ContentBlock): string {
  const text = htmlToPlainText(block.html);
  switch (block.type) {
    case 'heading1':
      return `# ${text}`;
    case 'heading2':
      return `## ${text}`;
    case 'heading3':
      return `### ${text}`;
    case 'bullet':
      return `- ${text}`;
    case 'todo':
      return `- [${block.checked ? 'x' : ' '}] ${text}`;
    case 'quote':
      return `> ${text}`;
    case 'divider':
      return '---';
    case 'image':
      return `_[Imagem/GIF local${block.caption ? `: ${block.caption}` : ''}]_`;
    default:
      return text;
  }
}

async function blockToHtml(block: ContentBlock): Promise<string> {
  const text = escapeHtml(htmlToPlainText(block.html));
  switch (block.type) {
    case 'heading1':
      return `<h2>${text}</h2>`;
    case 'heading2':
      return `<h3>${text}</h3>`;
    case 'heading3':
      return `<p><strong>${text}</strong></p>`;
    case 'bullet':
      return `<ul><li>${text}</li></ul>`;
    case 'todo':
      return `<p class="${block.checked ? 'done' : ''}">${block.checked ? '☑' : '☐'} ${text}</p>`;
    case 'quote':
      return `<blockquote>${text}</blockquote>`;
    case 'divider':
      return '<hr />';
    case 'image': {
      const dataUrl = await mediaIdToDataUrl(block.mediaId);
      if (!dataUrl) {
        return `<p class="meta">[Imagem local${block.caption ? `: ${escapeHtml(block.caption)}` : ''}]</p>`;
      }
      return `<figure style="margin:8px 0"><img src="${dataUrl}" class="diary-img" alt="${escapeHtml(
        block.caption || 'Imagem do Diário'
      )}" />${block.caption ? `<figcaption class="meta">${escapeHtml(block.caption)}</figcaption>` : ''}</figure>`;
    }
    default:
      return text ? `<p>${text}</p>` : '';
  }
}

function filterDiaryByScope(entries: DiaryEntryEntity[], scope: DiaryExportScope): DiaryEntryEntity[] {
  return entries
    .filter((entry) => {
      if (scope.kind === 'day') return entry.date === scope.date;
      if (scope.kind === 'month') return entry.date.startsWith(`${scope.monthKey}-`);
      return entry.date.startsWith(`${scope.year}-`);
    })
    .sort((a, b) => a.date.localeCompare(b.date));
}

export async function exportDiaryDocument(
  format: ExportFileFormat,
  scope: DiaryExportScope
): Promise<{ ok: boolean; message: string }> {
  const allEntries = await listDiaryEntries();
  const filtered = filterDiaryByScope(allEntries, scope);

  const scopeLabel =
    scope.kind === 'day'
      ? formatDateBr(scope.date)
      : scope.kind === 'month'
      ? formatMonthBr(scope.monthKey)
      : `Ano ${scope.year}`;

  const fileSlug =
    scope.kind === 'day'
      ? scope.date
      : scope.kind === 'month'
      ? scope.monthKey
      : scope.year;

  if (filtered.length === 0) {
    return {
      ok: false,
      message: `Nenhuma página do Diário encontrada para ${scopeLabel}.`,
    };
  }

  const today = getTodayIso();

  if (format === 'md') {
    const lines: string[] = [
      `# Diário — ${scopeLabel}`,
      '',
      `_Exportado do Rottontina em ${formatDateBr(today)} • ${filtered.length} ${
        filtered.length === 1 ? 'página' : 'páginas'
      }_`,
      '',
    ];

    for (const entry of filtered) {
      const title = entry.title?.trim() ? ` — ${entry.title.trim()}` : '';
      lines.push(`## ${formatDateBr(entry.date)}${title}`);
      const badges: string[] = [];
      if (entry.mood !== null) badges.push(`Humor: ${entry.mood}/5`);
      if (entry.energy !== null) badges.push(`Energia: ${entry.energy}/5`);
      if (entry.sleepHours !== null && entry.sleepHours !== undefined) {
        badges.push(`Sono: ${String(entry.sleepHours).replace('.', ',')}h`);
      }
      if (entry.waterLiters !== null && entry.waterLiters !== undefined) {
        badges.push(`Água: ${entry.waterLiters.toFixed(1).replace('.', ',')}L`);
      }
      if (entry.tags && entry.tags.length > 0) {
        badges.push(entry.tags.map((t) => `#${t}`).join(' '));
      }
      if (badges.length > 0) lines.push(`_${badges.join(' • ')}_`);
      lines.push('');

      for (const block of entry.blocks) {
        const md = blockToMarkdown(block);
        if (md) lines.push(md, '');
      }
      lines.push('---', '');
    }

    const fileName = `Rottontina-Diario-${fileSlug}.md`;
    downloadTextFile(lines.join('\n'), fileName, 'text/markdown;charset=utf-8');
    return { ok: true, message: `Diário (${scopeLabel}) exportado em Markdown (${fileName}).` };
  }

  const entriesHtmlParts: string[] = [];
  for (const entry of filtered) {
    const title = entry.title?.trim() ? ` — ${escapeHtml(entry.title.trim())}` : '';
    const badges: string[] = [];
    if (entry.mood !== null) badges.push(`<span class="pill">Humor: ${entry.mood}/5</span>`);
    if (entry.energy !== null) badges.push(`<span class="pill">Energia: ${entry.energy}/5</span>`);
    if (entry.sleepHours !== null && entry.sleepHours !== undefined) {
      badges.push(`<span class="pill">Sono: ${String(entry.sleepHours).replace('.', ',')}h</span>`);
    }
    if (entry.waterLiters !== null && entry.waterLiters !== undefined) {
      badges.push(
        `<span class="pill">Água: ${entry.waterLiters.toFixed(1).replace('.', ',')}L</span>`
      );
    }
    if (entry.tags && entry.tags.length > 0) {
      badges.push(
        ...entry.tags.map((t) => `<span class="pill">#${escapeHtml(t)}</span>`)
      );
    }
    const blocksHtml = (await Promise.all(entry.blocks.map((b) => blockToHtml(b)))).join('');
    entriesHtmlParts.push(
      `<article class="diary-entry"><h2>${formatDateBr(entry.date)}${title}</h2>${
        badges.length ? `<div class="diary-badges">${badges.join('')}</div>` : ''
      }${blocksHtml}</article>`
    );
  }

  const html = wrapPrintHtml(
    `Diário — ${scopeLabel}`,
    `<h1>Diário — ${escapeHtml(scopeLabel)}</h1><div class="meta">Exportado do Rottontina em ${formatDateBr(
      today
    )} • ${filtered.length} ${filtered.length === 1 ? 'página' : 'páginas'}</div>${entriesHtmlParts.join('')}`
  );
  return deliverPdf(html, `Rottontina-Diario-${fileSlug}.pdf`);
}
