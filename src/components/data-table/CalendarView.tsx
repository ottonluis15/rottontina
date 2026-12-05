import React, { useMemo, useState } from 'react';
import { Bell, ChevronLeft, ChevronRight, Plus } from 'lucide-react';
import type { FieldDefinition, TableRowEntity } from '../../types';
import {
  buildMonthlyCalendarCells,
  formatReminderLabel,
  getMonthLabelPt,
  getTodayIso,
} from '../../utils/tableUtils';

interface CalendarViewProps {
  fields: FieldDefinition[];
  rows: TableRowEntity[];
  onCreateForDate: (isoDate: string) => void;
  onSelectRow: (rowId: string) => void;
}

const WEEKDAYS_SHORT = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];

/** Visualização mensal reutilizável sincronizada com qualquer tabela que possua campo de data */
export const CalendarView: React.FC<CalendarViewProps> = ({
  fields,
  rows,
  onCreateForDate,
  onSelectRow,
}) => {
  const [cursor, setCursor] = useState(() => {
    const now = new Date();
    return { year: now.getFullYear(), month: now.getMonth() };
  });

  const dateField = useMemo(() => fields.find((f) => f.type === 'date') || null, [fields]);
  const titleField = useMemo(
    () => fields.find((f) => f.type === 'text') || fields[0] || null,
    [fields]
  );
  const colorField = useMemo(
    () => fields.find((f) => f.type === 'tags' || f.type === 'select') || null,
    [fields]
  );

  const cells = useMemo(
    () => buildMonthlyCalendarCells(cursor.year, cursor.month),
    [cursor.year, cursor.month]
  );

  const { rowsByDate, undatedRows } = useMemo(() => {
    const map = new Map<string, TableRowEntity[]>();
    const undated: TableRowEntity[] = [];
    if (!dateField) return { rowsByDate: map, undatedRows: rows };

    for (const row of rows) {
      const iso = String(row.values[dateField.id] || '').trim();
      if (!iso) {
        undated.push(row);
        continue;
      }
      const list = map.get(iso) || [];
      list.push(row);
      map.set(iso, list);
    }
    return { rowsByDate: map, undatedRows: undated };
  }, [rows, dateField]);

  const todayIso = getTodayIso();

  const shiftMonth = (delta: number) => {
    setCursor((prev) => {
      const dt = new Date(prev.year, prev.month + delta, 1);
      return { year: dt.getFullYear(), month: dt.getMonth() };
    });
  };

  return (
    <div className="stack-sm">
      <div className="calendar-header">
        <div className="flex-row">
          <button
            type="button"
            className="btn btn-icon btn-sm"
            aria-label="Mês anterior"
            onClick={() => shiftMonth(-1)}
          >
            <ChevronLeft size={16} />
          </button>
          <strong style={{ minWidth: 170, textAlign: 'center' }}>
            {getMonthLabelPt(cursor.month)} de {cursor.year}
          </strong>
          <button
            type="button"
            className="btn btn-icon btn-sm"
            aria-label="Próximo mês"
            onClick={() => shiftMonth(1)}
          >
            <ChevronRight size={16} />
          </button>
        </div>

        <button
          type="button"
          className="btn btn-sm"
          onClick={() => {
            const now = new Date();
            setCursor({ year: now.getFullYear(), month: now.getMonth() });
          }}
        >
          Hoje
        </button>
      </div>

      <div className="calendar-grid">
        {WEEKDAYS_SHORT.map((wd) => (
          <div key={wd} className="calendar-weekday">
            {wd}
          </div>
        ))}

        {cells.map((cell) => {
          const dayItems = rowsByDate.get(cell.iso) || [];
          return (
            <div
              key={cell.iso}
              className={`calendar-day ${cell.outside ? 'outside' : ''} ${
                cell.iso === todayIso ? 'today' : ''
              }`}
              onClick={() => onCreateForDate(cell.iso)}
              title="Clique no dia para criar um item"
            >
              <div className="flex-between">
                <span className="calendar-day-num">{cell.day}</span>
                <Plus size={12} className="calendar-add-hint" />
              </div>

              {dayItems.map((item) => {
                const label = String((titleField && item.values[titleField.id]) || 'Sem título');
                let chipColor = 'var(--accent)';
                if (colorField) {
                  const raw = item.values[colorField.id];
                  const firstId = Array.isArray(raw) ? raw[0] : String(raw || '');
                  const found = colorField.options?.find((o) => o.id === firstId);
                  if (found) chipColor = found.color;
                }

                return (
                  <div
                    key={item.id}
                    className="calendar-event-chip"
                    style={{
                      borderLeftColor: chipColor,
                      background: `color-mix(in srgb, ${chipColor} 20%, var(--bg-base))`,
                    }}
                    title={
                      item.reminderAt
                        ? `${label} — Lembrete: ${formatReminderLabel(item.reminderAt)}`
                        : label
                    }
                    onClick={(e) => {
                      e.stopPropagation();
                      onSelectRow(item.id);
                    }}
                  >
                    {item.reminderAt && <Bell size={10} style={{ flexShrink: 0 }} />}
                    <span className="nav-truncate">{label}</span>
                  </div>
                );
              })}
            </div>
          );
        })}
      </div>

      {undatedRows.length > 0 && (
        <div className="card" style={{ padding: '10px 14px' }}>
          <div className="muted" style={{ fontSize: '0.8rem', fontWeight: 600, marginBottom: 8 }}>
            Itens sem data definida ({undatedRows.length}) — clique para editar:
          </div>
          <div className="flex-row flex-wrap">
            {undatedRows.map((item) => (
              <button
                key={item.id}
                type="button"
                className="btn btn-sm"
                onClick={() => onSelectRow(item.id)}
              >
                {item.reminderAt && <Bell size={12} style={{ color: 'var(--accent)' }} />}
                <span>{String((titleField && item.values[titleField.id]) || 'Sem título')}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      <p className="muted" style={{ fontSize: '0.81rem', margin: '2px 0 0' }}>
        Dica: clique em qualquer dia do calendário para criar um novo item ou clique em um item existente para editar.
      </p>
    </div>
  );
};
