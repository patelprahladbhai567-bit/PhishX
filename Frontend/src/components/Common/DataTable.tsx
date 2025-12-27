import React from 'react';
import { useNavigate } from 'react-router-dom';
import { FileText, AlertTriangle, Eye } from 'lucide-react';
import type { Scan } from '../../types';
import './DataTable.css';

interface DataTableProps {
  data: Scan[];
  columns: Array<{
    header: string;
    accessor: string;
    render?: (value: any, row: Scan) => React.ReactNode;
  }>;
  onRowClick?: (row: Scan) => void;
  loading?: boolean;
}

export const DataTable: React.FC<DataTableProps> = ({
  data,
  columns,
  onRowClick,
  loading = false,
}) => {
  const navigate = useNavigate();

  const getRiskColor = () => {
    return '#9c9c9c';
  };

  const getRiskIcon = () => {
    return <AlertTriangle size={16} />;
  };

  const handleRowClick = (row: Scan) => {
    if (onRowClick) {
      onRowClick(row);
    } else {
      navigate(`/scan/${row.id}`);
    }
  };

  if (loading) {
    return (
      <div className="data-table">
        <div className="loading-state">
          <div className="spinner"></div>
          <p>Loading...</p>
        </div>
      </div>
    );
  }

  if (data.length === 0) {
    return (
      <div className="data-table">
        <div className="empty-state">
          <FileText size={48} />
          <p>No data available</p>
        </div>
      </div>
    );
  }

  return (
    <div className="data-table-wrapper">
      <table className="data-table">
        <thead>
          <tr>
            {columns.map((col) => (
              <th key={col.accessor}>{col.header}</th>
            ))}
            <th>Actions</th>
          </tr>
        </thead>
        <tbody>
          {data.map((row) => (
            <tr
              key={row.id}
              onClick={() => handleRowClick(row)}
              className="data-row"
            >
              {columns.map((col) => (
                <td key={`${row.id}-${col.accessor}`}>
                  {col.render ? (
                    col.render(row[col.accessor as keyof Scan], row)
                  ) : col.accessor === 'riskLevel' ? (
                    <div
                      className="risk-badge"
                      style={{
                        borderColor: getRiskColor(),
                      }}
                    >
                      {getRiskIcon()}
                      {String(row[col.accessor as keyof Scan])}
                    </div>
                  ) : col.accessor === 'date' ? (
                    new Date(row[col.accessor as keyof Scan] as string).toLocaleDateString()
                  ) : col.accessor === 'riskScore' ? (
                    <div className="risk-score-badge">
                      {String(row[col.accessor as keyof Scan])}%
                    </div>
                  ) : col.accessor === 'detectionScore' ? (
                    <span>{JSON.stringify(row[col.accessor as keyof Scan])}</span>
                  ) : (
                    <span>{String(row[col.accessor as keyof Scan] || '-')}</span>
                  )}
                </td>
              ))}
              <td className="actions-cell">
                <button
                  className="icon-btn"
                  onClick={(e) => {
                    e.stopPropagation();
                    navigate(`/scan/${row.id}`);
                  }}
                  title="View details"
                >
                  <Eye size={16} />
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};
