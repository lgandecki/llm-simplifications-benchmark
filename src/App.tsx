import { useCallback, useEffect, useMemo, useState } from "react";

import { submitSpanRanking } from "./api/client";
import { ComparisonPanel } from "./components/ComparisonPanel";
import { LeaderboardPanel } from "./components/LeaderboardPanel";
import { RankingBoard } from "./components/RankingBoard";
import { SpanSidebar } from "./components/SpanSidebar";
import { SpanStatsTable } from "./components/SpanStatsTable";
import { TieGroupList } from "./components/TieGroupList";
import { useAppStore } from "./store/useAppStore";
import { normalizeImportPayload, type ImportPayload } from "./utils/rankingImport";
import { BOOK_READER_BASE, READONLY_MODE } from "./config";

const useSpanDetailData = () => {
  const selectedSpanId = useAppStore((state) => state.selectedSpanId);
  const spanDetails = useAppStore((state) => state.spanDetails);
  const spanLoading = useAppStore((state) => state.spanLoading);
  const spanError = useAppStore((state) => state.spanError);
  const recordComparison = useAppStore((state) => state.recordComparison);
  const fetchLeaderboard = useAppStore((state) => state.fetchLeaderboard);
  const updateSpanNote = useAppStore((state) => state.updateSpanNote);
  const setSpanDetail = useAppStore((state) => state.setSpanDetail);
  const fetchSpanSummaries = useAppStore((state) => state.fetchSpanSummaries);
  return {
    selectedSpanId,
    spanDetails,
    spanLoading,
    spanError,
    recordComparison,
    fetchLeaderboard,
    updateSpanNote,
    setSpanDetail,
    fetchSpanSummaries,
  };
};

function SpanDetailView() {
  const {
    selectedSpanId,
    spanDetails,
    spanLoading,
    spanError,
    recordComparison,
    fetchLeaderboard,
    updateSpanNote,
    setSpanDetail,
    fetchSpanSummaries,
  } = useSpanDetailData();
  const [copyState, setCopyState] = useState<"idle" | "copied" | "error">("idle");
  const [resultsCopyState, setResultsCopyState] = useState<"idle" | "copied" | "error">("idle");
  const [importOpen, setImportOpen] = useState(false);
  const [importText, setImportText] = useState("");
  const [importError, setImportError] = useState<string | null>(null);
  const [importLoading, setImportLoading] = useState(false);
  const detail = selectedSpanId ? spanDetails[selectedSpanId] : undefined;
  const loading = selectedSpanId ? spanLoading[selectedSpanId] : false;
  const [rankingPayload, setRankingPayload] = useState<ImportPayload | null>(null);
  const [noteDraft, setNoteDraft] = useState("");
  const [noteStatus, setNoteStatus] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const currentNoteValue = detail?.note ?? "";
  const noteDirty = useMemo(() => noteDraft !== currentNoteValue, [noteDraft, currentNoteValue]);
  const shouldShowNoteSection = READONLY_MODE ? currentNoteValue.trim().length > 0 : true;
  const bookHref = useMemo(() => {
    if (!detail?.span.chapterId || !detail.span.paragraphId) {
      return undefined;
    }
    return `${BOOK_READER_BASE}#${detail.span.chapterId}-${detail.span.paragraphId}`;
  }, [detail?.span.chapterId, detail?.span.paragraphId]);

  useEffect(() => {
    setCopyState("idle");
    setResultsCopyState("idle");
    setImportText("");
    setImportError(null);
    setImportLoading(false);
    setRankingPayload(null);
    setNoteStatus("idle");
    if (READONLY_MODE) {
      setImportOpen(false);
    }
  }, [selectedSpanId]);

  useEffect(() => {
    if (detail) {
      setNoteDraft(detail.note ?? "");
    }
  }, [detail?.note, detail?.span.id]);

  const copyPayload = useMemo(() => {
    if (!detail) {
      return "";
    }
    const parts: string[] = ["# original sentence"];
    const originalSentence = detail.span.originalHtml || detail.span.originalText || "";
    parts.push(originalSentence);
    parts.push("", "## outputs", "");
    detail.models.forEach((modelId, index) => {
      const output = detail.outputs[modelId] ?? "";
      parts.push(`<s i=${index}">${output}</s>`);
      parts.push("");
    });
    return parts.join("\n").trimEnd();
  }, [detail]);

  const resultsCopyPayload = useMemo(() => {
    if (!detail || !rankingPayload) {
      return "";
    }
    const tieMap = new Map<string, string>();
    const formattedGood = rankingPayload.good.map((entry) => {
      if (!entry.tieGroup) {
        return { index: entry.index };
      }
      let mapped = tieMap.get(entry.tieGroup);
      if (!mapped) {
        mapped = `tg-${tieMap.size + 1}`;
        tieMap.set(entry.tieGroup, mapped);
      }
      return { index: entry.index, tieGroup: mapped };
    });
    const json = JSON.stringify(
      {
        good: formattedGood,
        okay: [...rankingPayload.okay],
        broken: [...rankingPayload.broken],
      },
      null,
      2,
    );
    const xmlLines = detail.models.map((modelId, index) => {
      const output = detail.outputs[modelId] ?? "";
      return `<s i=${index}>${output}</s>`;
    });
    return `${json}\n\n${xmlLines.join("\n\n")}`;
  }, [detail, rankingPayload]);

  const handleCopyPrompt = async () => {
    try {
      if (!copyPayload) {
        return;
      }
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(copyPayload);
      } else {
        const temp = document.createElement("textarea");
        temp.value = copyPayload;
        temp.setAttribute("readonly", "");
        temp.style.position = "absolute";
        temp.style.left = "-9999px";
        document.body.appendChild(temp);
        temp.select();
        document.execCommand("copy");
        document.body.removeChild(temp);
      }
      setCopyState("copied");
      window.setTimeout(() => setCopyState("idle"), 2000);
    } catch (error) {
      setCopyState("error");
      console.error("Failed to copy prompt", error);
      window.setTimeout(() => setCopyState("idle"), 2500);
    }
  };

  const handleCopyResultsPrompt = async () => {
    try {
      if (!resultsCopyPayload) {
        return;
      }
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(resultsCopyPayload);
      } else {
        const temp = document.createElement("textarea");
        temp.value = resultsCopyPayload;
        temp.setAttribute("readonly", "");
        temp.style.position = "absolute";
        temp.style.left = "-9999px";
        document.body.appendChild(temp);
        temp.select();
        document.execCommand("copy");
        document.body.removeChild(temp);
      }
      setResultsCopyState("copied");
      window.setTimeout(() => setResultsCopyState("idle"), 2000);
    } catch (error) {
      setResultsCopyState("error");
      console.error("Failed to copy results prompt", error);
      window.setTimeout(() => setResultsCopyState("idle"), 2500);
    }
  };

  const applyImportPayload = useCallback(
    async (payload: ImportPayload) => {
      if (!detail) {
        throw new Error("No span detail loaded");
      }
      if (READONLY_MODE) {
        throw new Error("Read-only snapshot mode does not allow ranking changes");
      }
      const updatedDetail = await submitSpanRanking(detail.span.id, payload);
      setSpanDetail(updatedDetail);
      setRankingPayload(payload);
      await fetchLeaderboard();
      await fetchSpanSummaries();
    },
    [detail, fetchLeaderboard, fetchSpanSummaries, setSpanDetail],
  );

  const handleSaveNote = async () => {
    if (!detail) {
      return;
    }
    if (READONLY_MODE) {
      setNoteStatus("idle");
      return;
    }
    try {
      setNoteStatus("saving");
      await updateSpanNote({ spanId: detail.span.id, note: noteDraft });
      setNoteStatus("saved");
      window.setTimeout(() => setNoteStatus("idle"), 2000);
    } catch (error) {
      setNoteStatus("error");
      console.error("Failed to save note", error);
      window.setTimeout(() => setNoteStatus("idle"), 2500);
    }
  };

  const handleApplyImport = async () => {
    if (READONLY_MODE) {
      setImportError("Read-only snapshot mode does not allow imports");
      return;
    }
    try {
      setImportLoading(true);
      setImportError(null);
      const parsed = JSON.parse(importText);
      if (!detail) {
        throw new Error("No span detail loaded");
      }
      const normalized = normalizeImportPayload(parsed);
      await applyImportPayload(normalized);
      setImportOpen(false);
      setImportText("");
    } catch (error) {
      setImportError(error instanceof Error ? error.message : "Failed to apply import");
    } finally {
      setImportLoading(false);
    }
  };

  if (!selectedSpanId) {
    return <div className="span-placeholder">Select a span from the left to begin.</div>;
  }

  if (loading && !detail) {
    return <div className="span-placeholder">Loading span…</div>;
  }

  if (!detail) {
    return <div className="span-placeholder">No data available for this span.</div>;
  }

  const handleComparison = async ({
    modelA,
    modelB,
    result,
    keptModel,
  }: {
    modelA: string;
    modelB: string;
    result: "a" | "b" | "draw";
    keptModel?: string;
  }) => {
    if (READONLY_MODE) {
      return;
    }
    await recordComparison({ spanId: selectedSpanId, modelA, modelB, result, keptModel });
  };

  const handleOpenInBook = () => {
    if (!bookHref) {
      return;
    }
    window.open(bookHref, "_blank", "noopener,noreferrer");
  };

  return (
    <div className="span-detail">
      <header className="span-header">
        <div className="span-header-content">
          <h2>{detail.span.id}</h2>
          <p
            className="span-original"
            dangerouslySetInnerHTML={{ __html: detail.span.originalHtml || detail.span.originalText }}
          />
        </div>
        <div className="span-header-actions">
          <button type="button" className="secondary book-button" onClick={handleOpenInBook} disabled={!bookHref}>
            Open in book
          </button>
          <button
            type="button"
            className={`secondary copy-button${copyState === "copied" ? " copied" : ""}${copyState === "error" ? " error" : ""}`}
            onClick={() => void handleCopyPrompt()}
          >
            {copyState === "copied" ? "Copied!" : copyState === "error" ? "Copy failed" : "Copy prompt"}
          </button>
          {!READONLY_MODE && (<button
            type="button"
            className={`secondary copy-button${resultsCopyState === "copied" ? " copied" : ""}${resultsCopyState === "error" ? " error" : ""}`}
            onClick={() => void handleCopyResultsPrompt()}
            disabled={!resultsCopyPayload}
          >
            {resultsCopyState === "copied"
              ? "Copied!"
              : resultsCopyState === "error"
                ? "Copy failed"
                : "Copy results prompt"}
          </button>)}
          {!READONLY_MODE && (
            <button
              type="button"
              className="secondary import-button"
              onClick={() => {
                setImportOpen(true);
                setImportError(null);
              }}
            >
              Paste results
            </button>
          )}
        </div>
      </header>
      {READONLY_MODE && <div className="readonly-banner">Read-only snapshot: editing is disabled.</div>}
      {spanError && <div className="error-text">{spanError}</div>}
      {shouldShowNoteSection && (
        <section className="span-note-section">
          <div className="span-note-header">
            <h3>Ranking Note</h3>
            <button
              type="button"
              className="secondary"
              onClick={() => void handleSaveNote()}
              disabled={READONLY_MODE || !noteDirty || noteStatus === "saving"}
            >
              {noteStatus === "saving" ? "Saving…" : noteStatus === "saved" ? "Saved" : "Save note"}
            </button>
          </div>
          <textarea
            className="span-note-textarea"
            value={noteDraft}
            onChange={(event) => {
              if (READONLY_MODE) {
                return;
              }
              setNoteDraft(event.target.value);
            }}
            placeholder="Add context about how you ranked this sentence…"
            readOnly={READONLY_MODE}
            rows={4}
          />
          {noteStatus === "error" && <div className="error-text">Failed to save note. Try again.</div>}
        </section>
      )}
      <section className="ranking-board-section">
        <RankingBoard
          spanId={detail.span.id}
          models={detail.models}
          outputs={detail.outputs}
          evaluations={detail.evaluations}
          tieGroups={detail.tieGroups}
          statsByModel={detail.statsByModel}
          onApplyPayload={applyImportPayload}
          disabled={loading || READONLY_MODE}
          onRankingChange={READONLY_MODE ? undefined : setRankingPayload}
        />
      </section>
      {READONLY_MODE && (
        <p className="readonly-note">
          Rankings, comparisons, and notes are locked in this published snapshot.
        </p>
      )}
      {!READONLY_MODE && detail.goodModels.length >= 2 && detail.outstandingPairs.length > 0 && (
        <ComparisonPanel spanId={detail.span.id} detail={detail} onSubmit={handleComparison} />
      )}
      <TieGroupList tieGroups={detail.tieGroups} />
      <section className="stats-section">
        <h3>Span Scores</h3>
        <SpanStatsTable statsByModel={detail.statsByModel} models={detail.models} />
      </section>
      {importOpen && !READONLY_MODE && (
        <div className="import-dialog-backdrop">
          <div className="import-dialog">
            <h3>Paste evaluation JSON</h3>
            <p className="import-dialog-description">
              Use indices from the model list above, for example{" "}
              <code>{'{"good":[{"index":0}],"okay":[1],"broken":[2]}'}</code>
            </p>
            <textarea
              className="import-textarea"
              value={importText}
              onChange={(event) => setImportText(event.target.value)}
              placeholder='{"good":[{"index":0}],"okay":[1],"broken":[2]}'
              rows={10}
            />
            {importError && <div className="error-text import-error">{importError}</div>}
            <div className="import-actions">
              <button
                type="button"
                className="primary"
                onClick={() => void handleApplyImport()}
                disabled={importLoading}
              >
                {importLoading ? "Applying…" : "Apply"}
              </button>
              <button
                type="button"
                className="secondary"
                onClick={() => {
                  if (!importLoading) {
                    setImportOpen(false);
                  }
                }}
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function App() {
  const spans = useAppStore((state) => state.spans);
  const selectedSpanId = useAppStore((state) => state.selectedSpanId);
  const selectSpan = useAppStore((state) => state.selectSpan);
  const fetchSpans = useAppStore((state) => state.fetchSpans);
  const fetchLeaderboard = useAppStore((state) => state.fetchLeaderboard);
  const leaderboard = useAppStore((state) => state.leaderboard);
  const leaderboardLoading = useAppStore((state) => state.leaderboardLoading);
  const leaderboardError = useAppStore((state) => state.leaderboardError);
  const [sidebarVisible, setSidebarVisible] = useState(true);

  useEffect(() => {
    if (!spans.length) {
      void fetchSpans();
    }
    void fetchLeaderboard();
  }, [fetchLeaderboard, fetchSpans, spans.length]);

  useEffect(() => {
    if (!selectedSpanId && spans.length) {
      void selectSpan(spans[0].id);
    }
  }, [selectSpan, selectedSpanId, spans]);

  return (
    <div className={`app-container${sidebarVisible ? "" : " sidebar-hidden"}`}>
      {sidebarVisible ? (
        <SpanSidebar
          onToggleSidebar={() => {
            setSidebarVisible(false);
          }}
        />
      ) : (
        <button type="button" className="sidebar-collapsed-button" onClick={() => setSidebarVisible(true)}>
          <span className="hamburger-icon" aria-hidden="true"></span>
          <span className="sr-only">Show spans panel</span>
        </button>
      )}
      <main className="main-content">
        <SpanDetailView />
        <LeaderboardPanel
          entries={leaderboard}
          loading={leaderboardLoading}
          error={leaderboardError}
          onRefresh={fetchLeaderboard}
        />
      </main>
    </div>
  );
}
