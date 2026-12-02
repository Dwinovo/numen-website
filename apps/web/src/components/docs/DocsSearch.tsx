"use client";
import { Search } from "lucide-react";
import { useRouter } from "next/navigation";
import { useId, useMemo, useRef, useState } from "react";
import { type SearchHit, type SearchPage, searchDocs } from "@/lib/docs/search";
import styles from "./docs.module.css";

interface Props {
  /** 这种语言的搜索索引（构建时生成的静态 JSON） */
  indexUrl: string;
  placeholder: string;
  noResults: string;
}

/** 命中的字加上 <mark> */
function Snippet({ hit }: { hit: SearchHit }) {
  if (!hit.match) return <>{hit.snippet}</>;
  const [a, b] = hit.match;
  return (
    <>
      {hit.snippet.slice(0, a)}
      <mark>{hit.snippet.slice(a, b)}</mark>
      {hit.snippet.slice(b)}
    </>
  );
}

/**
 * 文档搜索：第一次聚焦时下载索引，之后在浏览器里搜（见 searchDocs）。
 * 上下键选结果、回车打开、Esc 清空；结果是一个 listbox，输入框是它的 combobox。
 */
export function DocsSearch({ indexUrl, placeholder, noResults }: Props) {
  const router = useRouter();
  const listId = useId();
  const [index, setIndex] = useState<SearchPage[] | null>(null);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const loading = useRef(false);
  const hits = useMemo(() => (index ? searchDocs(index, query) : []), [index, query]);

  const load = () => {
    if (index || loading.current) return;
    loading.current = true;
    fetch(indexUrl)
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((data: SearchPage[]) => setIndex(data))
      .catch(() => {
        loading.current = false;
      });
  };
  const go = (hit: SearchHit | undefined) => {
    if (!hit) return;
    setQuery("");
    router.push(hit.href);
  };
  const open = query.trim() !== "" && index !== null;

  return (
    <div className={styles.search}>
      <label className={`input-box ${styles.searchBox}`}>
        <Search size={16} aria-hidden="true" />
        <span className="vh">{placeholder}</span>
        <input
          type="search"
          role="combobox"
          aria-expanded={open}
          aria-controls={listId}
          aria-activedescendant={open && hits[active] ? `${listId}-${active}` : undefined}
          placeholder={placeholder}
          value={query}
          onFocus={load}
          onChange={(e) => {
            setQuery(e.target.value);
            setActive(0);
          }}
          onKeyDown={(e) => {
            if (e.key === "ArrowDown") setActive((i) => Math.min(i + 1, hits.length - 1));
            else if (e.key === "ArrowUp") setActive((i) => Math.max(i - 1, 0));
            else if (e.key === "Enter") go(hits[active]);
            else if (e.key === "Escape") setQuery("");
            else return;
            e.preventDefault();
          }}
        />
      </label>
      {open && (
        <div className={styles.results} id={listId} role="listbox">
          {hits.length === 0 ? (
            <p className={styles.noResults}>{noResults}</p>
          ) : (
            hits.map((hit, i) => (
              <div
                key={hit.href}
                id={`${listId}-${i}`}
                role="option"
                tabIndex={-1}
                aria-selected={i === active}
                onPointerEnter={() => setActive(i)}
                // 用 pointerdown：click 之前输入框会先失焦
                onPointerDown={(e) => {
                  e.preventDefault();
                  go(hit);
                }}
              >
                <b>{hit.heading === hit.title ? hit.title : `${hit.title} › ${hit.heading}`}</b>
                <span>
                  <Snippet hit={hit} />
                </span>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}
