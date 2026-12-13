// Checklist of the repertoire with a search field; stops at the plan's number of picks.
import { useState } from 'react';
import { Search } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface PickableSong {
  id: string;
  title: string;
  artist: string;
  genre: string;
}

// Accent-insensitive so "joao" finds "João", like the /repertorio filter.
const norm = (v: string) => v.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();

export default function SongPicker(props: {
  id: string;
  songs: PickableSong[];
  max: number;
  value: string[];
  invalid?: boolean;
  onChange: (ids: string[]) => void;
}) {
  const [query, setQuery] = useState('');
  const q = norm(query);
  const shown = q ? props.songs.filter((s) => norm(`${s.title} ${s.artist} ${s.genre}`).includes(q)) : props.songs;
  const full = props.value.length >= props.max;

  const toggle = (id: string, on: boolean) => props.onChange(on ? [...props.value, id] : props.value.filter((v) => v !== id));

  return (
    <div className={cn('border bg-obsidian/80', props.invalid ? 'border-red-400' : 'border-bronze/25')}>
      <div className="flex items-center gap-3 border-b border-bronze/20 px-3.5">
        <Search className="size-4 flex-none text-stone" aria-hidden="true" />
        <label htmlFor={`${props.id}-search`} className="sr-only">
          Buscar no repertório
        </label>
        <input
          id={`${props.id}-search`}
          type="search"
          autoComplete="off"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Música, artista ou gênero"
          className="h-12 min-w-0 flex-1 bg-transparent text-bone placeholder:text-stone/60 focus:outline-none"
        />
        <span className="flex-none font-mono text-xs text-bronze tabular-nums" aria-live="polite">
          {props.value.length}/{props.max}
        </span>
      </div>
      <ul id={props.id} className="max-h-72 overflow-y-auto" aria-label="Repertório">
        {shown.map((s) => {
          const checked = props.value.includes(s.id);
          return (
            <li key={s.id}>
              <label
                className={cn(
                  'flex cursor-pointer items-center gap-3 border-b border-bronze/10 px-3.5 py-2.5 hover:bg-graphite-2',
                  !checked && full && 'cursor-not-allowed opacity-50',
                )}
              >
                <input
                  type="checkbox"
                  name="picks"
                  value={s.id}
                  checked={checked}
                  disabled={!checked && full}
                  onChange={(e) => toggle(s.id, e.target.checked)}
                  className="size-4 flex-none accent-bronze"
                />
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold wrap-anywhere">{s.title}</span>
                  <span className="block text-xs text-stone wrap-anywhere">
                    {s.artist} · {s.genre}
                  </span>
                </span>
              </label>
            </li>
          );
        })}
        {shown.length === 0 && <li className="px-3.5 py-4 text-sm text-stone">Nenhuma música encontrada.</li>}
      </ul>
    </div>
  );
}
