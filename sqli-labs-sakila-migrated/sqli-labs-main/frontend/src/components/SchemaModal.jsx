import React, { useState, useEffect } from 'react'
import { fetchSchema } from '../api'

/**
 * Schema Modal & Database Explorer.
 * Allows students to inspect the live Sakila table schema and row counts.
 */
export default function SchemaModal({ isOpen, onClose }) {
  const [schemaData, setSchemaData] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)

  useEffect(() => {
    if (isOpen) {
      loadSchema()
    }
  }, [isOpen])

  async function loadSchema() {
    setLoading(true)
    setError(null)
    try {
      const data = await fetchSchema()
      if (data.status === 'ok') {
        setSchemaData(data.tables)
      } else {
        setError(data.error || 'Failed to load database schema')
      }
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }


  if (!isOpen) return null

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div className="modal-title-group">
            <svg className="modal-icon" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <ellipse cx="12" cy="5" rx="9" ry="3"></ellipse>
              <path d="M21 12c0 1.66-4 3-9 3s-9-1.34-9-3"></path>
              <path d="M3 5v14c0 1.66 4 3 9 3s9-1.34 9-3V5"></path>
            </svg>
            <div>
              <h3>Sakila Database Explorer</h3>
              <p className="modal-subtitle">{schemaData ? `${schemaData.reduce((total, table) => total + Number(table.row_count || 0), 0).toLocaleString()} records across ${schemaData.length} base tables` : 'Inspect official Sakila table structures and live row counts'}</p>
            </div>
          </div>
          <button type="button" className="modal-close-btn" onClick={onClose} aria-label="Close modal">
            ✕
          </button>
        </div>

        {error && (
          <div className="modal-alert alert-error">
            <span>⚠</span> {error}
          </div>
        )}

        <div className="modal-body">
          {loading && <div className="modal-loading">Loading database schema...</div>}

          {!loading && schemaData && (
            <div className="tables-grid">
              {schemaData.map((table) => {
                const isTargetTable = ['film', 'customer', 'rental', 'payment'].includes(table.name)
                return (
                  <div
                    key={table.name}
                    className={`table-schema-card ${isTargetTable ? 'card-secret-table' : ''}`}
                  >
                    <div className="table-card-top">
                      <div className="table-name-group">
                        <span className="table-icon-tiny">🗄</span>
                        <h4>{table.name}</h4>
                      </div>
                      <div className="table-meta-badges">
                        {isTargetTable && <span className="badge-target">Lab Target</span>}
                        <span className="badge-rows">{table.row_count} rows</span>
                      </div>
                    </div>

                    <div className="schema-columns-list">
                      {table.columns.map((col) => (
                        <div key={col.name} className="schema-col-item">
                          <div className="col-name-group">
                            {col.key === 'PRI' && <span className="key-icon" title="Primary Key">🔑</span>}
                            <span className="col-name">{col.name}</span>
                          </div>
                          <span className="col-type">{col.type}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </div>

        <div className="modal-footer">
          <button
            type="button"
            className="btn-reset-db"
            onClick={loadSchema}
            disabled={loading}
          >
            {loading ? 'Refreshing...' : '↻ Refresh Schema'}
          </button>
          <button type="button" className="btn-close-modal" onClick={onClose}>
            Close
          </button>
        </div>
      </div>
    </div>
  )
}
