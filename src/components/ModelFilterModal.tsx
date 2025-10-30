import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';

interface ModelFilterModalProps {
  open: boolean;
  models: string[];
  selectedModels: string[];
  loading?: boolean;
  onClose: () => void;
  onSave: (selection: string[]) => void;
}

const modalRoot = () => document.body;

export function ModelFilterModal({
  open,
  models,
  selectedModels,
  loading = false,
  onClose,
  onSave,
}: ModelFilterModalProps) {
  const [draftSelection, setDraftSelection] = useState<string[]>([]);

  useEffect(() => {
    if (open) {
      const fallback = selectedModels.length ? selectedModels : models;
      setDraftSelection(fallback);
    }
  }, [models, open, selectedModels]);

  const selectedSet = useMemo(() => new Set(draftSelection), [draftSelection]);

  const toggleModel = (modelId: string) => {
    setDraftSelection((prev) => {
      if (prev.includes(modelId)) {
        return prev.filter((item) => item !== modelId);
      }
      return [...prev, modelId];
    });
  };

  const handleSelectAll = () => {
    setDraftSelection(models);
  };

  const handleClear = () => {
    setDraftSelection([]);
  };

  const handleApply = () => {
    onSave(draftSelection);
    onClose();
  };

  if (!open) {
    return null;
  }

  return createPortal(
    <div className="modal-backdrop" role="dialog" aria-modal="true">
      <div className="modal-content">
        <div className="modal-header">
          <h3>Filter models</h3>
          <button type="button" className="modal-close" onClick={onClose} aria-label="Close model filter">
            ×
          </button>
        </div>
        <div className="modal-body">
          {loading && (
            <div className="modal-loading" role="status">
              Loading models…
            </div>
          )}
          {!loading && (
            <>
              <div className="modal-actions">
                <button type="button" onClick={handleSelectAll} className="modal-action">
                  Select all
                </button>
                <button type="button" onClick={handleClear} className="modal-action">
                  Clear
                </button>
              </div>
              <div className="model-filter-list">
                {models.map((modelId) => (
                  <label key={modelId} className="model-filter-item">
                    <input
                      type="checkbox"
                      checked={selectedSet.has(modelId)}
                      onChange={() => toggleModel(modelId)}
                    />
                    <span>{modelId}</span>
                  </label>
                ))}
              </div>
            </>
          )}
        </div>
        <div className="modal-footer">
          <button type="button" className="modal-secondary" onClick={onClose}>
            Cancel
          </button>
          <button type="button" className="modal-primary" onClick={handleApply} disabled={loading}>
            Apply
          </button>
        </div>
      </div>
    </div>,
    modalRoot(),
  );
}
