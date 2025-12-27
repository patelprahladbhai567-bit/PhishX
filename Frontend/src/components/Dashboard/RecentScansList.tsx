import React from 'react';
import { useNavigate } from 'react-router-dom';
import { Clock, FileText } from 'lucide-react';
import type { Scan } from '../../types';

interface RecentScansListProps {
  scans: Scan[];
  onViewMore?: () => void;
}

export const RecentScansList: React.FC<RecentScansListProps> = ({
  scans,
  onViewMore,
}) => {
  const navigate = useNavigate();

  const getRiskColor = (level: string) => {
    switch (level) {
      case 'CRITICAL':
        return '#ff1744';
      case 'HIGH':
        return '#ff6d00';
      case 'MEDIUM':
        return '#ffd600';
      case 'LOW':
        return '#00e676';
      default:
        return '#9c9c9c';
    }
  };

  return (
    <div className="recent-scans-list">
      <h3>Recent Email Scans</h3>
      {scans.length === 0 ? (
        <div className="empty-state">
          <FileText size={32} />
          <p>No scans yet</p>
        </div>
      ) : (
        <>
          <div className="scans-container">
            {scans.slice(0, 5).map((scan) => (
              <div
                key={scan.id}
                className="scan-item"
                onClick={() => navigate(`/scan/${scan.id}`)}
              >
                <div className="scan-header">
                  <div className="scan-subject">{scan.subject}</div>
                  <div
                    className="risk-level"
                    style={{ color: getRiskColor(scan.riskLevel) }}
                  >
                    {scan.riskLevel}
                  </div>
                </div>
                <div className="scan-details">
                  <span className="from">
                    From: <strong>{scan.from}</strong>
                  </span>
                  <span className="date">
                    <Clock size={14} />
                    {new Date(scan.date).toLocaleDateString()}
                  </span>
                </div>
                <div className="scan-score">
                  <div className="score-bar">
                    <div
                      className="score-fill"
                      style={{
                        width: `${scan.riskScore}%`,
                        background: `linear-gradient(90deg, ${getRiskColor(
                          scan.riskLevel
                        )}, transparent)`,
                      }}
                    ></div>
                  </div>
                  <span>{scan.riskScore}%</span>
                </div>
              </div>
            ))}
          </div>

          {scans.length > 5 && (
            <button className="view-more-btn" onClick={onViewMore}>
              View All Scans →
            </button>
          )}
        </>
      )}
    </div>
  );
};
