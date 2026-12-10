import { useEffect, useRef, useState } from "react";
import { openDB } from "idb";

const DB_NAME = "aa-library";
const STORE_NAME = "links";
 
const dbPromise = openDB(DB_NAME, 1, {
  upgrade(db) {
    if (!db.objectStoreNames.contains("aas")) {
      db.createObjectStore("aas", { keyPath: "id" });
    }
    if (!db.objectStoreNames.contains(STORE_NAME)) {
      db.createObjectStore(STORE_NAME, { keyPath: "id" });
    }
  },
});

async function getAllLinks() {
  const db = await dbPromise;
  return db.getAll(STORE_NAME);
}

async function addLink(item) {
  const db = await dbPromise;
  return db.add(STORE_NAME, item);
}

async function updateLink(item) {
  const db = await dbPromise;
  return db.put(STORE_NAME, item);
}

async function deleteLink(id) {
  const db = await dbPromise;
  return db.delete(STORE_NAME, id);
}

function normalizeUrl(rawUrl) {
  const trimmed = rawUrl.trim();
  if (!trimmed) return "";

  const withScheme = /^[a-zA-Z][a-zA-Z\d+.-]*:/.test(trimmed)
    ? trimmed
    : `https://${trimmed}`;

  const parsed = new URL(withScheme);
  if (!["http:", "https:"].includes(parsed.protocol)) {
    throw new Error("http 또는 https 주소만 지원합니다.");
  }
  return parsed.toString();
}

export default function BookmarkSection({ say }) {
  const [links, setLinks] = useState([]);
  const [name, setName] = useState("");
  const [url, setUrl] = useState("");
  const [loading, setLoading] = useState(true);
  const [editingLink, setEditingLink] = useState(null);

  const [isListOpen, setIsListOpen] = useState(false);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [search, setSearch] = useState("");

  const searchRef = useRef(null);

  async function loadLinks() {
    try {
      const data = await getAllLinks();
      data.sort((a, b) => b.createdAt - a.createdAt);
      setLinks(data);
    } catch (error) {
      console.error("링크 불러오기 실패:", error);
      say?.("링크 데이터를 불러오지 못했습니다.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadLinks();
  }, []);

  useEffect(() => {
    if (isListOpen) {
      searchRef.current?.focus();
    }
  }, [isListOpen]);

  function openNewForm() {
    setEditingLink(null);
    setName("");
    setUrl("");
    setIsFormOpen(true);
  }

  function openEditForm(item) {
    setEditingLink(item);
    setName(item.name);
    setUrl(item.url);
    setIsFormOpen(true);
  }

  function closeForm() {
    setIsFormOpen(false);
    setEditingLink(null);
  }

  function closeList() {
    setIsListOpen(false);
    setSearch("");
  }

  async function handleSave(e) {
    e.preventDefault();

    const cleanName = name.trim();
    if (!cleanName || !url.trim()) {
      say?.("링크 이름과 URL을 입력하세요.");
      return;
    }

    let normalizedUrl;
    try {
      normalizedUrl = normalizeUrl(url);
    } catch {
      say?.("올바른 URL 형식이 아닙니다.");
      return;
    }

    try {
      if (editingLink) {
        await updateLink({
          ...editingLink,
          name: cleanName,
          url: normalizedUrl,
          updatedAt: Date.now(),
        });
        say?.("링크를 수정했습니다.");
      } else {
        await addLink({
          id: crypto.randomUUID(),
          name: cleanName,
          url: normalizedUrl,
          createdAt: Date.now(),
        });
        say?.("링크를 저장했습니다.");
      }

      setName("");
      setUrl("");
      closeForm();
      await loadLinks();
    } catch (error) {
      console.error("링크 저장 실패:", error);
      say?.("링크 저장에 실패했습니다.");
    }
  }

  async function handleDelete(item) {
    if (!confirm(`"${item.name}" 링크를 삭제할까요?`)) return;

    try {
      await deleteLink(item.id);
      await loadLinks();
      say?.("링크를 삭제했습니다.");
    } catch (error) {
      console.error("링크 삭제 실패:", error);
      say?.("링크 삭제에 실패했습니다.");
    }
  }

  const filteredLinks = links.filter((item) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      item.name.toLowerCase().includes(q) ||
      item.url.toLowerCase().includes(q)
    );
  });

  return (
    <section className="aa-library">
      <div className="aa-library-actions">
        <button type="button" onClick={() => setIsListOpen(true)}>
          링크 목록 ({links.length})
        </button>
        <button type="button" onClick={openNewForm}>
          ＋ 링크 추가
        </button>
      </div>

      {isFormOpen && (
        <div className="aa-popup-overlay" onClick={closeForm}>
          <div
            className="aa-popup"
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-label={editingLink ? "링크 수정" : "링크 추가"}
          >
            <div className="aa-popup-header">
              <strong>{editingLink ? "링크 수정" : "링크 추가"}</strong>
              <button type="button" onClick={closeForm} aria-label="닫기">
                ✕
              </button>
            </div>

            <form className="link-form" onSubmit={handleSave}>
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="링크 이름 (예: AA 사전)"
              />
              <input
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                placeholder="https://example.com"
                inputMode="url"
              />
              <button type="submit" className="primary">
                {editingLink ? "수정 완료" : "＋ 링크 저장"}
              </button>
            </form>
          </div>
        </div>
      )}

      {isListOpen && (
        <div className="aa-popup-overlay" onClick={closeList}>
          <div
            className="aa-popup"
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-label="저장된 링크"
          >
            <div className="aa-popup-header">
              <strong>저장된 링크</strong>
              <button type="button" onClick={closeList} aria-label="닫기">
                ✕
              </button>
            </div>

            <input
              ref={searchRef}
              className="aa-search-input"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="이름 또는 URL 검색..."
            />

            <div className="aa-popup-info">
              {loading
                ? "불러오는 중..."
                : `${filteredLinks.length}개 링크`}
            </div>

            <div className="aa-popup-list">
              {!loading && filteredLinks.length === 0 ? (
                <p className="aa-empty">
                  {search ? "검색 결과가 없습니다." : "저장된 링크가 없습니다."}
                </p>
              ) : (
                filteredLinks.map((item) => (
                  <div key={item.id} className="aa-popup-item">
                    <a
                      className="aa-popup-name"
                      href={item.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      title={item.url}
                    >
                      {item.name}
                    </a>

                    <button type="button" onClick={() => openEditForm(item)}>
                      수정
                    </button>

                    <button
                      type="button"
                      className="aa-popup-delete"
                      onClick={() => handleDelete(item)}
                      aria-label={`${item.name} 삭제`}
                    >
                      ✕
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
