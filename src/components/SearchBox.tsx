"use client";

/**
 * The search box: suggestions as you type, grouped into dishes, places, cuisines and suburbs.
 * An ARIA 1.2 combobox: focus stays in the input while the arrow keys move a highlight
 * through the options; Enter opens the highlighted one, or with nothing highlighted searches
 * for the text. Escape closes the list, then clears the text. Logic lives in src/lib/search/box.ts.
 */
import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import { searchHref, type CityRef } from "@/lib/links";
import type { Suggestions } from "@/lib/search";
import {
  moveActive,
  resultsMessage,
  SUGGEST_DEBOUNCE_MS,
  toGroups,
  type Option,
  type OptionGroup,
} from "@/lib/search/box";
import { canSuggest, cleanQuery, MAX_QUERY_LENGTH } from "@/lib/search/query";

export function SearchBox({
  country,
  city,
  cityName,
  className = "mt-6 w-full max-w-xl",
  defaultQuery = "",
  landmarkLabel = "Site search",
}: CityRef & {
  cityName: string;
  className?: string;
  /** Text already in the box, such as the query on the results page. Give the box a `key` that changes with it. */
  defaultQuery?: string;
  /** Names the search landmark, so two boxes on a page can be told apart. */
  landmarkLabel?: string;
}) {
  const id = useId();
  const listId = `${id}-list`;
  const optionId = (i: number) => `${id}-option-${i}`;
  const router = useRouter();

  const [query, setQuery] = useState(defaultQuery);
  const [groups, setGroups] = useState<OptionGroup[]>([]);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const [status, setStatus] = useState("");
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const request = useRef<AbortController>(undefined);
  const input = useRef<HTMLInputElement>(null);

  const options = groups.flatMap((g) => g.options);
  const expanded = open && options.length > 0;

  // Stop pending work when the box goes away.
  useEffect(
    () => () => {
      clearTimeout(timer.current);
      request.current?.abort();
    },
    [],
  );

  function onChange(value: string) {
    setQuery(value);
    setActive(-1);
    clearTimeout(timer.current);
    request.current?.abort();

    const q = cleanQuery(value);
    if (!canSuggest(q)) {
      setGroups([]);
      setStatus("");
      return;
    }
    timer.current = setTimeout(async () => {
      // Each keystroke aborts the last request, so an older, slower answer never replaces a newer one.
      const controller = new AbortController();
      request.current = controller;
      try {
        const params = new URLSearchParams({ country, city, q });
        const res = await fetch(`/api/suggest?${params}`, { signal: controller.signal });
        if (!res.ok) throw new Error(`suggest ${res.status}`);
        const next = toGroups((await res.json()) as Suggestions, { country, city });
        setGroups(next);
        setActive(-1);
        // Answers that land after the visitor has moved on (Tab, a click elsewhere) stay closed.
        setOpen(document.activeElement === input.current);
        setStatus(resultsMessage(next.reduce((n, g) => n + g.options.length, 0)));
      } catch {
        // Aborted, offline or a server error: show nothing rather than stale or broken suggestions.
        if (!controller.signal.aborted) setGroups([]);
      }
    }, SUGGEST_DEBOUNCE_MS);
  }

  function go(option: Option) {
    setOpen(false);
    setActive(-1);
    router.push(option.href);
  }

  function onKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    // Keys pressed while an IME is composing (Japanese, Chinese, Korean) belong to the IME.
    if (e.nativeEvent.isComposing) return;
    switch (e.key) {
      case "ArrowDown":
      case "ArrowUp":
        if (options.length === 0) return;
        e.preventDefault();
        setOpen(true);
        // On a closed list, Down opens it at the first option and Up at the last.
        setActive(moveActive(expanded ? active : -1, e.key, options.length));
        return;
      case "Enter":
        if (expanded && active >= 0 && options[active]) {
          e.preventDefault();
          go(options[active]);
        }
        return; // otherwise the form submits to /search
      case "Escape":
        e.preventDefault();
        if (expanded) {
          setOpen(false);
          setActive(-1);
        } else {
          onChange("");
        }
        return;
      case "Tab":
        setOpen(false);
        return;
    }
  }

  return (
    <form
      role="search"
      aria-label={landmarkLabel}
      action="/search"
      method="get"
      className={`relative ${className}`}
      onSubmit={(e) => {
        e.preventDefault();
        const q = cleanQuery(query);
        if (q) router.push(searchHref({ country, city }, q));
      }}
    >
      <label htmlFor={`${id}-input`} className="sr-only">
        Search dishes, places, cuisines and suburbs in {cityName}
      </label>
      <input
        ref={input}
        id={`${id}-input`}
        name="q"
        type="search"
        role="combobox"
        aria-expanded={expanded}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={expanded && active >= 0 ? optionId(active) : undefined}
        autoComplete="off"
        spellCheck={false}
        maxLength={MAX_QUERY_LENGTH}
        placeholder={`Ramen, a place, a suburb in ${cityName}…`}
        value={query}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={onKeyDown}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        className="w-full rounded-full border border-stone-300 bg-white px-5 py-3 text-ink shadow-sm outline-none placeholder:text-muted focus:border-brand focus:ring-2 focus:ring-orange-200"
      />
      <input type="hidden" name="country" value={country} />
      <input type="hidden" name="city" value={city} />

      <ul
        id={listId}
        role="listbox"
        aria-label="Suggestions"
        hidden={!expanded}
        className="absolute z-10 mt-2 max-h-[70vh] w-full overflow-auto rounded-2xl border border-line bg-white py-2 shadow-lg"
      >
        {groups.map((g) => (
          <li key={g.kind} role="presentation">
            <p
              id={`${id}-group-${g.kind}`}
              role="presentation"
              className="px-4 pb-1 pt-2 text-xs font-semibold uppercase tracking-wide text-muted"
            >
              {g.label}
            </p>
            <ul role="group" aria-labelledby={`${id}-group-${g.kind}`}>
              {g.options.map((o) => (
                <li
                  key={o.index}
                  id={optionId(o.index)}
                  role="option"
                  aria-selected={o.index === active}
                  // Keep focus in the input, so the list doesn't close before the click lands.
                  onMouseDown={(e) => e.preventDefault()}
                  onMouseMove={() => setActive(o.index)}
                  onClick={() => go(o)}
                  className={`flex cursor-pointer items-baseline justify-between gap-3 px-4 py-2 ${
                    o.index === active ? "bg-orange-50 text-orange-900" : "text-stone-800"
                  }`}
                >
                  <span className="truncate">{o.label}</span>
                  {o.detail && <span className="shrink-0 text-sm text-muted">{o.detail}</span>}
                </li>
              ))}
            </ul>
          </li>
        ))}
      </ul>
      <p role="status" className="sr-only">
        {status}
      </p>
    </form>
  );
}
