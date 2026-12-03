import { useState, type FormEvent } from 'react';
import { Plus } from 'lucide-react';
import { Button } from '../../components/ui/Button';

interface QuickAddNoteProps {
  onQuickCreate: (title: string) => Promise<void>;
  onOpenFullEditor: () => void;
}

export function QuickAddNote({ onQuickCreate, onOpenFullEditor }: QuickAddNoteProps) {
  const [title, setTitle] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const trimmed = title.trim();
    if (!trimmed || submitting) return;
    setSubmitting(true);
    try {
      await onQuickCreate(trimmed);
      setTitle('');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form
      onSubmit={(e) => void handleSubmit(e)}
      className="flex flex-col sm:flex-row gap-2 rounded-xl border border-border bg-surface p-2.5 shadow-token-sm"
    >
      <input
        type="text"
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        maxLength={200}
        placeholder="Tạo nhanh ghi chú hoặc công việc..."
        aria-label="Tạo nhanh ghi chú mới"
        className="flex-1 min-w-0 rounded-lg bg-transparent px-3 py-2 text-base sm:text-sm text-fg placeholder:text-muted-fg focus:outline-none"
      />
      <div className="flex items-center gap-2 shrink-0">
        <Button
          type="submit"
          variant="primary"
          size="md"
          disabled={!title.trim()}
          loading={submitting}
          className="flex-1 sm:flex-none"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          Tạo nhanh
        </Button>
        <Button
          type="button"
          variant="secondary"
          size="md"
          onClick={onOpenFullEditor}
          className="flex-1 sm:flex-none"
        >
          Soạn chi tiết
        </Button>
      </div>
    </form>
  );
}
