import { useState } from 'react';
import { ArrowDown, ArrowUp, Plus, Trash2 } from 'lucide-react';
import { NOTE_LIMITS, type ChecklistItem } from '../../types';
import { createId } from '../../lib/text';
import { Button } from '../../components/ui/Button';

interface ChecklistEditorProps {
  items: ChecklistItem[];
  onChange: (next: ChecklistItem[]) => void;
  disabled?: boolean;
}

export function ChecklistEditor({ items, onChange, disabled = false }: ChecklistEditorProps) {
  const [newItemText, setNewItemText] = useState('');

  const completedCount = items.filter((item) => item.done).length;
  const progress = items.length > 0 ? Math.round((completedCount / items.length) * 100) : 0;

  const handleAdd = () => {
    const trimmed = newItemText.trim();
    if (!trimmed || items.length >= NOTE_LIMITS.MAX_CHECKLIST_ITEMS) return;
    onChange([...items, { id: createId(), text: trimmed, done: false }]);
    setNewItemText('');
  };

  const handleToggle = (id: string) => {
    onChange(items.map((item) => (item.id === id ? { ...item, done: !item.done } : item)));
  };

  const handleTextChange = (id: string, text: string) => {
    onChange(items.map((item) => (item.id === id ? { ...item, text } : item)));
  };

  const handleRemove = (id: string) => {
    onChange(items.filter((item) => item.id !== id));
  };

  const handleMove = (index: number, direction: -1 | 1) => {
    const targetIndex = index + direction;
    if (targetIndex < 0 || targetIndex >= items.length) return;
    const copy = [...items];
    const [moved] = copy.splice(index, 1);
    copy.splice(targetIndex, 0, moved);
    onChange(copy);
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <span className="text-sm font-semibold text-fg">
          Checklist ({completedCount}/{items.length})
        </span>
        {items.length > 0 && (
          <span className="text-xs font-medium text-muted-fg">{progress}% hoàn thành</span>
        )}
      </div>

      {items.length > 0 && (
        <div
          className="h-2 w-full rounded-full bg-muted overflow-hidden"
          role="progressbar"
          aria-valuenow={progress}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label="Tiến độ checklist"
        >
          <div
            className="h-full rounded-full bg-primary transition-all duration-200"
            style={{ width: `${progress}%` }}
          />
        </div>
      )}

      <ul className="space-y-2">
        {items.map((item, idx) => (
          <li
            key={item.id}
            className="flex items-center gap-2 rounded-lg border border-border bg-bg/50 px-2.5 py-1.5"
          >
            <input
              type="checkbox"
              checked={item.done}
              disabled={disabled}
              onChange={() => handleToggle(item.id)}
              aria-label={`Đánh dấu hoàn thành: ${item.text || 'mục checklist'}`}
              className="h-4 w-4 rounded accent-primary shrink-0 cursor-pointer"
            />
            <input
              type="text"
              value={item.text}
              disabled={disabled}
              onChange={(e) => handleTextChange(item.id, e.target.value)}
              aria-label={`Nội dung mục checklist ${idx + 1}`}
              className={`flex-1 min-w-0 bg-transparent text-sm focus:outline-none ${
                item.done ? 'line-through text-muted-fg' : 'text-fg'
              }`}
            />
            <div className="flex items-center gap-0.5 shrink-0">
              <Button
                variant="ghost"
                size="icon"
                className="h-7 w-7"
                disabled={disabled || idx === 0}
                onClick={() => handleMove(idx, -1)}
                aria-label={`Di chuyển lên: ${item.text}`}
              >
                <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
              </Button>
              <Button
                variant="ghost"
                size="icon"
                className="h-7 w-7"
                disabled={disabled || idx === items.length - 1}
                onClick={() => handleMove(idx, 1)}
                aria-label={`Di chuyển xuống: ${item.text}`}
              >
                <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
              </Button>
              <Button
                variant="ghost"
                size="icon"
                className="h-7 w-7 text-destructive hover:bg-destructive-soft"
                disabled={disabled}
                onClick={() => handleRemove(item.id)}
                aria-label={`Xóa mục: ${item.text}`}
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              </Button>
            </div>
          </li>
        ))}
      </ul>

      {!disabled && (
        <div className="flex gap-2">
          <input
            type="text"
            value={newItemText}
            onChange={(e) => setNewItemText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                handleAdd();
              }
            }}
            placeholder={
              items.length >= NOTE_LIMITS.MAX_CHECKLIST_ITEMS
                ? `Đã đạt tối đa ${NOTE_LIMITS.MAX_CHECKLIST_ITEMS} mục`
                : 'Thêm đầu việc mới rồi nhấn Enter...'
            }
            disabled={items.length >= NOTE_LIMITS.MAX_CHECKLIST_ITEMS}
            aria-label="Thêm mục checklist mới"
            className="flex-1 rounded-lg border border-input-border bg-input-bg px-3 py-1.5 text-sm text-fg placeholder:text-muted-fg focus:border-primary focus:outline-none focus:ring-2 focus:ring-ring/25"
          />
          <Button
            variant="secondary"
            size="sm"
            onClick={handleAdd}
            disabled={!newItemText.trim() || items.length >= NOTE_LIMITS.MAX_CHECKLIST_ITEMS}
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            Thêm
          </Button>
        </div>
      )}
    </div>
  );
}
