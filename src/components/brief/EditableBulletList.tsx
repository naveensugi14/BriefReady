import { useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';

interface EditableBulletListProps {
  items: string[];
  isEditing: boolean;
  bulletClass: string;
  placeholder: string;
  emptyLabel: string;
  onChange: (nextItems: string[]) => void;
}

export function EditableBulletList({
  items,
  isEditing,
  bulletClass,
  placeholder,
  emptyLabel,
  onChange,
}: EditableBulletListProps) {
  const [newItem, setNewItem] = useState('');

  if (!isEditing) {
    if (items.length === 0) {
      return <p className="text-sm italic text-slate-500">{emptyLabel}</p>;
    }
    return (
      <ul className="space-y-2 text-sm text-slate-700">
        {items.map((item, idx) => (
          <li key={`${idx}-${item}`} className="flex items-start gap-2.5">
            <span
              className={`mt-2 h-1.5 w-1.5 shrink-0 rounded-full ${bulletClass}`}
              aria-hidden="true"
            />
            <span className="leading-relaxed">{item}</span>
          </li>
        ))}
      </ul>
    );
  }

  const handleAdd = () => {
    const trimmed = newItem.trim();
    if (!trimmed) {
      return;
    }
    onChange([...items, trimmed]);
    setNewItem('');
  };

  return (
    <div className="space-y-2">
      {items.map((item, idx) => (
        <div key={idx} className="flex items-start gap-2">
          <input
            type="text"
            value={item}
            onChange={(event) => {
              const next = [...items];
              next[idx] = event.target.value;
              onChange(next);
            }}
            className="flex-1 rounded-md border border-slate-200 bg-white px-3 py-1.5 text-sm text-slate-900 focus:border-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-900/10"
          />
          <button
            type="button"
            aria-label="Remove item"
            onClick={() => onChange(items.filter((_, itemIdx) => itemIdx !== idx))}
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-slate-200 bg-white text-slate-500 hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700"
          >
            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      ))}

      <div className="flex items-center gap-2 pt-1">
        <input
          type="text"
          value={newItem}
          onChange={(event) => setNewItem(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter') {
              event.preventDefault();
              handleAdd();
            }
          }}
          placeholder={placeholder}
          className="flex-1 rounded-md border border-dashed border-slate-300 bg-slate-50 px-3 py-1.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-slate-900/10"
        />
        <button
          type="button"
          onClick={handleAdd}
          className="inline-flex h-8 items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
        >
          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
          Add
        </button>
      </div>
    </div>
  );
}
