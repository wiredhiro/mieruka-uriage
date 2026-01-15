import React, { useState, useEffect, useMemo } from 'react';
import axios from 'axios';

function SummaryCards({ apiBase, isDemo, demoDataBase, clientData }) {
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // クライアントデータからサマリーを計算
  const clientSummary = useMemo(() => {
    if (!clientData || clientData.length === 0) return null;

    const sales = clientData.map(d => d.売上);
    return {
      total_sales: sales.reduce((a, b) => a + b, 0),
      average_sales: sales.reduce((a, b) => a + b, 0) / sales.length,
      max_sales: Math.max(...sales),
      min_sales: Math.min(...sales),
      record_count: clientData.length
    };
  }, [clientData]);

  useEffect(() => {
    // クライアントデータがある場合はAPIを呼ばない
    if (clientData) {
      setLoading(false);
      return;
    }

    const fetchSummary = async () => {
      try {
        let data;
        if (isDemo) {
          const response = await fetch(`${demoDataBase}/summary.json`);
          data = await response.json();
        } else {
          const response = await axios.get(`${apiBase}/summary`);
          data = response.data;
        }
        setSummary(data);
      } catch (err) {
        setError(err.response?.data?.detail || 'データ取得エラー');
      } finally {
        setLoading(false);
      }
    };
    fetchSummary();
  }, [apiBase, isDemo, demoDataBase, clientData]);

  const formatCurrency = (value) => {
    return new Intl.NumberFormat('ja-JP', {
      style: 'currency',
      currency: 'JPY',
      maximumFractionDigits: 0
    }).format(value);
  };

  if (loading) return <div className="loading">読み込み中...</div>;
  if (error) return <div className="error">{error}</div>;

  const displaySummary = clientSummary || summary;
  if (!displaySummary) return null;

  return (
    <div className="summary-cards">
      <div className="summary-card total">
        <div className="label">総売上</div>
        <div className="value">{formatCurrency(displaySummary.total_sales)}</div>
      </div>
      <div className="summary-card average">
        <div className="label">平均売上</div>
        <div className="value">{formatCurrency(displaySummary.average_sales)}</div>
      </div>
      <div className="summary-card max">
        <div className="label">最高売上</div>
        <div className="value">{formatCurrency(displaySummary.max_sales)}</div>
      </div>
      <div className="summary-card count">
        <div className="label">データ件数</div>
        <div className="value">{displaySummary.record_count.toLocaleString()}件</div>
      </div>
    </div>
  );
}

export default SummaryCards;
